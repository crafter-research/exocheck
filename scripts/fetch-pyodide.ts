#!/usr/bin/env bun
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sha256Hex } from "../src/oracle/index.ts";

interface PyodideLock {
  pyodide: {
    version: string;
    python: string;
    abi: string;
    tarball_url: string;
    tarball_sha256: string;
    keep_files: string[];
  };
  wheels: Array<{
    name: string;
    version: string;
    filename: string;
    url: string;
    sha256: string;
    size: number;
  }>;
}

async function fetchVerified(
  url: string,
  expectedSha256: string,
): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  const actual = await sha256Hex(bytes);
  if (actual !== expectedSha256.toLowerCase()) {
    throw new Error(
      `SHA-256 mismatch for ${url}: expected ${expectedSha256}, got ${actual}`,
    );
  }
  return bytes;
}

async function main() {
  const repoRoot = resolve(import.meta.dir, "..");
  const lockPath = join(repoRoot, "web", "pyodide-assets.lock.json");
  const lock = JSON.parse(readFileSync(lockPath, "utf8")) as PyodideLock;

  const outDir = join(repoRoot, "web", "public", "pyodide");
  const wheelsDir = join(outDir, "wheels");
  mkdirSync(wheelsDir, { recursive: true });

  // 1. Re-verify .stamp matching tarball_sha256 so lock bumps never ship stale binaries
  const stampPath = join(outDir, ".stamp");
  const currentStamp = existsSync(stampPath)
    ? readFileSync(stampPath, "utf8").trim()
    : "";
  const coreReady =
    currentStamp === lock.pyodide.tarball_sha256 &&
    lock.pyodide.keep_files.every((f) => existsSync(join(outDir, f)));

  if (!coreReady) {
    console.log(
      `Fetching Pyodide core ${lock.pyodide.version} (SHA-256 verified)...`,
    );
    const tarBytes = await fetchVerified(
      lock.pyodide.tarball_url,
      lock.pyodide.tarball_sha256,
    );
    const tmp = mkdtempSync(join(tmpdir(), "exocheck-pyodide-"));
    try {
      const tarPath = join(tmp, "pyodide-core.tar.bz2");
      writeFileSync(tarPath, tarBytes);
      const proc = Bun.spawnSync(["tar", "-xjf", tarPath, "-C", tmp], {
        stdout: "pipe",
        stderr: "pipe",
      });
      if (proc.exitCode !== 0) {
        throw new Error(`tar extract failed: ${proc.stderr.toString()}`);
      }
      for (const file of lock.pyodide.keep_files) {
        copyFileSync(join(tmp, "pyodide", file), join(outDir, file));
      }
      writeFileSync(stampPath, `${lock.pyodide.tarball_sha256}\n`, "utf8");
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  } else {
    console.log(
      `Pyodide core ${lock.pyodide.version} verified via .stamp in ${outDir}`,
    );
  }

  // 2. Fetch and SHA-256 verify all pinned wheels
  for (const whl of lock.wheels) {
    const dest = join(wheelsDir, whl.filename);
    if (existsSync(dest)) {
      const existingHash = await sha256Hex(new Uint8Array(readFileSync(dest)));
      if (existingHash === whl.sha256.toLowerCase()) {
        continue;
      }
    }
    console.log(`Fetching wheel ${whl.filename} (SHA-256 verified)...`);
    const bytes = await fetchVerified(whl.url, whl.sha256);
    writeFileSync(dest, bytes);
  }

  // 3. Stage lab01 static bundle, third-party licenses, and AST mutator
  const labOutDir = join(repoRoot, "web", "public", "lab01");
  rmSync(labOutDir, { recursive: true, force: true });
  mkdirSync(join(labOutDir, "work", "data"), { recursive: true });
  mkdirSync(join(labOutDir, "oracle", "provenance"), { recursive: true });
  mkdirSync(join(labOutDir, "solution"), { recursive: true });
  mkdirSync(join(labOutDir, "replay"), { recursive: true });

  const labSrc = join(repoRoot, "labs", "01-frozen-oracle");
  const labFiles = [
    "lab.json",
    "work/resumen.py",
    "work/test_resumen.py",
    "work/run_scenarios.py",
    "work/data/consistent.csv",
    "work/data/mixed_cutoff.csv",
    "work/data/inverted_sequence.csv",
    "work/data/pliego_011.csv",
    "oracle/checks.json",
    "oracle/expected.json",
    "oracle/manifest.json",
    "oracle/provenance/derivations.json",
    "oracle/provenance/README.md",
    "oracle/provenance/receipt-minsa-pp0068-diario.json",
    "oracle/provenance/receipt-minsa-pp0068-mensual.json",
    "oracle/provenance/receipt-minsa-generica-diario.json",
    "oracle/provenance/receipt-dp-generica-diario.json",
    "solution/resumen.py",
    "solution/test_resumen.py",
    "replay/constructed-replay.jsonl",
  ];
  for (const rel of labFiles) {
    copyFileSync(join(labSrc, rel), join(labOutDir, rel));
  }

  copyFileSync(
    join(repoRoot, "python", "exocheck", "mutate.py"),
    join(outDir, "exocheck_mutate.py"),
  );
  copyFileSync(
    join(repoRoot, "scripts", "third-party-licenses.txt"),
    join(outDir, "THIRD-PARTY-LICENSES.txt"),
  );

  // Stage PROTOCOL.md and LIMITS.md same-origin so offline classroom packs have zero dead links
  const docsOutDir = join(repoRoot, "web", "public", "docs");
  mkdirSync(docsOutDir, { recursive: true });
  copyFileSync(
    join(repoRoot, "spec", "PROTOCOL.md"),
    join(docsOutDir, "PROTOCOL.md"),
  );
  copyFileSync(join(repoRoot, "LIMITS.md"), join(docsOutDir, "LIMITS.md"));

  // 4. Write preliminary asset-manifest.json (finalized with Vite hashed bundles by finalize-sw.ts)
  const precacheUrls: string[] = ["./docs/PROTOCOL.md", "./docs/LIMITS.md"];
  let totalBytes =
    statSync(join(docsOutDir, "PROTOCOL.md")).size +
    statSync(join(docsOutDir, "LIMITS.md")).size;

  for (const file of [
    ...lock.pyodide.keep_files,
    "exocheck_mutate.py",
    "THIRD-PARTY-LICENSES.txt",
  ]) {
    const p = join(outDir, file);
    totalBytes += statSync(p).size;
    precacheUrls.push(`./pyodide/${file}`);
  }
  for (const whl of lock.wheels) {
    const p = join(wheelsDir, whl.filename);
    totalBytes += statSync(p).size;
    precacheUrls.push(`./pyodide/wheels/${whl.filename}`);
  }
  for (const rel of labFiles) {
    const p = join(labOutDir, rel);
    totalBytes += statSync(p).size;
    precacheUrls.push(`./lab01/${rel}`);
  }

  const assetManifest = {
    version: `exocheck-0.1.0-pyodide-${lock.pyodide.version}`,
    pyodide_version: lock.pyodide.version,
    python_version: lock.pyodide.python,
    total_bytes: totalBytes,
    total_mb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    wheels: lock.wheels.map((w) => `./pyodide/wheels/${w.filename}`),
    precache_urls: precacheUrls,
  };

  writeFileSync(
    join(repoRoot, "web", "public", "asset-manifest.json"),
    `${JSON.stringify(assetManifest, null, 2)}\n`,
    "utf8",
  );

  console.log(
    `Staged Pyodide ${lock.pyodide.version} + ${lock.wheels.length} wheels + Lab 01 (${assetManifest.total_mb} MB uncompressed across ${precacheUrls.length} same-origin assets).`,
  );
}

await main();
