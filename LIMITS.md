# Honest Limits and Threat Model

ExoCheck moves verification authority outside the coding agent's editable workspace. It is not a cryptographic sandbox against a hostile local human with root or browser DevTools access.

## What ExoCheck guarantees

1. **Structural separation from the editable workspace:** During lab exercises and CI runs, the coding agent edits `/work` code only. The external oracle bundle (`oracle/checks.json`, `oracle/expected.json`, `oracle/provenance/*`, and frozen CSV slices under `work/data/`) is SHA-256 pinned in `oracle/manifest.json`.
2. **No code import across the boundary:** The oracle evaluator never imports, executes, or shares an interpreter state with learner or agent code. It reads only declared JSON artifact files from the designated output directory.
3. **Tamper evidence:** Any one-byte edit to a pinned oracle file or frozen dataset causes `verify` to abort with `ORACLE_TAMPERED` rather than returning a false pass. In the browser build (`web/dist/sw.js`), the Service Worker carries a build-time SHA-256 integrity map over all static assets so learner Python code inside Pyodide cannot poison `CacheStorage` with a forged oracle.
4. **Separation of signals:** Self-reported unit tests (`pytest` green) and AST mutation kill rates are diagnostic signals only. Neither can override or upgrade the authoritative external oracle verdict.

## What ExoCheck does NOT guarantee

1. **Browser mode is a teaching surface, not cheat-proof enforcement:** In a browser tab, code shares the page origin, a learner or agent could hardcode outputs directly in their script to match expected files, and a human with DevTools owns the tab. Real enforcement lives in CI against a protected base branch ref (`git diff --exit-code origin/<base> -- 'labs/*/oracle' 'labs/*/work/data'`).
2. **Local manifest re-pinning:** Locally running `scripts/freeze-manifest.ts` recomputes `oracle/manifest.json` and therefore defeats local tamper evidence. In CI and grading workflows, the protected base branch (and branch protection / CODEOWNERS over `labs/*/oracle` and `labs/*/work/data`) is the root of trust.
3. **v0.1 schema scope:** The `exocheck/0.1` reference evaluator implements the Lab 01 `summary` / `error` contract (exact integer centavos and the 5-gap telescoping check). Generalizing the declarative check language (`numeric_tolerance`, `row_set`, custom domain schemas) for Labs 2-5 is planned for `exocheck/1.0`.
4. **Completeness of an oracle:** An external oracle only catches failures covered by its pinned scenarios, schema invariants, and domain checks. That is why ExoCheck pairs external oracles with property-based testing (`hypothesis`) and mutation testing (`exocheck mutate`) to expose blind spots.
5. **Formal mathematical proof:** ExoCheck is not a theorem prover like Lean 4 or a model checker like TLA+. It applies the same structural discipline (a small external trusted checking boundary plus executable invariants) to empirical scientific scripts in Python and R.
