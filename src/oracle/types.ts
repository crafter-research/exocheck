export const PROTOCOL_VERSION = "exocheck/0.1" as const;

export const METRIC_KEYS = [
  "pim_c",
  "certificacion_c",
  "comp_anual_c",
  "comp_mensual_c",
  "devengado_c",
  "girado_c",
  "por_certificar_c",
  "certificado_sin_comprometer_c",
  "comp_anual_sin_mensual_c",
  "comprometido_sin_devengar_c",
  "devengado_sin_girar_c",
  "saldo_por_devengar_c",
] as const;

export type MetricKey = (typeof METRIC_KEYS)[number];

export const SUMMARY_KEYS = [
  "as_of",
  "pliego_key",
  "metrics_c",
  "flags",
  "cuello",
] as const;

export const ERROR_KEYS = ["error", "as_of_dates"] as const;

export const ALLOWED_CUELLO = [
  "por_certificar",
  "certificado_sin_comprometer",
  "comprometido_sin_devengar",
] as const;

export type CuelloPhase = (typeof ALLOWED_CUELLO)[number] | null;

export interface OracleManifest {
  protocol: typeof PROTOCOL_VERSION;
  lab_id: string;
  algorithm: "sha256";
  files: Record<string, string>;
}

export interface ScenarioCheck {
  id: string;
  artifact: string;
  kind: "summary" | "error";
  description: string;
}

export interface OracleChecks {
  protocol: typeof PROTOCOL_VERSION;
  lab_id: string;
  output_root: string;
  scenarios: ScenarioCheck[];
}

export interface ExpectedSummary {
  kind: "summary";
  as_of: string;
  pliego_key: string;
  metrics_c: Record<MetricKey, number>;
  flags: string[];
  cuello: CuelloPhase;
}

export interface ExpectedError {
  kind: "error";
  error: string;
  as_of_dates: string[];
}

export type ExpectedScenario = ExpectedSummary | ExpectedError;

export interface Observation {
  scenario: string;
  code: string;
  message: string;
  field?: string;
  details?: string[];
}

export type VerdictStatus =
  | "PASS"
  | "FAIL"
  | "ORACLE_TAMPERED"
  | "INVALID_ORACLE";

export interface Verdict {
  protocol: typeof PROTOCOL_VERSION;
  lab_id: string;
  status: VerdictStatus;
  manifest_verified: boolean;
  scenarios_checked: number;
  scenarios_passed: number;
  observations: Observation[];
}

export interface OracleInputBundle {
  manifest: OracleManifest;
  pinnedFiles: Record<string, Uint8Array>;
}

export interface RuntimeAdapter {
  id: "pyodide" | "webr";
  load(opts: { assetBase: string; packages: string[] }): Promise<void>;
  writeFiles(files: Record<string, Uint8Array>): Promise<void>;
  run(cmd: {
    argv: string[];
    cwd: string;
    timeoutMs: number;
  }): Promise<{ exitCode: number; stdout: string; stderr: string }>;
  readFiles(paths: string[]): Promise<Record<string, Uint8Array>>;
  dispose(): Promise<void>;
}
