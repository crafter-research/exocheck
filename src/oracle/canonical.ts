import { sha256Hex, utf8Bytes } from "./evaluate.ts";
import type { Verdict } from "./types.ts";

function canonicalize(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  const obj = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const v = obj[key];
    if (v !== undefined) {
      sorted[key] = canonicalize(v);
    }
  }
  return sorted;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

export async function canonicalVerdictSha256(
  verdict: Verdict,
): Promise<string> {
  return sha256Hex(utf8Bytes(canonicalJson(verdict)));
}
