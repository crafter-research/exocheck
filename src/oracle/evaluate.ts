import { sha256HexPure } from "./sha256.ts";
import {
  ALLOWED_CUELLO,
  ERROR_KEYS,
  type ExpectedError,
  type ExpectedScenario,
  type ExpectedSummary,
  METRIC_KEYS,
  type MetricKey,
  type Observation,
  type OracleChecks,
  type OracleInputBundle,
  PROTOCOL_VERSION,
  SUMMARY_KEYS,
  type Verdict,
} from "./types.ts";

const textDecoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const textEncoder = new TextEncoder();

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", copy);
    const view = new Uint8Array(digest);
    let out = "";
    for (let i = 0; i < view.length; i += 1) {
      out += (view[i] ?? 0).toString(16).padStart(2, "0");
    }
    return out;
  }
  return sha256HexPure(bytes);
}

/**
 * Scan raw JSON text outside string literals to reject non-integer numeric tokens
 * such as `1.0` or `1e2` (which JS `JSON.parse` coerces to safe integers, whereas
 * Python parses them as floats). No valid field in the v0.1 schema is a float.
 */
export function hasNonIntegerJsonNumber(jsonText: string): boolean {
  let inString = false;
  let escaped = false;
  for (let i = 0; i < jsonText.length; i += 1) {
    const ch = jsonText[i] ?? "";
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === ".") {
      return true;
    }
    if (ch === "e" || ch === "E") {
      const prev = jsonText[i - 1] ?? "";
      if (prev >= "0" && prev <= "9") {
        return true;
      }
    }
  }
  return false;
}

export function isSafeRelativePath(relPath: string): boolean {
  if (typeof relPath !== "string" || relPath.length === 0) return false;
  if (relPath.includes("\0") || relPath.includes("\\")) return false;
  if (relPath.startsWith("/") || relPath.endsWith("/")) return false;
  const parts = relPath.split("/");
  for (const part of parts) {
    if (part === "" || part === "." || part === "..") return false;
  }
  return true;
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toUtf8Text(raw: Uint8Array | string): string {
  return typeof raw === "string" ? raw : textDecoder.decode(raw);
}

function validateExactKeys(
  obj: Record<string, unknown>,
  expectedKeys: readonly string[],
  scenarioId: string,
  prefix = "",
): Observation | null {
  const actualKeys = Object.keys(obj);
  const expectedSet = new Set(expectedKeys);
  const actualSet = new Set(actualKeys);

  const missing = expectedKeys.filter((k) => !actualSet.has(k));
  const extra = actualKeys.filter((k) => !expectedSet.has(k));

  if (missing.length > 0) {
    const field = prefix ? `${prefix}.${missing[0]}` : missing[0];
    return {
      scenario: scenarioId,
      code: "MISSING_KEY",
      field: field ?? "",
      message: `Missing required keys: ${missing.join(", ")}`,
    };
  }
  if (extra.length > 0) {
    const field = prefix ? `${prefix}.${extra[0]}` : extra[0];
    return {
      scenario: scenarioId,
      code: "EXTRA_KEY",
      field: field ?? "",
      message: `Unexpected extra keys: ${extra.join(", ")}`,
    };
  }
  return null;
}

function validateSummaryArtifact(
  scenarioId: string,
  parsed: Record<string, unknown>,
  expected: ExpectedSummary,
): Observation | null {
  const keyErr = validateExactKeys(parsed, SUMMARY_KEYS, scenarioId);
  if (keyErr) return keyErr;

  if (!isValidIsoDate(parsed.as_of)) {
    return {
      scenario: scenarioId,
      code: "INVALID_DATE",
      field: "as_of",
      message: `Expected strict YYYY-MM-DD calendar date for as_of, got ${JSON.stringify(parsed.as_of)}`,
    };
  }

  if (typeof parsed.pliego_key !== "string" || parsed.pliego_key.length === 0) {
    return {
      scenario: scenarioId,
      code: "INVALID_TYPE",
      field: "pliego_key",
      message: "pliego_key must be a non-empty string",
    };
  }

  if (!isPlainObject(parsed.metrics_c)) {
    return {
      scenario: scenarioId,
      code: "INVALID_TYPE",
      field: "metrics_c",
      message: "metrics_c must be a JSON object of integer centavos",
    };
  }

  const metricKeyErr = validateExactKeys(
    parsed.metrics_c,
    METRIC_KEYS,
    scenarioId,
    "metrics_c",
  );
  if (metricKeyErr) return metricKeyErr;

  const metrics: Record<MetricKey, number> = {} as Record<MetricKey, number>;
  for (const key of METRIC_KEYS) {
    const val = parsed.metrics_c[key];
    if (typeof val !== "number" || !Number.isSafeInteger(val)) {
      return {
        scenario: scenarioId,
        code: "INVALID_INTEGER",
        field: `metrics_c.${key}`,
        message: `metrics_c.${key} must be a safe integer (centavos), got ${JSON.stringify(val)}`,
      };
    }
    metrics[key] = val;
  }

  if (
    !Array.isArray(parsed.flags) ||
    !parsed.flags.every((f) => typeof f === "string")
  ) {
    return {
      scenario: scenarioId,
      code: "INVALID_TYPE",
      field: "flags",
      message: "flags must be an array of strings",
    };
  }

  const cuello = parsed.cuello;
  if (
    cuello !== null &&
    (typeof cuello !== "string" ||
      !(ALLOWED_CUELLO as readonly string[]).includes(cuello))
  ) {
    return {
      scenario: scenarioId,
      code: "INVALID_VALUE",
      field: "cuello",
      message: `cuello must be null or one of ${ALLOWED_CUELLO.join(", ")}, got ${JSON.stringify(cuello)}`,
    };
  }

  const mismatches: string[] = [];

  const gapSum =
    metrics.por_certificar_c +
    metrics.certificado_sin_comprometer_c +
    metrics.comp_anual_sin_mensual_c +
    metrics.comprometido_sin_devengar_c +
    metrics.devengado_sin_girar_c;
  const expectedTelescope = metrics.pim_c - metrics.girado_c;
  if (gapSum !== expectedTelescope) {
    mismatches.push(
      `telescoping invariant broken: sum(5 gaps)=${gapSum} != pim_c-girado_c=${expectedTelescope}`,
    );
  }

  if (parsed.as_of !== expected.as_of) {
    mismatches.push(`as_of: got ${parsed.as_of}, expected ${expected.as_of}`);
  }
  if (parsed.pliego_key !== expected.pliego_key) {
    mismatches.push(
      `pliego_key: got ${parsed.pliego_key}, expected ${expected.pliego_key}`,
    );
  }
  for (const key of METRIC_KEYS) {
    if (metrics[key] !== expected.metrics_c[key]) {
      mismatches.push(
        `metrics_c.${key}: got ${metrics[key]}, expected ${expected.metrics_c[key]}`,
      );
    }
  }

  const gotFlags = [...parsed.flags].sort();
  const expFlags = [...expected.flags].sort();
  if (JSON.stringify(gotFlags) !== JSON.stringify(expFlags)) {
    mismatches.push(
      `flags: got ${JSON.stringify(gotFlags)}, expected ${JSON.stringify(expFlags)}`,
    );
  }

  if (cuello !== expected.cuello) {
    mismatches.push(
      `cuello: got ${JSON.stringify(cuello)}, expected ${JSON.stringify(expected.cuello)}`,
    );
  }

  if (mismatches.length > 0) {
    return {
      scenario: scenarioId,
      code: "VALUE_MISMATCH",
      message: `${mismatches.length} mismatch(es): ${mismatches.slice(0, 3).join("; ")}`,
      details: mismatches,
    };
  }

  return null;
}

function validateErrorArtifact(
  scenarioId: string,
  parsed: Record<string, unknown>,
  expected: ExpectedError,
): Observation | null {
  const keyErr = validateExactKeys(parsed, ERROR_KEYS, scenarioId);
  if (keyErr) {
    return {
      scenario: scenarioId,
      code: "EXPECTED_ERROR_OBJECT",
      message: `Expected error object {error, as_of_dates} (${keyErr.message})`,
    };
  }

  if (typeof parsed.error !== "string" || parsed.error.length === 0) {
    return {
      scenario: scenarioId,
      code: "INVALID_TYPE",
      field: "error",
      message: "error must be a non-empty string",
    };
  }

  if (
    !Array.isArray(parsed.as_of_dates) ||
    !parsed.as_of_dates.every((d) => isValidIsoDate(d))
  ) {
    return {
      scenario: scenarioId,
      code: "INVALID_DATE",
      field: "as_of_dates",
      message: "as_of_dates must be an array of strict YYYY-MM-DD dates",
    };
  }

  const mismatches: string[] = [];
  if (parsed.error !== expected.error) {
    mismatches.push(`error: got ${parsed.error}, expected ${expected.error}`);
  }
  const gotDates = [...(parsed.as_of_dates as string[])].sort();
  const expDates = [...expected.as_of_dates].sort();
  if (JSON.stringify(gotDates) !== JSON.stringify(expDates)) {
    mismatches.push(
      `as_of_dates: got ${JSON.stringify(gotDates)}, expected ${JSON.stringify(expDates)}`,
    );
  }

  if (mismatches.length > 0) {
    return {
      scenario: scenarioId,
      code: "VALUE_MISMATCH",
      message: mismatches.join("; "),
      details: mismatches,
    };
  }

  return null;
}

export async function evaluate(
  bundle: OracleInputBundle,
  artifacts: Record<string, Uint8Array | string>,
): Promise<Verdict> {
  const { manifest, pinnedFiles } = bundle;
  const labId =
    typeof manifest?.lab_id === "string" && manifest.lab_id.length > 0
      ? manifest.lab_id
      : "unknown";

  if (
    !isPlainObject(manifest) ||
    manifest.protocol !== PROTOCOL_VERSION ||
    manifest.algorithm !== "sha256" ||
    !isPlainObject(manifest.files) ||
    Object.keys(manifest.files).length === 0
  ) {
    return {
      protocol: PROTOCOL_VERSION,
      lab_id: labId,
      status: "INVALID_ORACLE",
      manifest_verified: false,
      scenarios_checked: 0,
      scenarios_passed: 0,
      observations: [
        {
          scenario: "_oracle",
          code: "INVALID_MANIFEST",
          message:
            "Oracle manifest must declare protocol exocheck/0.1, algorithm sha256, and non-empty files map",
        },
      ],
    };
  }

  // Enforce pinning of checks.json and expected.json
  for (const required of ["oracle/checks.json", "oracle/expected.json"]) {
    if (!(required in manifest.files)) {
      return {
        protocol: PROTOCOL_VERSION,
        lab_id: labId,
        status: "ORACLE_TAMPERED",
        manifest_verified: false,
        scenarios_checked: 0,
        scenarios_passed: 0,
        observations: [
          {
            scenario: "_oracle",
            code: "UNPINNED_ORACLE_FILE",
            field: required,
            message: `Required oracle file is not pinned in manifest.json: ${required}`,
          },
        ],
      };
    }
  }

  // Verify every SHA-256 hash in manifest.files
  const tamperObs: Observation[] = [];
  const manifestPaths = Object.keys(manifest.files).sort();
  for (const relPath of manifestPaths) {
    const expectedHash = manifest.files[relPath];
    if (!isSafeRelativePath(relPath)) {
      tamperObs.push({
        scenario: "_oracle",
        code: "UNSAFE_MANIFEST_PATH",
        field: relPath,
        message: `Unsafe path in manifest.json: ${relPath}`,
      });
      continue;
    }
    if (
      typeof expectedHash !== "string" ||
      !/^[a-fA-F0-9]{64}$/.test(expectedHash)
    ) {
      tamperObs.push({
        scenario: "_oracle",
        code: "INVALID_HASH_FORMAT",
        field: relPath,
        message: `Invalid SHA-256 hex digest in manifest for ${relPath}`,
      });
      continue;
    }
    const bytes = pinnedFiles[relPath];
    if (!bytes) {
      tamperObs.push({
        scenario: "_oracle",
        code: "MANIFEST_FILE_MISSING",
        field: relPath,
        message: `Pinned file missing from bundle: ${relPath}`,
      });
      continue;
    }
    const actualHash = await sha256Hex(bytes);
    if (actualHash !== expectedHash.toLowerCase()) {
      tamperObs.push({
        scenario: "_oracle",
        code: "HASH_MISMATCH",
        field: relPath,
        message: `SHA-256 mismatch for ${relPath}: expected ${expectedHash.toLowerCase()}, got ${actualHash}`,
      });
    }
  }

  if (tamperObs.length > 0) {
    return {
      protocol: PROTOCOL_VERSION,
      lab_id: labId,
      status: "ORACLE_TAMPERED",
      manifest_verified: false,
      scenarios_checked: 0,
      scenarios_passed: 0,
      observations: tamperObs,
    };
  }

  // Parse checks.json and expected.json strictly from the verified pinned bytes
  let checks: OracleChecks;
  let expectedMap: Record<string, ExpectedScenario>;
  try {
    const checksBytes = pinnedFiles["oracle/checks.json"];
    const expectedBytes = pinnedFiles["oracle/expected.json"];
    if (!checksBytes || !expectedBytes) {
      throw new Error("Missing pinned checks or expected bytes");
    }
    checks = JSON.parse(toUtf8Text(checksBytes)) as OracleChecks;
    expectedMap = JSON.parse(toUtf8Text(expectedBytes)) as Record<
      string,
      ExpectedScenario
    >;
  } catch (err) {
    return {
      protocol: PROTOCOL_VERSION,
      lab_id: labId,
      status: "INVALID_ORACLE",
      manifest_verified: true,
      scenarios_checked: 0,
      scenarios_passed: 0,
      observations: [
        {
          scenario: "_oracle",
          code: "INVALID_ORACLE_JSON",
          message: `Failed to parse pinned oracle JSON: ${String(err)}`,
        },
      ],
    };
  }

  if (
    !isPlainObject(checks) ||
    checks.protocol !== PROTOCOL_VERSION ||
    !Array.isArray(checks.scenarios) ||
    checks.scenarios.length === 0
  ) {
    return {
      protocol: PROTOCOL_VERSION,
      lab_id: labId,
      status: "INVALID_ORACLE",
      manifest_verified: true,
      scenarios_checked: 0,
      scenarios_passed: 0,
      observations: [
        {
          scenario: "_oracle",
          code: "EMPTY_SCENARIOS",
          message:
            "Oracle checks.json must contain protocol exocheck/0.1 and at least one scenario",
        },
      ],
    };
  }

  // Evaluate each scenario strictly on declared output artifacts
  const observations: Observation[] = [];
  let passed = 0;

  for (const scenario of checks.scenarios) {
    if (!isSafeRelativePath(scenario.artifact)) {
      observations.push({
        scenario: scenario.id,
        code: "UNSAFE_ARTIFACT_PATH",
        field: "artifact",
        message: `Scenario artifact path escapes output root: ${scenario.artifact}`,
      });
      continue;
    }

    const expected = expectedMap[scenario.id];
    if (!expected || expected.kind !== scenario.kind) {
      observations.push({
        scenario: scenario.id,
        code: "MISSING_EXPECTED",
        message: `Expected contract missing or kind mismatch for scenario ${scenario.id}`,
      });
      continue;
    }

    const rawArtifact = artifacts[scenario.artifact];
    if (rawArtifact === undefined) {
      observations.push({
        scenario: scenario.id,
        code: "ARTIFACT_MISSING",
        field: scenario.artifact,
        message: `Declared artifact not found: ${scenario.artifact}`,
      });
      continue;
    }

    let rawText: string;
    let parsed: unknown;
    try {
      rawText = toUtf8Text(rawArtifact);
      if (rawText.startsWith("\uFEFF")) {
        throw new Error("UTF-8 BOM is not allowed in JSON artifacts");
      }
      parsed = JSON.parse(rawText);
    } catch (err) {
      observations.push({
        scenario: scenario.id,
        code: "INVALID_JSON",
        field: scenario.artifact,
        message: `Artifact is not valid JSON: ${String(err)}`,
      });
      continue;
    }

    if (hasNonIntegerJsonNumber(rawText)) {
      observations.push({
        scenario: scenario.id,
        code: "INVALID_INTEGER",
        field: scenario.artifact,
        message:
          "Artifact contains non-integer numeric literal (decimal point or scientific notation); all centavo quantities must be JSON integers",
      });
      continue;
    }

    if (!isPlainObject(parsed)) {
      observations.push({
        scenario: scenario.id,
        code: "INVALID_JSON_ROOT",
        field: scenario.artifact,
        message: "Artifact JSON root must be a plain object",
      });
      continue;
    }

    const obs =
      scenario.kind === "summary"
        ? validateSummaryArtifact(
            scenario.id,
            parsed,
            expected as ExpectedSummary,
          )
        : validateErrorArtifact(scenario.id, parsed, expected as ExpectedError);

    if (obs) {
      observations.push(obs);
    } else {
      passed += 1;
    }
  }

  return {
    protocol: PROTOCOL_VERSION,
    lab_id: checks.lab_id || labId,
    status: observations.length === 0 ? "PASS" : "FAIL",
    manifest_verified: true,
    scenarios_checked: checks.scenarios.length,
    scenarios_passed: passed,
    observations,
  };
}

export function utf8Bytes(text: string): Uint8Array {
  return textEncoder.encode(text);
}
