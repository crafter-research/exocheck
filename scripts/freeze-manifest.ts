#!/usr/bin/env bun
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { PROTOCOL_VERSION, sha256Hex } from "../src/oracle/index.ts";

function collectFiles(rootDir: string, subDir: string): string[] {
  const full = join(rootDir, subDir);
  const entries = readdirSync(full, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const next = join(full, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(rootDir, relative(rootDir, next)));
    } else if (entry.isFile() && !entry.name.startsWith(".")) {
      results.push(relative(rootDir, next).replaceAll("\\", "/"));
    }
  }
  return results;
}

async function main() {
  const labDir = process.argv[2] ?? "labs/01-frozen-oracle";
  const checksPath = join(labDir, "oracle/checks.json");
  const checks = JSON.parse(readFileSync(checksPath, "utf8")) as {
    lab_id: string;
  };

  const candidates = [
    "oracle/checks.json",
    "oracle/expected.json",
    ...collectFiles(labDir, "oracle/provenance"),
    ...collectFiles(labDir, "work/data"),
  ].sort();

  const files: Record<string, string> = {};
  for (const relPath of candidates) {
    const raw = readFileSync(join(labDir, relPath));
    files[relPath] = await sha256Hex(new Uint8Array(raw));
  }

  const manifest = {
    protocol: PROTOCOL_VERSION,
    lab_id: checks.lab_id,
    algorithm: "sha256" as const,
    files,
  };

  const outPath = join(labDir, "oracle/manifest.json");
  writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`Pinned ${candidates.length} files into ${outPath}`);
}

await main();
