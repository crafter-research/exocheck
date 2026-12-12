import { canonicalVerdictSha256, type Verdict } from "@exocheck/oracle";
import {
  type BrowserMutantOutcome,
  PyodideWorkerAdapter,
} from "@exocheck/runtime";
import { BashShell } from "@wterm/just-bash";
import { defineCommand } from "just-bash";
import { useCallback, useEffect, useRef, useState } from "react";
import buildReceipt from "../generated/receipt.json";

export type BuildReceipt = typeof buildReceipt;

export interface ReplayEvent {
  step: number;
  source?: string;
  action?: string;
  prompt?: string;
  summary?: string;
  self_tests?: { status: string; passed: number; failed: number };
  oracle?: {
    status: string;
    passed: number;
    total: number;
    observations?: string[];
  };
}

export type ProvenancePhase =
  | "recorded"
  | "save_data"
  | "loading"
  | "running_tests"
  | "running_oracle"
  | "reproduced"
  | "mismatch"
  | "edited"
  | "error";

export interface PytestResultState {
  status: "IDLE" | "RUNNING" | "PASS" | "FAIL";
  passed: number;
  failed: number;
  total: number;
  summary: string;
}

export interface MutationResultState {
  status: "IDLE" | "RUNNING" | "DONE" | "ERROR";
  killed: number;
  timeouts: number;
  survived: number;
  errors: number;
  total: number;
  progress: number;
  survivors: BrowserMutantOutcome[];
  errorMessage?: string;
}

interface AssetManifest {
  version: string;
  pyodide_version: string;
  python_version: string;
  total_bytes: number;
  total_mb: number;
  wheels: string[];
  precache_urls: string[];
}

const SCENARIO_OUTPUTS = [
  "consistent.json",
  "mixed_cutoff.json",
  "inverted_sequence.json",
  "pliego_011.json",
] as const;

const CSV_FILES = [
  "consistent.csv",
  "mixed_cutoff.csv",
  "inverted_sequence.csv",
  "pliego_011.csv",
] as const;

const enc = new TextEncoder();
const dec = new TextDecoder();

function resolveOriginUrl(path: string): string {
  const clean = path.startsWith("/") ? `.${path}` : path;
  return new URL(clean, window.location.href).href;
}

function formatPrompt(cwd: string): string {
  const short = cwd.replace(/^\/work\/?/, "/work") || "/work";
  return `\x1b[36mexocheck\x1b[0m:\x1b[34m${short}\x1b[0m$ `;
}

function parsePytestCounts(stdout: string): { passed: number; failed: number } {
  const p = /(\d+)\s+passed/.exec(stdout);
  const f = /(\d+)\s+failed/.exec(stdout);
  return {
    passed: p ? Number(p[1]) : 0,
    failed: f ? Number(f[1]) : 0,
  };
}

function detectSaveData(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  return Boolean(conn?.saveData);
}

export function useExoRuntime() {
  const receipt = buildReceipt as BuildReceipt;

  const [runtimeReady, setRuntimeReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [verifyingNow, setVerifyingNow] = useState(false);
  const [phase, setPhase] = useState<ProvenancePhase>(() =>
    detectSaveData() ? "save_data" : "recorded",
  );
  const [errorMsg, setErrorMsg] = useState("");
  const [swReady, setSwReady] = useState(false);
  const [isSecureCtx] = useState(() =>
    typeof window !== "undefined" ? window.isSecureContext : true,
  );

  // Code state
  const [resumenCode, setResumenCode] = useState("");
  const [testCode, setTestCode] = useState("");
  const [solutionCode, setSolutionCode] = useState("");
  const [solutionTests, setSolutionTests] = useState("");
  const [seededCode, setSeededCode] = useState("");
  const [seededTests, setSeededTests] = useState("");
  const [dirty, setDirty] = useState(false);
  const [usingSolution, setUsingSolution] = useState(false);
  const [replayEvents, setReplayEvents] = useState<ReplayEvent[]>([]);

  // Live vs recorded verification states (seeded from build receipt so zero empty cold start!)
  const [pytestState, setPytestState] = useState<PytestResultState>({
    status: "PASS",
    passed: receipt.seeded.pytest.passed,
    failed: receipt.seeded.pytest.failed,
    total: receipt.seeded.pytest.total,
    summary: `${receipt.seeded.pytest.passed} passed`,
  });
  const [verdict, setVerdict] = useState<Verdict>(
    receipt.seeded.verdict as Verdict,
  );
  const [verdictSha, setVerdictSha] = useState<string>(
    receipt.seeded.verdict_sha256,
  );
  const [artifacts, setArtifacts] = useState<Record<string, unknown>>(
    receipt.seeded.artifacts as Record<string, unknown>,
  );
  const [mutation, setMutation] = useState<MutationResultState>({
    status: "IDLE",
    killed: 0,
    timeouts: 0,
    survived: 0,
    errors: 0,
    total: 0,
    progress: 0,
    survivors: [],
  });

  // Track which guided steps the user has executed live
  const [stepDone, setStepDone] = useState({
    s1: false,
    s2: false,
    s3: false,
    s4: false,
    s5: false,
  });

  // Refs for stable access inside terminal handlers & workers
  const adapterRef = useRef<PyodideWorkerAdapter | null>(null);
  const oracleWorkerRef = useRef<Worker | null>(null);
  const oracleCallIdRef = useRef(1);
  const shellRef = useRef<BashShell | null>(null);
  const filesLoadedRef = useRef(false);
  const dirtyRef = useRef(false);
  const resumenRef = useRef("");
  const testRef = useRef("");
  const runnerRef = useRef("");
  const csvsRef = useRef<Record<string, string>>({});
  const replayRef = useRef<ReplayEvent[]>([]);
  const seededCodeRef = useRef("");
  const seededTestsRef = useRef("");
  const solutionCodeRef = useRef("");
  const solutionTestsRef = useRef("");
  const assetManifestRef = useRef<AssetManifest | null>(null);

  dirtyRef.current = dirty;
  resumenRef.current = resumenCode;
  testRef.current = testCode;
  replayRef.current = replayEvents;

  const callOracleWorker = useCallback(
    <T>(payload: Record<string, unknown>): Promise<T> => {
      const worker = oracleWorkerRef.current;
      if (!worker) {
        return Promise.reject(new Error("Oracle worker not initialized"));
      }
      const id = oracleCallIdRef.current;
      oracleCallIdRef.current += 1;

      return new Promise<T>((resolve, reject) => {
        const onMsg = (
          ev: MessageEvent<{
            id: number;
            ok: boolean;
            result?: T;
            error?: string;
          }>,
        ) => {
          if (ev.data.id !== id) return;
          worker.removeEventListener("message", onMsg);
          if (ev.data.ok) resolve(ev.data.result as T);
          else reject(new Error(ev.data.error ?? "Oracle worker error"));
        };
        worker.addEventListener("message", onMsg);
        worker.postMessage({ id, ...payload });
      });
    },
    [],
  );

  const syncWorkToPyodide = useCallback(async () => {
    const adapter = adapterRef.current;
    if (!adapter) throw new Error("Python runtime not ready");

    let curResumen = resumenRef.current;
    let curTests = testRef.current;
    const bash = shellRef.current?.bash;
    if (bash) {
      try {
        const fsResumen = await bash.fs.readFile("/work/resumen.py");
        if (fsResumen !== curResumen) {
          curResumen = fsResumen;
          setResumenCode(fsResumen);
          setDirty(true);
        }
        const fsTests = await bash.fs.readFile("/work/test_resumen.py");
        if (fsTests !== curTests) {
          curTests = fsTests;
          setTestCode(fsTests);
          setDirty(true);
        }
      } catch {
        // Ignore before shell mount
      }
    }

    const files: Record<string, Uint8Array> = {
      "/work/resumen.py": enc.encode(curResumen),
      "/work/test_resumen.py": enc.encode(curTests),
      "/work/run_scenarios.py": enc.encode(runnerRef.current),
    };
    for (const [name, content] of Object.entries(csvsRef.current)) {
      files[`/work/data/${name}`] = enc.encode(content);
    }
    await adapter.writeFiles(files);
  }, []);

  const writeFilesToBash = useCallback(
    async (resumen: string, tests: string) => {
      const bash = shellRef.current?.bash;
      if (!bash) return;
      await bash.fs.writeFile("/work/resumen.py", resumen);
      await bash.fs.writeFile("/work/test_resumen.py", tests);
    },
    [],
  );

  const execPytest = useCallback(
    async (
      extraArgs: string[] = [],
      fromAutorun = false,
    ): Promise<{ stdout: string; stderr: string; exitCode: number }> => {
      const adapter = adapterRef.current;
      if (!adapter) {
        return {
          stdout: "",
          stderr: "Python is still loading...\n",
          exitCode: 1,
        };
      }
      if (!fromAutorun) {
        setPytestState((prev) => ({ ...prev, status: "RUNNING" }));
      }
      await syncWorkToPyodide();
      const res = await adapter.run({
        argv: ["pytest", ...extraArgs, "/work/test_resumen.py"],
        cwd: "/work",
        timeoutMs: 30_000,
      });
      const counts = parsePytestCounts(res.stdout);
      const lastLine =
        res.stdout.trim().split("\n").filter(Boolean).at(-1) ??
        (res.exitCode === 0 ? "passed" : "failed");
      setPytestState({
        status: res.exitCode === 0 ? "PASS" : "FAIL",
        passed: counts.passed,
        failed: counts.failed,
        total: counts.passed + counts.failed,
        summary: lastLine,
      });
      if (!fromAutorun) {
        setStepDone((s) => ({ ...s, s1: true }));
      }
      return res;
    },
    [syncWorkToPyodide],
  );

  const execVerify = useCallback(
    async (
      fromAutorun = false,
    ): Promise<{
      stdout: string;
      stderr: string;
      exitCode: number;
      verdict?: Verdict;
      verdictSha?: string;
    }> => {
      const adapter = adapterRef.current;
      if (!adapter) {
        return {
          stdout: "",
          stderr: "Python is still loading...\n",
          exitCode: 1,
        };
      }
      setVerifyingNow(true);
      try {
        await syncWorkToPyodide();
        const runRes = await adapter.run({
          argv: [
            "python",
            "/work/run_scenarios.py",
            "/work/resumen.py",
            "/work/data",
            "/work/out",
          ],
          cwd: "/work",
          timeoutMs: 20_000,
        });
        if (runRes.exitCode !== 0) {
          return runRes;
        }

        const declaredPaths = SCENARIO_OUTPUTS.map((n) => `/work/out/${n}`);
        const rawOut = await adapter.readFiles(declaredPaths);
        const outBytes: Record<string, Uint8Array> = {};
        const outParsed: Record<string, unknown> = {};
        for (const name of SCENARIO_OUTPUTS) {
          const bytes = rawOut[`/work/out/${name}`];
          if (bytes) {
            outBytes[name] = bytes;
            try {
              outParsed[name] = JSON.parse(dec.decode(bytes));
            } catch {
              // Invalid JSON will be caught by the oracle worker
            }
          }
        }

        const labBaseUrl = resolveOriginUrl("./lab01/");
        const v = await callOracleWorker<Verdict>({
          type: "verify",
          labBaseUrl,
          artifacts: outBytes,
        });
        const hash = await canonicalVerdictSha256(v);

        setVerdict(v);
        setVerdictSha(hash);
        setArtifacts(outParsed);

        if (dirtyRef.current) {
          setPhase("edited");
        } else if (hash === receipt.seeded.verdict_sha256) {
          setPhase("reproduced");
        } else {
          setPhase("mismatch");
        }

        if (!fromAutorun) {
          setStepDone((s) => ({
            ...s,
            s2: true,
            s5: dirtyRef.current && v.status === "PASS" ? true : s.s5,
          }));
        }

        const lines = [
          `[ExoCheck Oracle] ${v.lab_id} -> ${v.status} (${v.scenarios_passed}/${v.scenarios_checked} scenarios, manifest=${v.manifest_verified ? "SHA-256 verified" : "TAMPERED"})`,
        ];
        for (const obs of v.observations) {
          lines.push(`  - [${obs.scenario}] ${obs.code}: ${obs.message}`);
        }
        return {
          stdout: `${lines.join("\n")}\n`,
          stderr: "",
          exitCode: v.status === "PASS" ? 0 : 1,
          verdict: v,
          verdictSha: hash,
        };
      } finally {
        setVerifyingNow(false);
      }
    },
    [callOracleWorker, syncWorkToPyodide],
  );

  const execMutate = useCallback(async (): Promise<{
    stdout: string;
    stderr: string;
    exitCode: number;
  }> => {
    const adapter = adapterRef.current;
    if (!adapter) {
      return {
        stdout: "",
        stderr: "Python is still loading...\n",
        exitCode: 1,
      };
    }
    await syncWorkToPyodide();

    const baseline = await adapter.run({
      argv: ["pytest", "/work/test_resumen.py"],
      cwd: "/work",
      timeoutMs: 25_000,
    });
    if (baseline.exitCode !== 0) {
      const msg = `Baseline pytest must pass before mutation testing (exit ${baseline.exitCode}).`;
      setMutation((m) => ({ ...m, status: "ERROR", errorMessage: msg }));
      return { stdout: "", stderr: `[ExoCheck Mutator] ${msg}\n`, exitCode: 2 };
    }

    const sites = await adapter.listMutants(resumenRef.current);
    setMutation({
      status: "RUNNING",
      killed: 0,
      timeouts: 0,
      survived: 0,
      errors: 0,
      total: sites.length,
      progress: 0,
      survivors: [],
    });

    let killed = 0;
    let timeouts = 0;
    let survived = 0;
    let errors = 0;
    const survivors: BrowserMutantOutcome[] = [];

    for (let i = 0; i < sites.length; i += 1) {
      const site = sites[i];
      if (!site) continue;
      const res = await adapter.runMutant(
        site,
        "/work/resumen.py",
        "/work/test_resumen.py",
        8_000,
      );
      if (res.outcome === "KILLED") killed += 1;
      else if (res.outcome === "KILLED_TIMEOUT") timeouts += 1;
      else if (res.outcome === "ERROR") errors += 1;
      else {
        survived += 1;
        survivors.push(res);
      }
      setMutation({
        status: i + 1 === sites.length ? "DONE" : "RUNNING",
        killed,
        timeouts,
        survived,
        errors,
        total: sites.length,
        progress: i + 1,
        survivors: [...survivors],
      });
    }

    setStepDone((s) => ({ ...s, s3: true }));
    const denom = killed + survived;
    const pct = denom > 0 ? ((killed / denom) * 100).toFixed(1) : "0.0";
    const lines = [
      `[ExoCheck Mutator] killed ${killed}/${denom} (${pct}%, total=${sites.length}, timeouts=${timeouts}, errors=${errors}, survived=${survived})`,
    ];
    for (const s of survivors.slice(0, 8)) {
      lines.push(
        `  SURVIVED #${s.index} L${s.lineno} [${s.operator}]: ${s.description}`,
      );
    }
    return { stdout: `${lines.join("\n")}\n`, stderr: "", exitCode: 0 };
  }, [syncWorkToPyodide]);

  // Ref wrappers so terminal commands never hold stale closures
  const cmdsRef = useRef({
    execPytest,
    execVerify,
    execMutate,
    syncWorkToPyodide,
    callOracleWorker,
  });
  cmdsRef.current = {
    execPytest,
    execVerify,
    execMutate,
    syncWorkToPyodide,
    callOracleWorker,
  };

  // Start Pyodide load + autorun reproduction
  const startRuntimeAndReproduce = useCallback(async () => {
    const adapter = adapterRef.current;
    const manifest = assetManifestRef.current;
    if (!adapter || !manifest) return;
    setErrorMsg("");
    setPhase("loading");
    try {
      const assetBase = resolveOriginUrl("./pyodide/");
      const wheelUrls = manifest.wheels.map((w) => resolveOriginUrl(w));
      await adapter.load({ assetBase, packages: wheelUrls });
      setRuntimeReady(true);

      setPhase("running_tests");
      await cmdsRef.current.execPytest([], true);

      setPhase("running_oracle");
      await cmdsRef.current.execVerify(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setPhase("error");
    }
  }, []);

  // Boot static lab files, Service Worker, and workers
  useEffect(() => {
    let cancelled = false;

    const onSwMessage = (ev: MessageEvent<{ type?: string }>) => {
      if (ev.data?.type === "exocheck-precache-complete" && !cancelled) {
        setSwReady(true);
      }
    };

    if (window.isSecureContext && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onSwMessage);
      navigator.serviceWorker
        .register("./sw.js")
        .then(async () => {
          await navigator.serviceWorker.ready;
          const m = await fetch("./asset-manifest.json").then(
            (r) => r.json() as Promise<AssetManifest>,
          );
          const urls = m.precache_urls ?? [];
          if (urls.length > 0 && "caches" in window) {
            const checks = await Promise.all(
              urls.map((u) => caches.match(resolveOriginUrl(u))),
            );
            if (!cancelled && checks.every(Boolean)) {
              setSwReady(true);
            }
          }
        })
        .catch(() => {
          // Ignore in restricted environments
        });
    }

    const oracleWorker = new Worker(
      new URL("../workers/oracle.worker.ts", import.meta.url),
      { type: "module" },
    );
    oracleWorkerRef.current = oracleWorker;

    const adapter = new PyodideWorkerAdapter(
      () =>
        new Worker(new URL("../workers/pyodide.worker.ts", import.meta.url), {
          type: "module",
        }),
    );
    adapterRef.current = adapter;

    (async () => {
      try {
        const [
          manifestData,
          workResumen,
          workTests,
          workRunner,
          solResumen,
          solTests,
          replayText,
          ...csvTexts
        ] = await Promise.all([
          fetch("./asset-manifest.json").then(
            (r) => r.json() as Promise<AssetManifest>,
          ),
          fetch("./lab01/work/resumen.py").then((r) => r.text()),
          fetch("./lab01/work/test_resumen.py").then((r) => r.text()),
          fetch("./lab01/work/run_scenarios.py").then((r) => r.text()),
          fetch("./lab01/solution/resumen.py").then((r) => r.text()),
          fetch("./lab01/solution/test_resumen.py").then((r) => r.text()),
          fetch("./lab01/replay/constructed-replay.jsonl").then((r) =>
            r.text(),
          ),
          ...CSV_FILES.map((c) =>
            fetch(`./lab01/work/data/${c}`).then((r) => r.text()),
          ),
        ]);

        if (cancelled) return;

        const csvMap: Record<string, string> = {};
        CSV_FILES.forEach((name, idx) => {
          csvMap[name] = csvTexts[idx] ?? "";
        });

        assetManifestRef.current = manifestData;
        runnerRef.current = workRunner;
        csvsRef.current = csvMap;
        seededCodeRef.current = workResumen;
        seededTestsRef.current = workTests;
        solutionCodeRef.current = solResumen;
        solutionTestsRef.current = solTests;
        filesLoadedRef.current = true;

        setSeededCode(workResumen);
        setSeededTests(workTests);
        setSolutionCode(solResumen);
        setSolutionTests(solTests);
        setResumenCode(workResumen);
        setTestCode(workTests);
        setReplayEvents(
          replayText
            .split("\n")
            .filter((l) => l.trim().length > 0)
            .map((l) => JSON.parse(l) as ReplayEvent),
        );

        // Populate bash FS if terminal mounted earlier
        if (shellRef.current?.bash) {
          const bash = shellRef.current.bash;
          await bash.fs.writeFile("/work/resumen.py", workResumen);
          await bash.fs.writeFile("/work/test_resumen.py", workTests);
          await bash.fs.writeFile("/work/run_scenarios.py", workRunner);
          for (const [k, v] of Object.entries(csvMap)) {
            await bash.fs.writeFile(`/work/data/${k}`, v);
          }
        }

        // Autoload after first paint unless user has Save-Data enabled
        if (!detectSaveData()) {
          const schedule =
            typeof window.requestIdleCallback === "function"
              ? (cb: () => void) =>
                  window.requestIdleCallback(cb, { timeout: 600 })
              : (cb: () => void) => window.setTimeout(cb, 150);
          schedule(() => {
            if (!cancelled) {
              void startRuntimeAndReproduce();
            }
          });
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
          setPhase("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (window.isSecureContext && "serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      }
      void adapter.dispose();
      oracleWorker.terminate();
    };
  }, [startRuntimeAndReproduce]);

  const attachTerminal = useCallback(async (write: (data: string) => void) => {
    const initialFiles: Record<string, string> = {};
    if (filesLoadedRef.current) {
      initialFiles["/work/resumen.py"] = resumenRef.current;
      initialFiles["/work/test_resumen.py"] = testRef.current;
      initialFiles["/work/run_scenarios.py"] = runnerRef.current;
      for (const [k, v] of Object.entries(csvsRef.current)) {
        initialFiles[`/work/data/${k}`] = v;
      }
    }

    const shell = new BashShell({
      files: initialFiles,
      cwd: "/work",
      greeting: ["ExoCheck v0.1 · type help"],
      prompt: formatPrompt,
    });
    shellRef.current = shell;
    await shell.attach(write);

    const bash = shell.bash;
    if (!bash) return;

    bash.registerCommand(
      defineCommand("pytest", async (args) =>
        cmdsRef.current.execPytest(args, false),
      ),
    );
    bash.registerCommand(
      defineCommand("verify", async () => {
        const r = await cmdsRef.current.execVerify(false);
        return { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode };
      }),
    );
    bash.registerCommand(
      defineCommand("mutate", async () => cmdsRef.current.execMutate()),
    );
    bash.registerCommand(
      defineCommand("run", async () => {
        const adapter = adapterRef.current;
        if (!adapter) {
          return { stdout: "", stderr: "Python is loading...\n", exitCode: 1 };
        }
        await cmdsRef.current.syncWorkToPyodide();
        return adapter.run({
          argv: [
            "python",
            "/work/run_scenarios.py",
            "/work/resumen.py",
            "/work/data",
            "/work/out",
          ],
          cwd: "/work",
          timeoutMs: 20_000,
        });
      }),
    );
    bash.registerCommand(
      defineCommand("python", async (args) => {
        const adapter = adapterRef.current;
        if (!adapter) {
          return { stdout: "", stderr: "Python is loading...\n", exitCode: 1 };
        }
        await cmdsRef.current.syncWorkToPyodide();
        return adapter.run({
          argv: ["python", ...args],
          cwd: "/work",
          timeoutMs: 20_000,
        });
      }),
    );
    bash.registerCommand(
      defineCommand("oracle", async (args) => {
        if (args[0] !== "show") {
          return {
            stdout: "Usage: oracle show (read-only pinned bundle)\n",
            stderr: "",
            exitCode: 0,
          };
        }
        const labBaseUrl = resolveOriginUrl("./lab01/");
        const data = await cmdsRef.current.callOracleWorker<{
          checks: string;
          manifest: string;
        }>({ type: "showOracle", labBaseUrl });
        return {
          stdout: `=== oracle/checks.json ===\n${data.checks}\n=== oracle/manifest.json ===\n${data.manifest}\n`,
          stderr: "",
          exitCode: 0,
        };
      }),
    );
    bash.registerCommand(
      defineCommand("agent", async (args) => {
        if (args[0] !== "replay") {
          return { stdout: "Usage: agent replay\n", stderr: "", exitCode: 0 };
        }
        const lines = replayRef.current.map(
          (e) =>
            `Step ${e.step} [${e.action ?? "init"}] (${e.source ?? "constructed_example"}): ${e.summary ?? e.prompt ?? ""}`,
        );
        return { stdout: `${lines.join("\n")}\n`, stderr: "", exitCode: 0 };
      }),
    );
    bash.registerCommand(
      defineCommand("help", async () => ({
        stdout: `${[
          "ExoCheck shell commands:",
          "  pytest         Run tests in the editable workspace",
          "  verify         Run scenarios & check outputs in the oracle",
          "  mutate         Run stdlib AST mutation diagnostics",
          "  oracle show    Print read-only checks.json & SHA-256 manifest",
          "  agent replay   Print constructed false-green trace",
          "  python <file>  Run a Python file",
        ].join("\n")}\n`,
        stderr: "",
        exitCode: 0,
      })),
    );
  }, []);

  const handleTerminalData = useCallback((data: string) => {
    void shellRef.current?.handleInput(data);
  }, []);

  const runCommand = useCallback(
    async (cmd: "pytest" | "verify" | "mutate" | "pytest && verify") => {
      if (!runtimeReady || busy) return;
      setBusy(true);
      try {
        if (shellRef.current) {
          await shellRef.current.handleInput(`${cmd}\r`);
        } else if (cmd === "pytest") {
          await execPytest([], false);
        } else if (cmd === "verify") {
          await execVerify(false);
        } else if (cmd === "pytest && verify") {
          await execPytest([], false);
          await execVerify(false);
        } else {
          await execMutate();
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, execMutate, execPytest, execVerify, runtimeReady],
  );

  const editResumen = useCallback(
    (next: string) => {
      resumenRef.current = next;
      dirtyRef.current = true;
      setResumenCode(next);
      setDirty(true);
      setUsingSolution(false);
      setPhase("edited");
      setStepDone((s) => ({ ...s, s4: true }));
      void writeFilesToBash(next, testRef.current);
    },
    [writeFilesToBash],
  );

  const editTests = useCallback(
    (next: string) => {
      testRef.current = next;
      dirtyRef.current = true;
      setTestCode(next);
      setDirty(true);
      setUsingSolution(false);
      setPhase("edited");
      void writeFilesToBash(resumenRef.current, next);
    },
    [writeFilesToBash],
  );

  const applySolution = useCallback(async () => {
    if (!solutionCodeRef.current) return;
    resumenRef.current = solutionCodeRef.current;
    testRef.current = solutionTestsRef.current;
    dirtyRef.current = true;
    setResumenCode(solutionCodeRef.current);
    setTestCode(solutionTestsRef.current);
    setDirty(true);
    setUsingSolution(true);
    setPhase("edited");
    setStepDone((s) => ({ ...s, s4: true, s5: false }));
    setMutation({
      status: "IDLE",
      killed: 0,
      timeouts: 0,
      survived: 0,
      errors: 0,
      total: 0,
      progress: 0,
      survivors: [],
    });
    await writeFilesToBash(solutionCodeRef.current, solutionTestsRef.current);
  }, [writeFilesToBash]);

  const applySolutionAndVerify = useCallback(async () => {
    if (!runtimeReady || busy) return;
    setBusy(true);
    try {
      await applySolution();
      await execPytest([], false);
      await execVerify(false);
    } finally {
      setBusy(false);
    }
  }, [applySolution, busy, execPytest, execVerify, runtimeReady]);

  const resetSeeded = useCallback(async () => {
    if (!seededCodeRef.current) return;
    resumenRef.current = seededCodeRef.current;
    testRef.current = seededTestsRef.current;
    dirtyRef.current = false;
    setResumenCode(seededCodeRef.current);
    setTestCode(seededTestsRef.current);
    setDirty(false);
    setUsingSolution(false);
    setStepDone({ s1: false, s2: false, s3: false, s4: false, s5: false });
    setPytestState({
      status: "PASS",
      passed: receipt.seeded.pytest.passed,
      failed: receipt.seeded.pytest.failed,
      total: receipt.seeded.pytest.total,
      summary: `${receipt.seeded.pytest.passed} passed`,
    });
    setVerdict(receipt.seeded.verdict as Verdict);
    setVerdictSha(receipt.seeded.verdict_sha256);
    setArtifacts(receipt.seeded.artifacts as Record<string, unknown>);
    setPhase(runtimeReady ? "reproduced" : "recorded");
    setMutation({
      status: "IDLE",
      killed: 0,
      timeouts: 0,
      survived: 0,
      errors: 0,
      total: 0,
      progress: 0,
      survivors: [],
    });
    await writeFilesToBash(seededCodeRef.current, seededTestsRef.current);
  }, [runtimeReady, writeFilesToBash]);

  return {
    receipt,
    runtimeReady,
    busy,
    verifyingNow,
    phase,
    errorMsg,
    swReady,
    isSecureCtx,
    resumenCode,
    testCode,
    seededCode,
    seededTests,
    solutionCode,
    solutionTests,
    dirty,
    usingSolution,
    replayEvents,
    pytestState,
    verdict,
    verdictSha,
    artifacts,
    mutation,
    stepDone,
    actions: {
      startRuntimeAndReproduce,
      attachTerminal,
      handleTerminalData,
      runCommand,
      editResumen,
      editTests,
      applySolution,
      applySolutionAndVerify,
      resetSeeded,
    },
  };
}
