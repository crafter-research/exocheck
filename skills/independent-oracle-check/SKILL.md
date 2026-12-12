---
name: independent-oracle-check
description: Verify agent-written research code against a hash-pinned external oracle, executable invariants, and AST mutation diagnostics before claiming work is done.
license: CC-BY-4.0
---

# Independent Oracle Check (`exocheck`)

Instructions alone are not controls. Never treat a self-authored green unit test suite as sufficient proof that research software produces scientifically valid results.

## When to apply

Use this workflow whenever an AI coding agent or human modifies data-processing, statistical, or fiscal-analysis code in a research repository.

## Required deterministic steps

1. **Enforce the immutable root of trust in CI first:**
   - Never edit files inside `labs/*/oracle/` or `labs/*/work/data/` to make a check pass.
   - Enforce immutability against the protected base branch in CI:
     ```bash
     git diff --exit-code origin/main -- 'labs/*/oracle' 'labs/*/work/data'
     ```

2. **Separate the three signals:**
   - **Light 1 (Self-reported):** run the workspace test suite (`pytest -q`). A green result proves only internal consistency with tests the author could edit.
   - **Light 2 (Diagnostic):** run AST mutation testing (`exocheck mutate <target.py> --tests <test_file.py>`). Baseline tests must pass first; surviving mutants on boundary operators (`max(0, x)`, comparisons, `+`/`-`) reveal blind spots.
   - **Light 3 (Authoritative):** run the external oracle evaluator (`exocheck verify <lab_dir> --mode work` or `--artifacts <out_dir>`). This verifies the SHA-256 manifest and evaluates declared JSON outputs without importing `/work`.

3. **Repair with executable properties, not patches to symptoms:**
   - Add property-based tests (`hypothesis` with `@settings(derandomize=True, database=None)`) encoding both algebraic identities (such as the 5-gap telescoping identity `sum(five_phase_gaps) == pim_c - girado_c`) and monotone domain rules (such as `cuello` selection under non-inverted sequences).
   - Re-run all three lights. Work is accepted only when the external oracle returns `PASS` with zero observations and the base-ref immutability gate passes.

## Verification command pair

```bash
git diff --exit-code origin/main -- 'labs/*/oracle' 'labs/*/work/data'
exocheck verify labs/01-frozen-oracle --mode work
exocheck mutate labs/01-frozen-oracle/work/resumen.py --tests labs/01-frozen-oracle/work/test_resumen.py
```
