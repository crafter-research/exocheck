#!/usr/bin/env bun
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  evaluate,
  isSafeRelativePath,
  type OracleManifest,
} from "../src/oracle/index.ts";

function parseArgs(argv: string[]) {
  let labDir = "labs/01-frozen-oracle";
  let mode: "seeded" | "solution" | "artifacts" = "seeded";
  let artifactsDir = "";
  let asJson = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? "";
    if (arg === "--seeded") {
      mode = "seeded";
    } else if (arg === "--solution") {
      mode = "solution";
    } else if (arg === "--artifacts") {
      mode = "artifacts";
      artifactsDir = argv[i + 1] ?? "";
      i += 1;
    } else if (arg === "--json") {
      asJson = true;
    } else if (!arg.startsWith("-")) {
      labDir = arg;
    }
  }
  return { labDir: resolve(labDir), mode, artifactsDir, asJson };
}

function loadPinnedFiles(
  labDir: string,
  manifest: OracleManifest,
): Record<string, Uint8Array> {
  const pinned: Record<string, Uint8Array> = {};
  for (const relPath of Object.keys(manifest.files)) {
    if (!isSafeRelativePath(relPath)) continue;
    const full = join(labDir, relPath);
    if (existsSync(full)) {
      pinned[relPath] = new Uint8Array(readFileSync(full));
    }
  }
  return pinned;
}

function loadArtifacts(outDir: string): Record<string, Uint8Array> {
  const artifacts: Record<string, Uint8Array> = {};
  if (!existsSync(outDir)) return artifacts;
  for (const entry of readdirSync(outDir, { withFileTypes: true })) {
    if (entry.isFile()) {
      artifacts[entry.name] = new Uint8Array(
        readFileSync(join(outDir, entry.name)),
      );
    }
  }
  return artifacts;
}

function runPythonScenarios(
  labDir: string,
  modulePath: string,
  outDir: string,
): void {
  const runner = join(labDir, "work/run_scenarios.py");
  const dataDir = join(labDir, "work/data");
  const proc = Bun.spawnSync(["python3", runner, modulePath, dataDir, outDir], {
    stdout: "pipe",
    stderr: "pipe",
  });
  if (proc.exitCode !== 0) {
    throw new Error(
      `Scenario runner failed (exit ${proc.exitCode}): ${proc.stderr.toString()}`,
    );
  }
}

async function main() {
  const { labDir, mode, artifactsDir, asJson } = parseArgs(
    process.argv.slice(2),
  );
  const manifestPath = join(labDir, "oracle/manifest.json");
  const manifest = JSON.parse(
    readFileSync(manifestPath, "utf8"),
  ) as OracleManifest;
  const pinnedFiles = loadPinnedFiles(labDir, manifest);

  let tempOut: string | null = null;
  let targetArtifactsDir: string;

  try {
    if (mode === "artifacts") {
      if (!artifactsDir) {
        throw new Error("--artifacts requires a directory path");
      }
      targetArtifactsDir = resolve(artifactsDir);
    } else {
      tempOut = mkdtempSync(join(tmpdir(), "exocheck-out-"));
      targetArtifactsDir = tempOut;
      const modPath =
        mode === "seeded"
          ? join(labDir, "work/resumen.py")
          : join(labDir, "solution/resumen.py");
      runPythonScenarios(labDir, modPath, targetArtifactsDir);
    }

    const artifacts = loadArtifacts(targetArtifactsDir);
    const verdict = await evaluate({ manifest, pinnedFiles }, artifacts);

    if (asJson) {
      console.log(JSON.stringify(verdict, null, 2));
    } else {
      const icon = verdict.status === "PASS" ? "PASS" : verdict.status;
      console.log(
        `[ExoCheck Oracle] ${verdict.lab_id} (${mode}) -> ${icon} (${verdict.scenarios_passed}/${verdict.scenarios_checked} scenarios, manifest=${verdict.manifest_verified ? "verified" : "FAILED"})`,
      );
      for (const obs of verdict.observations) {
        console.log(`  - [${obs.scenario}] ${obs.code}: ${obs.message}`);
      }
    }

    process.exit(verdict.status === "PASS" ? 0 : 1);
  } finally {
    if (tempOut) {
      rmSync(tempOut, { recursive: true, force: true });
    }
  }
}

await main();
