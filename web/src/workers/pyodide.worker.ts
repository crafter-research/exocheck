/// <reference lib="webworker" />

interface PyodideModule {
  loadPyodide(opts: { indexURL: string }): Promise<PyodideInstance>;
}

interface PyodideFS {
  mkdirTree(path: string): void;
  writeFile(path: string, data: Uint8Array | string): void;
  readFile(path: string): Uint8Array;
  analyzePath(path: string): { exists: boolean };
}

interface PyodideInstance {
  FS: PyodideFS;
  loadPackage(names: string | string[]): Promise<void>;
  runPythonAsync(code: string): Promise<unknown>;
  globals: {
    set(key: string, value: unknown): void;
    get(key: string): unknown;
  };
}

type WorkerRequest =
  | {
      id: number;
      type: "load";
      assetBase: string;
      wheels: string[];
    }
  | {
      id: number;
      type: "writeFiles";
      files: Record<string, Uint8Array>;
    }
  | {
      id: number;
      type: "readFiles";
      paths: string[];
    }
  | {
      id: number;
      type: "run";
      argv: string[];
      cwd: string;
    }
  | {
      id: number;
      type: "listMutants";
      source: string;
    }
  | {
      id: number;
      type: "runMutant";
      targetPath: string;
      testPath: string;
      mutatedSource: string;
    };

let pyodide: PyodideInstance | null = null;

function ensureParentDir(fs: PyodideFS, fullPath: string): void {
  const idx = fullPath.lastIndexOf("/");
  if (idx > 0) {
    fs.mkdirTree(fullPath.slice(0, idx));
  }
}

async function handleLoad(assetBase: string, wheels: string[]): Promise<void> {
  if (pyodide) return;
  const normalizedBase = assetBase.endsWith("/") ? assetBase : `${assetBase}/`;
  const mod = (await import(
    /* @vite-ignore */ `${normalizedBase}pyodide.mjs`
  )) as PyodideModule;

  const instance = await mod.loadPyodide({ indexURL: normalizedBase });

  // Load all pinned same-origin wheels directly (zero CDN / PyPI network calls)
  for (const whl of wheels) {
    await instance.loadPackage(whl);
  }

  // Stage stdlib AST mutator module inside the worker FS
  const mutRes = await fetch(`${normalizedBase}exocheck_mutate.py`);
  if (!mutRes.ok) {
    throw new Error(`Failed to load exocheck_mutate.py: HTTP ${mutRes.status}`);
  }
  const mutBytes = new Uint8Array(await mutRes.arrayBuffer());
  instance.FS.mkdirTree("/exocheck_py");
  instance.FS.writeFile("/exocheck_py/exocheck_mutate.py", mutBytes);

  await instance.runPythonAsync(`
import sys
if "/exocheck_py" not in sys.path:
    sys.path.insert(0, "/exocheck_py")
import pytest
import exocheck_mutate
`);

  pyodide = instance;
}

async function handleRun(
  argv: string[],
  cwd: string,
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  if (!pyodide) {
    throw new Error("Pyodide worker is not loaded");
  }
  pyodide.globals.set("_exo_argv", argv);
  pyodide.globals.set("_exo_cwd", cwd);

  const rawResult = await pyodide.runPythonAsync(`
import io, os, sys, json, runpy, contextlib, importlib
import pytest

argv = list(_exo_argv.to_py())
cwd = str(_exo_cwd)
os.makedirs(cwd, exist_ok=True)
os.chdir(cwd)
if cwd not in sys.path:
    sys.path.insert(0, cwd)

# Purge user modules from sys.modules so edits to /work/*.py always reload cleanly
for mod_name in list(sys.modules.keys()):
    if mod_name in ("resumen", "test_resumen", "run_scenarios"):
        sys.modules.pop(mod_name, None)
importlib.invalidate_caches()

out_buf = io.StringIO()
err_buf = io.StringIO()
exit_code = 0

with contextlib.redirect_stdout(out_buf), contextlib.redirect_stderr(err_buf):
    try:
        cmd = argv[0] if argv else ""
        if cmd == "pytest":
            py_args = ["-p", "no:cacheprovider", *argv[1:]]
            if not any(a == "-q" or a == "--quiet" for a in py_args):
                py_args = ["-q", *py_args]
            rc = pytest.main(py_args)
            exit_code = int(rc)
        elif cmd == "python":
            if len(argv) < 2:
                print("Usage: python <script.py> [args...]")
                exit_code = 2
            elif argv[1] == "-c" and len(argv) >= 3:
                exec(compile(argv[2], "<string>", "exec"), {"__name__": "__main__"})
            else:
                script = argv[1]
                old_argv = sys.argv[:]
                sys.argv = argv[1:]
                try:
                    runpy.run_path(script, run_name="__main__")
                except SystemExit as se:
                    exit_code = int(se.code) if isinstance(se.code, int) else (0 if se.code is None else 1)
                finally:
                    sys.argv = old_argv
        else:
            print(f"Unsupported worker command: {cmd}", file=sys.stderr)
            exit_code = 2
    except SystemExit as se:
        exit_code = int(se.code) if isinstance(se.code, int) else (0 if se.code is None else 1)
    except Exception as exc:
        import traceback
        traceback.print_exc(file=err_buf)
        exit_code = 1

json.dumps({
    "exitCode": exit_code,
    "stdout": out_buf.getvalue(),
    "stderr": err_buf.getvalue(),
})
`);

  return JSON.parse(String(rawResult)) as {
    exitCode: number;
    stdout: string;
    stderr: string;
  };
}

async function handleListMutants(source: string): Promise<
  Array<{
    index: number;
    operator: string;
    lineno: number;
    description: string;
    source: string;
  }>
> {
  if (!pyodide) throw new Error("Pyodide worker is not loaded");
  pyodide.globals.set("_exo_mut_src", source);
  const raw = await pyodide.runPythonAsync(`
import json, exocheck_mutate
sites = exocheck_mutate.generate_mutants(str(_exo_mut_src))
json.dumps([
    {
        "index": s.index,
        "operator": s.operator,
        "lineno": s.lineno,
        "description": s.description,
        "source": s.source,
    }
    for s in sites
])
`);
  return JSON.parse(String(raw));
}

async function handleRunMutant(
  targetPath: string,
  testPath: string,
  mutatedSource: string,
): Promise<{ exitCode: number }> {
  if (!pyodide) throw new Error("Pyodide worker is not loaded");
  const original = pyodide.FS.readFile(targetPath);
  const enc = new TextEncoder();
  try {
    pyodide.FS.writeFile(targetPath, enc.encode(mutatedSource));
    pyodide.globals.set("_exo_test_path", testPath);
    const rc = await pyodide.runPythonAsync(`
import io, os, sys, contextlib, importlib
import pytest

test_path = str(_exo_test_path)
work_dir = os.path.dirname(test_path) or "/work"
os.chdir(work_dir)
if work_dir not in sys.path:
    sys.path.insert(0, work_dir)
for mod_name in list(sys.modules.keys()):
    if mod_name in ("resumen", "test_resumen", "run_scenarios"):
        sys.modules.pop(mod_name, None)
importlib.invalidate_caches()

buf = io.StringIO()
with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
    code = int(pytest.main(["-q", "-x", "-p", "no:cacheprovider", test_path]))
code
`);
    return { exitCode: Number(rc) };
  } finally {
    pyodide.FS.writeFile(targetPath, original);
  }
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === "load") {
      await handleLoad(msg.assetBase, msg.wheels);
      self.postMessage({ id: msg.id, ok: true, result: null });
    } else if (msg.type === "writeFiles") {
      if (!pyodide) throw new Error("Pyodide worker is not loaded");
      for (const [path, bytes] of Object.entries(msg.files)) {
        ensureParentDir(pyodide.FS, path);
        pyodide.FS.writeFile(path, bytes);
      }
      self.postMessage({ id: msg.id, ok: true, result: null });
    } else if (msg.type === "readFiles") {
      if (!pyodide) throw new Error("Pyodide worker is not loaded");
      const out: Record<string, Uint8Array> = {};
      for (const path of msg.paths) {
        if (pyodide.FS.analyzePath(path).exists) {
          out[path] = new Uint8Array(pyodide.FS.readFile(path));
        }
      }
      self.postMessage({ id: msg.id, ok: true, result: out });
    } else if (msg.type === "run") {
      const res = await handleRun(msg.argv, msg.cwd);
      self.postMessage({ id: msg.id, ok: true, result: res });
    } else if (msg.type === "listMutants") {
      const res = await handleListMutants(msg.source);
      self.postMessage({ id: msg.id, ok: true, result: res });
    } else if (msg.type === "runMutant") {
      const res = await handleRunMutant(
        msg.targetPath,
        msg.testPath,
        msg.mutatedSource,
      );
      self.postMessage({ id: msg.id, ok: true, result: res });
    }
  } catch (err) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
