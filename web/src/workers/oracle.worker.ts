/// <reference lib="webworker" />

import {
  evaluate,
  isSafeRelativePath,
  type OracleManifest,
} from "../../../src/oracle/index.ts";

type OracleWorkerRequest =
  | {
      id: number;
      type: "verify";
      labBaseUrl: string;
      artifacts: Record<string, Uint8Array | string>;
    }
  | {
      id: number;
      type: "showOracle";
      labBaseUrl: string;
    };

async function fetchBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading ${url}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

self.onmessage = async (event: MessageEvent<OracleWorkerRequest>) => {
  const msg = event.data;
  try {
    const base = msg.labBaseUrl.endsWith("/")
      ? msg.labBaseUrl
      : `${msg.labBaseUrl}/`;

    if (msg.type === "showOracle") {
      const [checksRes, manifestRes] = await Promise.all([
        fetch(`${base}oracle/checks.json`),
        fetch(`${base}oracle/manifest.json`),
      ]);
      const checks = await checksRes.text();
      const manifest = await manifestRes.text();
      self.postMessage({
        id: msg.id,
        ok: true,
        result: { checks, manifest },
      });
      return;
    }

    if (msg.type === "verify") {
      const manifestRes = await fetch(`${base}oracle/manifest.json`);
      if (!manifestRes.ok) {
        throw new Error(
          `Could not fetch oracle/manifest.json: HTTP ${manifestRes.status}`,
        );
      }
      const manifest = (await manifestRes.json()) as OracleManifest;
      const pinnedFiles: Record<string, Uint8Array> = {};

      await Promise.all(
        Object.keys(manifest.files).map(async (relPath) => {
          if (!isSafeRelativePath(relPath)) return;
          try {
            pinnedFiles[relPath] = await fetchBytes(`${base}${relPath}`);
          } catch {
            // Missing pinned file will be surfaced cleanly as ORACLE_TAMPERED
          }
        }),
      );

      const verdict = await evaluate({ manifest, pinnedFiles }, msg.artifacts);
      self.postMessage({ id: msg.id, ok: true, result: verdict });
    }
  } catch (err) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
