# ExoCheck Acceptance-Boundary Protocol (`exocheck/0.1`)

## Purpose

`exocheck/0.1` defines a minimal, language-agnostic verification boundary for research software written with or without AI coding agents. Any runtime capable of reading frozen inputs and writing deterministic JSON artifacts (`out/<scenario>.json`) can be verified by the same external oracle evaluator without importing or executing the code under test.

## Core Invariants

Every conforming implementation of `exocheck/0.1` MUST enforce these six invariants:

1. **No cross-boundary execution:** The oracle evaluator NEVER imports, `eval`s, or executes files from the editable workspace (`/work`). It consumes only declared JSON artifact files from `output_root`.
2. **SHA-256 manifest pinning:** Before evaluating any artifact, the evaluator verifies every entry in `oracle/manifest.json` using SHA-256 (`checks.json`, `expected.json`, provenance receipts, and frozen input datasets). A missing file or 1-byte mismatch MUST abort evaluation with status `ORACLE_TAMPERED`.
3. **Diagnostic vs. authoritative separation:** Self-reported unit test suites (`pytest`, `testthat`) and mutation testing kill rates are diagnostic signals only. They MUST NEVER alter or upgrade the authoritative oracle `status`.
4. **Single live runtime per page (browser adapters):** Browser implementations MUST run at most one active interpreter worker at a time (Pyodide or webR) to respect low-RAM classroom hardware.
5. **Same-origin execution (offline classroom mode):** Browser labs MUST load runtime assets and wheels from same-origin bundles with zero third-party CDN requests.
6. **Strict typed data validation:** Financial and scientific quantities declared as integer centavos (`metrics_c`) MUST be finite JSON safe integers (never floats, strings, booleans, `NaN`, or `null`). Invalid types, extra or missing keys, malformed ISO dates (`as_of`), empty scenario lists, and path-traversal attempts (`../`, absolute paths) MUST produce structured failure observations without crashing.

## Artifact Exchange Contract

A lab defines `oracle/checks.json`, `oracle/expected.json`, and `oracle/manifest.json`.

1. The runtime under test (Python locally, Python in Pyodide, R via `Rscript`, or future adapters) executes each declared scenario on the frozen input files and writes one JSON file per scenario to `out/<artifact>`.
2. The oracle evaluator:
   - validates `manifest.json` SHA-256 hashes over the bundle and frozen inputs,
   - validates `checks.json` has at least one scenario and no unsafe artifact paths,
   - parses and strictly validates each `out/<artifact>` JSON file,
   - compares observed fields against `expected.json` and structural invariants (such as the 5-gap telescoping conservation law `sum(gaps) == pim_c - girado_c`),
   - emits a `Verdict` matching `spec/verdict.v0.schema.json`.

## Reference Browser RuntimeAdapter Contract

Browser runtimes integrate with `exocheck/0.1` through a narrow worker adapter interface (implemented in `src/oracle/types.ts`):

```ts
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
```

Oracle files MUST NEVER be mounted into the editable `/work` virtual filesystem exposed to the learner or coding agent. Read-only inspection (`oracle show`) reads directly from the pinned bundle.

## Non-Goals

- ExoCheck is NOT a browser IDE or a new programming language runtime.
- ExoCheck does NOT replace Quarto Live, JupyterLite, or marimo; it defines an external acceptance boundary that can interoperate with them via artifact exchange.
- See `LIMITS.md` for the explicit threat model separating browser tamper-evidence from CI enforcement.
