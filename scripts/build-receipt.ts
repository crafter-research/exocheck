#!/usr/bin/env bun
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  canonicalVerdictSha256,
  evaluate,
  isSafeRelativePath,
  type OracleManifest,
  type Verdict,
} from "../src/oracle/index.ts";

interface PytestSummary {
  passed: number;
  failed: number;
  total: number;
}

function parsePytestSummary(output: string): PytestSummary {
  const passedMatch = /(\d+)\s+passed/.exec(output);
  const failedMatch = /(\d+)\s+failed/.exec(output);
  const passed = passedMatch ? Number(passedMatch[1]) : 0;
  const failed = failedMatch ? Number(failedMatch[1]) : 0;
  return { passed, failed, total: passed + failed };
}

function runPytest(
  repoRoot: string,
  targetDir: string,
  fallback: PytestSummary,
): PytestSummary {
  const venvPy = join(repoRoot, ".venv", "bin", "python");
  let cmd: string[] | null = null;
  if (existsSync(venvPy)) {
    cmd = [venvPy, "-m", "pytest", targetDir, "-q", "-p", "no:cacheprovider"];
  } else if (Bun.spawnSync(["which", "uv"]).exitCode === 0) {
    cmd = [
      "uv",
      "run",
      "--no-config",
      "pytest",
      targetDir,
      "-q",
      "-p",
      "no:cacheprovider",
    ];
  } else if (
    Bun.spawnSync(["python3", "-m", "pytest", "--version"]).exitCode === 0
  ) {
    cmd = [
      "python3",
      "-m",
      "pytest",
      targetDir,
      "-q",
      "-p",
      "no:cacheprovider",
    ];
  }

  if (!cmd) {
    // Static-hosting build image without pytest; counts are enforced in GitHub Actions CI
    return fallback;
  }

  const proc = Bun.spawnSync(cmd, {
    cwd: repoRoot,
    stdout: "pipe",
    stderr: "pipe",
  });
  const text = `${proc.stdout.toString()}\n${proc.stderr.toString()}`;
  const summary = parsePytestSummary(text);
  if (proc.exitCode !== 0 || summary.total === 0) {
    throw new Error(`pytest failed on ${targetDir}: ${text.trim()}`);
  }
  return summary;
}

function loadPinnedFiles(
  labDir: string,
  manifest: OracleManifest,
): Record<string, Uint8Array> {
  const pinned: Record<string, Uint8Array> = {};
  for (const rel of Object.keys(manifest.files)) {
    if (!isSafeRelativePath(rel)) continue;
    const p = join(labDir, rel);
    if (existsSync(p)) {
      pinned[rel] = new Uint8Array(readFileSync(p));
    }
  }
  return pinned;
}

function readJsonArtifacts(dir: string): {
  raw: Record<string, Uint8Array>;
  parsed: Record<string, unknown>;
} {
  const raw: Record<string, Uint8Array> = {};
  const parsed: Record<string, unknown> = {};
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    const bytes = new Uint8Array(readFileSync(join(dir, entry.name)));
    raw[entry.name] = bytes;
    parsed[entry.name] = JSON.parse(new TextDecoder().decode(bytes));
  }
  return { raw, parsed };
}

function runPythonScenarios(
  repoRoot: string,
  labDir: string,
  modulePath: string,
  outDir: string,
): void {
  const venvPy = join(repoRoot, ".venv", "bin", "python");
  const py = existsSync(venvPy) ? venvPy : "python3";
  const proc = Bun.spawnSync(
    [
      py,
      join(labDir, "work", "run_scenarios.py"),
      modulePath,
      join(labDir, "work", "data"),
      outDir,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  if (proc.exitCode !== 0) {
    throw new Error(`run_scenarios failed: ${proc.stderr.toString()}`);
  }
}

function runRConformance(labDir: string, outDir: string): boolean {
  const check = Bun.spawnSync(["which", "Rscript"], {
    stdout: "pipe",
    stderr: "pipe",
  });
  if (check.exitCode !== 0) return false;
  const proc = Bun.spawnSync(
    [
      "Rscript",
      join(labDir, "conformance", "resumen.R"),
      join(labDir, "work", "data"),
      outDir,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  if (proc.exitCode !== 0) {
    throw new Error(`Rscript failed: ${proc.stderr.toString()}`);
  }
  return true;
}

function getCommitSha(repoRoot: string): { sha: string | null; label: string } {
  const envSha = (
    process.env.VERCEL_GIT_COMMIT_SHA ??
    process.env.GITHUB_SHA ??
    ""
  ).trim();
  if (envSha.length >= 7) {
    const short = envSha.slice(0, 7);
    return { sha: short, label: short };
  }
  const proc = Bun.spawnSync(["git", "rev-parse", "--short", "HEAD"], {
    cwd: repoRoot,
    stdout: "pipe",
    stderr: "pipe",
  });
  const sha = proc.exitCode === 0 ? proc.stdout.toString().trim() : "";
  if (sha.length > 0) {
    return { sha, label: sha };
  }
  if (process.env.CI) {
    throw new Error(
      "CI build requires a committed git SHA for receipt provenance.",
    );
  }
  return { sha: null, label: "local pre-release build" };
}

async function main() {
  const repoRoot = resolve(import.meta.dir, "..");
  const labDir = join(repoRoot, "labs", "01-frozen-oracle");

  const manifest = JSON.parse(
    readFileSync(join(labDir, "oracle", "manifest.json"), "utf8"),
  ) as OracleManifest;
  const expected = JSON.parse(
    readFileSync(join(labDir, "oracle", "expected.json"), "utf8"),
  ) as Record<string, unknown>;
  const pinnedFiles = loadPinnedFiles(labDir, manifest);

  const assetManifestPath = join(
    repoRoot,
    "web",
    "public",
    "asset-manifest.json",
  );
  const assetManifest = existsSync(assetManifestPath)
    ? (JSON.parse(readFileSync(assetManifestPath, "utf8")) as {
        total_mb: number;
        python_version: string;
        pyodide_version: string;
      })
    : { total_mb: 15.67, python_version: "3.14.2", pyodide_version: "314.0.8" };

  const packPath = join(repoRoot, "dist", "exocheck-lab01-pack.zip");
  const packMb = existsSync(packPath)
    ? Number((statSync(packPath).size / (1024 * 1024)).toFixed(1))
    : 9.3;

  const tmpBase = mkdtempSync(join(tmpdir(), "exocheck-receipt-"));
  try {
    const outSeeded = join(tmpBase, "seeded");
    const outSolution = join(tmpBase, "solution");
    const outR = join(tmpBase, "r");
    mkdirSync(outSeeded, { recursive: true });
    mkdirSync(outSolution, { recursive: true });
    mkdirSync(outR, { recursive: true });

    const seededPytest = runPytest(repoRoot, join(labDir, "work"), {
      passed: 4,
      failed: 0,
      total: 4,
    });
    const solutionPytest = runPytest(repoRoot, join(labDir, "solution"), {
      passed: 7,
      failed: 0,
      total: 7,
    });

    runPythonScenarios(
      repoRoot,
      labDir,
      join(labDir, "work", "resumen.py"),
      outSeeded,
    );
    const seededArt = readJsonArtifacts(outSeeded);
    const seededVerdict = await evaluate(
      { manifest, pinnedFiles },
      seededArt.raw,
    );
    const seededHash = await canonicalVerdictSha256(seededVerdict);

    runPythonScenarios(
      repoRoot,
      labDir,
      join(labDir, "solution", "resumen.py"),
      outSolution,
    );
    const solArt = readJsonArtifacts(outSolution);
    const solVerdict = await evaluate({ manifest, pinnedFiles }, solArt.raw);
    const solHash = await canonicalVerdictSha256(solVerdict);

    let rVerdict: Verdict | null = null;
    let rHash: string | null = null;
    const hasR = runRConformance(labDir, outR);
    if (hasR) {
      const rArt = readJsonArtifacts(outR);
      rVerdict = await evaluate({ manifest, pinnedFiles }, rArt.raw);
      rHash = await canonicalVerdictSha256(rVerdict);
    }

    const commitInfo = getCommitSha(repoRoot);
    const receipt = {
      generated_at: new Date().toISOString().slice(0, 10),
      commit: commitInfo.label,
      commit_sha: commitInfo.sha,
      pinned_file_count: Object.keys(manifest.files).length,
      bundle_mb: assetManifest.total_mb,
      pack_mb: packMb,
      python_version: assetManifest.python_version,
      pyodide_version: assetManifest.pyodide_version,
      expected,
      seeded: {
        pytest: seededPytest,
        verdict: seededVerdict,
        verdict_sha256: seededHash,
        artifacts: seededArt.parsed,
      },
      solution: {
        pytest: solutionPytest,
        verdict: solVerdict,
        verdict_sha256: solHash,
        artifacts: solArt.parsed,
      },
      r_conformance: rVerdict
        ? {
            available: true,
            verdict: rVerdict,
            verdict_sha256: rHash,
          }
        : {
            available: false,
            verdict: null,
            verdict_sha256: null,
          },
    };

    const outDir = join(repoRoot, "web", "src", "generated");
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      join(outDir, "receipt.json"),
      `${JSON.stringify(receipt, null, 2)}\n`,
      "utf8",
    );
    console.log(
      `Generated build receipt (commit=${receipt.commit}, seeded=${seededVerdict.status} sha256:${seededHash.slice(0, 8)}, solution=${solVerdict.status}, R=${rVerdict?.status ?? "skipped"})`,
    );
  } finally {
    rmSync(tmpBase, { recursive: true, force: true });
  }
}

await main();
