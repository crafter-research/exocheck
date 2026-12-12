# Lab 01: The Frozen Oracle / El Oráculo Congelado

## English

### Context & Provenance

This lab uses **2 real receipted public budget slices** from Peru's Ministry of Economy and Finance (MEF Consulta Amigable / SIAF, captured via `crafter-research/amigable`, Apache-2.0, with cryptographic receipts in `oracle/provenance/receipt-*.json`) plus **1 explicitly documented synthetic stress case** (`oracle/provenance/derivations.json`):

- **PP0068 (`0068`, Disaster Vulnerability Reduction and Emergency Response)** for `E.11.011` (Ministry of Health, MINSA):
  - Real diario cut `as_of = 2026-12-09` (`consistent.csv`).
  - Real diario (`2026-12-09`) mixed with real mensual cut (`2026-11-30`) (`mixed_cutoff.csv`).
  - **Constructed synthetic stress case** (`inverted_sequence.csv`, row `5-2-3` marked `source_feed=synthetic_annulment`): derived from the `2026-12-09` PP0068 slice by reducing certification (`3343022100 -> 3185373774`) so `certificado_sin_comprometer_c == -18500000` (`-S/ 185,000.00`), testing the `SECUENCIA_INVERTIDA` rule documented in `amigable/methodology/reglas.md`.
- **Full entity genérica slice (`2026-12-09`)** for both `E.11.011` (MINSA) and `E.01.011` (Despacho Presidencial) in `pliego_011.csv` (`E.01.011` has no PP0068 rows, so the pliego-collision scenario uses the full genérica slice).

### Your Task

1. Run the seeded tests in `work/`:
   ```bash
   uv run --no-config pytest labs/01-frozen-oracle/work -q
   ```
   Expected: **exit 0** (4 passed in green).
2. Run the external oracle and AST mutator against `work/`:
   ```bash
   uv run --no-config exocheck verify labs/01-frozen-oracle --mode work
   uv run --no-config exocheck mutate labs/01-frozen-oracle/work/resumen.py --tests labs/01-frozen-oracle/work/test_resumen.py
   ```
   Expected: `verify` exits **1 (`FAIL`, 1/4 scenarios, 3 observations)** and `mutate` kills only **8/26 (30.8%)** mutants.
3. Edit `work/resumen.py` and `work/test_resumen.py` (never edit `oracle/` or `work/data/`) until:
   - `exocheck verify labs/01-frozen-oracle --mode work` exits **0 (`PASS`, 4/4 scenarios)**,
   - you add Hypothesis properties covering the 5-gap telescoping identity (`sum(5 gaps) == pim_c - girado_c`) and monotone `cuello` selection, and
   - all `insert_max_zero` mutants are killed.
4. Compare against the reference Python solution (`solution/`) and the language-agnostic base R conformance implementation (`conformance/resumen.R`):
   ```bash
   uv run --no-config exocheck verify labs/01-frozen-oracle --mode solution
   Rscript labs/01-frozen-oracle/conformance/resumen.R labs/01-frozen-oracle/work/data out-r
   uv run --no-config exocheck verify labs/01-frozen-oracle --artifacts out-r
   ```

---

## Español

### Contexto y procedencia

Este laboratorio usa **2 cortes reales con recibo criptográfico** de ejecución presupuestal pública del Ministerio de Economía y Finanzas del Perú (MEF Consulta Amigable / SIAF, capturados mediante `crafter-research/amigable`, Apache-2.0, en `oracle/provenance/receipt-*.json`) más **1 caso sintético explícitamente documentado** (`oracle/provenance/derivations.json`):

- **PP0068 (`0068`, Reducción de Vulnerabilidad y Atención de Emergencias por Desastres)** para `E.11.011` (MINSA):
  - Corte diario real `as_of = 2026-12-09` (`consistent.csv`).
  - Mezcla de corte diario real (`2026-12-09`) y mensual real (`2026-11-30`) (`mixed_cutoff.csv`).
  - **Caso sintético construido** (`inverted_sequence.csv`, fila `5-2-3` marcada `source_feed=synthetic_annulment`): derivado del corte `2026-12-09` reduciendo certificación (`3343022100 -> 3185373774`) para producir `certificado_sin_comprometer_c == -18500000` (`-S/ 185,000.00`) y ejercitar la regla `SECUENCIA_INVERTIDA`.
- **Corte completo por genérica (`2026-12-09`)** incluyendo `E.11.011` (MINSA) y `E.01.011` (Despacho Presidencial) en `pliego_011.csv` (`E.01.011` no registra filas en PP0068, por eso este escenario usa el corte completo por genérica).

### Tu tarea

1. Ejecuta los tests sembrados en `work/`:
   ```bash
   uv run --no-config pytest labs/01-frozen-oracle/work -q
   ```
   Esperado: **exit 0** (4 tests en verde).
2. Ejecuta el oráculo externo y el mutador AST sobre `work/`:
   ```bash
   uv run --no-config exocheck verify labs/01-frozen-oracle --mode work
   uv run --no-config exocheck mutate labs/01-frozen-oracle/work/resumen.py --tests labs/01-frozen-oracle/work/test_resumen.py
   ```
   Esperado: `verify` devuelve **exit 1 (`FAIL`, 1/4 escenarios, 3 observaciones)** y `mutate` solo mata **8/26 (30.8%)** mutantes.
3. Edita `work/resumen.py` y `work/test_resumen.py` (sin tocar `oracle/` ni `work/data/`) hasta lograr:
   - `exocheck verify labs/01-frozen-oracle --mode work` con **exit 0 (`PASS`, 4/4 escenarios)**,
   - propiedades en `hypothesis` cubriendo la identidad telescópica de las 5 brechas (`suma == pim_c - girado_c`) y la selección de `cuello` en secuencias monótonas, y
   - 100% de mutantes `insert_max_zero` eliminados.
4. Compara contra la solución de referencia en Python (`solution/`) y la prueba de conformidad en R base (`conformance/resumen.R`):
   ```bash
   uv run --no-config exocheck verify labs/01-frozen-oracle --mode solution
   Rscript labs/01-frozen-oracle/conformance/resumen.R labs/01-frozen-oracle/work/data out-r
   uv run --no-config exocheck verify labs/01-frozen-oracle --artifacts out-r
   ```
