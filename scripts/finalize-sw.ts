#!/usr/bin/env bun
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { sha256Hex, utf8Bytes } from "../src/oracle/index.ts";

function walkFiles(dir: string, root: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, root));
    } else if (entry.isFile() && !entry.name.startsWith(".")) {
      out.push(relative(root, full).replaceAll("\\", "/"));
    }
  }
  return out;
}

async function main() {
  const repoRoot = resolve(import.meta.dir, "..");
  const distDir = join(repoRoot, "web", "dist");
  const manifestPath = join(distDir, "asset-manifest.json");
  const swPath = join(distDir, "sw.js");

  const assetManifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    version: string;
    pyodide_version: string;
    python_version: string;
    wheels: string[];
    precache_urls: string[];
    total_bytes: number;
    total_mb: number;
    integrity?: Record<string, string>;
  };

  // Compute SHA-256 for every immutable built asset in web/dist
  // (excluding sw.js, asset-manifest.json, vercel.json, and index.html which edge hosts may augment)
  const allFiles = walkFiles(distDir, distDir)
    .filter(
      (rel) =>
        rel !== "sw.js" &&
        rel !== "asset-manifest.json" &&
        rel !== "vercel.json" &&
        rel !== "index.html",
    )
    .sort();

  const integrity: Record<string, string> = {};
  let totalBytes = 0;
  for (const rel of allFiles) {
    const full = join(distDir, rel);
    const bytes = new Uint8Array(readFileSync(full));
    totalBytes += statSync(full).size;
    integrity[`./${rel}`] = await sha256Hex(bytes);
  }

  const mapDigest = (
    await sha256Hex(utf8Bytes(JSON.stringify(integrity)))
  ).slice(0, 12);
  const cacheName = `exocheck-${mapDigest}`;

  // Finalize asset-manifest.json with ALL built chunks (including Vite hashed JS/CSS/workers)
  assetManifest.version = cacheName;
  assetManifest.precache_urls = Object.keys(integrity);
  assetManifest.integrity = integrity;
  assetManifest.total_bytes = totalBytes;
  assetManifest.total_mb = Number((totalBytes / (1024 * 1024)).toFixed(2));

  writeFileSync(
    manifestPath,
    `${JSON.stringify(assetManifest, null, 2)}\n`,
    "utf8",
  );

  // Inject cacheName + full SHA-256 integrity map directly into dist/sw.js.
  // sw.js itself is NEVER stored in CacheStorage, so learner Python in Pyodide
  // cannot rewrite the integrity table or poison cached oracle files.
  const swTemplate = readFileSync(swPath, "utf8");
  const finalizedSw = swTemplate
    .replace("__EXOCHECK_CACHE_NAME__", cacheName)
    .replace("__EXOCHECK_INTEGRITY_MAP__", JSON.stringify(integrity, null, 2));

  writeFileSync(swPath, finalizedSw, "utf8");
  console.log(
    `Finalized Service Worker (${cacheName}) with SHA-256 integrity map covering ${allFiles.length} built assets (${assetManifest.total_mb} MB uncompressed).`,
  );
}

await main();
