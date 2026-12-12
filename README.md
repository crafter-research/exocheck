<p align="center">
  <a href="https://crafter.ing"><picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/crafter-glyph-dark.svg">
    <img src="assets/crafter-glyph-light.svg" alt="Crafter Research" width="72">
  </picture></a>
</p>

<h1 align="center">exocheck</h1>

<p align="center">External-oracle acceptance boundary and bilingual labs for independently verifying agent-written research code.</p>

<p align="center">
  <a href="https://exocheck.crafter.ing/?lang=en"><img alt="Live Workbench" src="https://img.shields.io/badge/live-exocheck.crafter.ing-2f5d4a"></a>
  <a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-2f5d4a"></a>
  <a href="spec/PROTOCOL.md"><img alt="Protocol: exocheck/0.1" src="https://img.shields.io/badge/protocol-exocheck%2F0.1-2f5d4a"></a>
  <img alt="Python 3.11+" src="https://img.shields.io/badge/python-3.11%2B-2f5d4a">
  <img alt="R base conformance" src="https://img.shields.io/badge/R-base%20conformance-2f5d4a">
</p>

<p align="center">
  <a href="https://exocheck.crafter.ing/?lang=en">Live Workbench (EN)</a> ·
  <a href="https://exocheck.crafter.ing/?lang=es">Mesa en Vivo (ES)</a> ·
  <a href="README.es.md">Leer en Español</a> ·
  <a href="spec/PROTOCOL.md">Protocol Spec</a> ·
  <a href="LIMITS.md">Honest Limits</a>
</p>

When the same coding agent writes both an analysis script and its unit tests, a green test suite is not evidence. Browser runtimes like Pyodide, webR, Quarto Live, JupyterLite, and marimo already solve *executing* research code. **exocheck** targets the missing layer: moving acceptance authority outside the author's editable workspace into a SHA-256 fingerprinted oracle that reads only declared JSON output files and never imports or executes the code under test.

Every check separates three signals: self-reported workspace tests (`pytest`), diagnostic pure-stdlib AST mutation testing (`exocheck mutate`, with baseline validation and watchdog timeout), and the authoritative external oracle (`exocheck verify`). Any language that reads the frozen inputs and writes `out/<scenario>.json` is judged by the identical oracle.

Developed by [Crafter Research](https://crafter.ing), Lima, Peru. Grounded in receipted public budget slices from Peru's MEF Consulta Amigable (SIAF) captured via [amigable](https://github.com/crafter-research/amigable) (Apache-2.0).

## Lab 01: The Frozen Oracle (Measured Results)

Lab 01 pairs **2 real receipted MEF slices** (`2026-12-09` diario and `2026-11-30` mensual, SHA-256 receipts under `oracle/provenance/`) with **1 explicitly documented synthetic stress case** (`oracle/provenance/derivations.json`). The seeded Python suite passes 4/4 in green while silently absorbing `+S/ 42,246,370.00` from a colliding agency code (`pliego 011`), zeroing a `-S/ 185,000.00` balance, and merging two cut-off dates.

| Implementation | Self-reported tests | AST mutants killed | External oracle (SHA-256) |
| --- | --- | --- | --- |
| Python, seeded (`work/resumen.py`) | 4/4 pass (green) | 8/26 (30.8%, timeouts=0) | FAIL 1/4 (`mixed_cutoff`, `inverted_sequence`, `pliego_011`) |
| Python, repaired (`solution/resumen.py` + Hypothesis) | 7/7 pass (2 property tests) | 34+/37 (>91%, 6/6 clamp mutants killed) | PASS 4/4 (exact centavo parity) |
| R, base R (`conformance/resumen.R`, zero packages) | n/a | n/a | PASS 4/4 (identical SHA-256 manifest) |

*Scope note (`v0.1`): the reference evaluator implements Lab 01's `summary`/`error` schema (strict integer centavos, ISO date validation, UTF-8 BOM rejection, path-traversal guard, 5-gap telescoping check). Generalizing declarative check kinds for Labs 2-5 and adding a browser `webR` adapter are planned for `exocheck/1.0`.*

## Quickstart (Python-only, zero JS needed)

Requires [uv](https://docs.astral.sh/uv/) (Python >=3.11), and optionally `Rscript` for R conformance.

```bash
# 1. Install dev dependencies (pytest + hypothesis) and local exocheck CLI
uv sync --no-config

# 2. Seeded workspace tests pass in green (exit 0)
uv run --no-config pytest labs/01-frozen-oracle/work -q

# 3. External SHA-256 oracle catches all 3 errors (exit 1)
uv run --no-config exocheck verify labs/01-frozen-oracle --mode work

# 4. Compare diagnostic AST mutation score on seeded vs. repaired code
uv run --no-config exocheck mutate labs/01-frozen-oracle/work/resumen.py --tests labs/01-frozen-oracle/work/test_resumen.py
uv run --no-config exocheck mutate labs/01-frozen-oracle/solution/resumen.py --tests labs/01-frozen-oracle/solution/test_resumen.py

# 5. Verify repaired Python solution (exit 0)
uv run --no-config exocheck verify labs/01-frozen-oracle --mode solution

# 6. Verify language-agnostic base R conformance against the identical oracle (exit 0)
Rscript labs/01-frozen-oracle/conformance/resumen.R labs/01-frozen-oracle/work/data out-r
uv run --no-config exocheck verify labs/01-frozen-oracle --artifacts out-r
```

## Browser Workbench & Classroom LAN Pack

Open the live workbench at [exocheck.crafter.ing/?lang=en](https://exocheck.crafter.ing/?lang=en) ([Español](https://exocheck.crafter.ing/?lang=es)), or build locally with [Bun](https://bun.sh):

```bash
bun install
bun run pack:lab01    # stages Pyodide 314.0.8 + 7 wheels, builds site + integrity SW, zips classroom LAN pack
bun run web:dev
```

- **Zero external requests:** Pyodide 314.0.8, `pytest 9.2.0`, `hypothesis 6.173.0` (`wasm32`), `PROTOCOL.md`, `LIMITS.md`, and Lab 01 are all served same-origin (`15.68 MB` one-time download uncompressed; `~9.3 MB` zipped classroom pack in `dist/exocheck-lab01-pack.zip`).
- **Classroom LAN HTTP & offline HTTPS:** Over plain HTTP on local Wi-Fi (`python3 serve-classroom.py 8080`), `verify` uses an inline FIPS 180-4 pure-TypeScript SHA-256 fallback so student laptops need zero internet. Over HTTPS or `localhost`, a build-time integrity-pinned Service Worker verifies every cached response against a SHA-256 table outside `CacheStorage` for full offline reloads.

## Verify All Suites

```bash
bun test                  # TS oracle invariants, pure-TS SHA-256 fallback, BOM/1.0/1e2, anatomy, i18n
uv run --no-config pytest # Python/TS parity, mutator baseline & empty-test rejection, timeout watchdog
bunx biome check          # Lint & format
```

## Layout

```text
spec/           exocheck/0.1 protocol specification and JSON schemas (oracle, verdict)
src/oracle/     zero-dependency TypeScript evaluator, pure-TS SHA-256 fallback, canonical verdict hash
src/runtime/    single-worker Pyodide RuntimeAdapter with main-thread watchdog termination
python/         pure-stdlib Python evaluator mirror, deterministic AST mutator, and CLI (`exocheck`)
labs/           Lab 01 (`work/`, `oracle/`, `solution/`, `conformance/resumen.R`, `replay/`)
skills/         tool-agnostic `SKILL.md` paired with deterministic CI immutability gate
web/            bilingual static workbench (Pyodide worker + separate Oracle worker + integrity SW)
scripts/        deterministic CSV builder, SHA-256 manifest freezer, build receipt, LAN packager
tests/          TypeScript (`bun test`) and Python (`pytest`) parity & adversarial suites
```

## Honest Limits

Browser mode is a tamper-evident teaching surface, not cheat-proof enforcement. Real enforcement lives in CI against a protected base branch (`git diff --exit-code origin/main -- ':(glob)labs/*/oracle/**' ':(glob)labs/*/work/data/**'`). Read the full threat model in [LIMITS.md](LIMITS.md).

## Licensing, Attribution & Citation

- **Source code & JSON schemas (`spec/*.schema.json`):** Apache-2.0 (`LICENSE`, `NOTICE`).
- **Educational labs, skills, and prose docs (`spec/*.md`):** CC BY 4.0 (`LICENSE-CONTENT`).
- **Constructed replay traces & annotations:** CC0 1.0 (`LICENSE-CONTENT`).
- **Public data attribution (mandatory):** Underlying budget figures originate from Peru's Ministerio de Economia y Finanzas (MEF Consulta Amigable / SIAF). ExoCheck is an independent project and is not affiliated with MEF.
- **Third-party browser binaries:** Pyodide 314.0.8 (MPL-2.0), CPython 3.14.2 (PSF-2.0), Hypothesis 6.173.0 (MPL-2.0); see `scripts/third-party-licenses.txt`.
- **Citation:** See [`CITATION.cff`](CITATION.cff) and [`.zenodo.json`](.zenodo.json).
