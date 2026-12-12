<p align="center">
  <a href="https://crafter.ing"><picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/crafter-glyph-dark.svg">
    <img src="assets/crafter-glyph-light.svg" alt="Crafter Research" width="72">
  </picture></a>
</p>

<h1 align="center">exocheck</h1>

<p align="center">Frontera de aceptación con oráculo externo y laboratorios bilingües para verificar código científico escrito con agentes de IA.</p>

<p align="center">
  <a href="https://exocheck.crafter.ing/?lang=es"><img alt="Mesa en Vivo" src="https://img.shields.io/badge/vivo-exocheck.crafter.ing-2f5d4a"></a>
  <a href="LICENSE"><img alt="Licencia: Apache-2.0" src="https://img.shields.io/badge/licencia-Apache--2.0-2f5d4a"></a>
  <a href="spec/PROTOCOL.md"><img alt="Protocolo: exocheck/0.1" src="https://img.shields.io/badge/protocolo-exocheck%2F0.1-2f5d4a"></a>
  <img alt="Python 3.11+" src="https://img.shields.io/badge/python-3.11%2B-2f5d4a">
  <img alt="Conformidad R base" src="https://img.shields.io/badge/R-conformidad%20base-2f5d4a">
</p>

<p align="center">
  <a href="https://exocheck.crafter.ing/?lang=es">Mesa en Vivo (ES)</a> ·
  <a href="https://exocheck.crafter.ing/?lang=en">Live Workbench (EN)</a> ·
  <a href="README.md">Read in English</a> ·
  <a href="spec/PROTOCOL.md">Especificación</a> ·
  <a href="LIMITS.md">Límites Honestos</a>
</p>

Cuando el mismo agente escribe el código de análisis y sus propios tests, una suite en verde no es evidencia. Herramientas como Pyodide, webR, Quarto Live, JupyterLite y marimo ya resuelven *ejecutar* código científico. **exocheck** ataca la capa que falta: sacar la autoridad de aceptación del espacio editable hacia un oráculo con huella digital SHA-256 que solo lee archivos JSON de salida declarados y nunca importa ni ejecuta el código evaluado.

Cada verificación separa tres señales: los tests del espacio editable (`pytest`), el diagnóstico de mutación AST en Python stdlib (`exocheck mutate`, con baseline obligatorio y watchdog de timeout) y el veredicto autoritativo del oráculo externo (`exocheck verify`). Cualquier lenguaje que lea los insumos congelados y escriba `out/<scenario>.json` se evalúa contra exactamente el mismo oráculo.

Desarrollado por [Crafter Research](https://crafter.ing), Lima, Perú. Basado en cortes públicos con recibo criptográfico del MEF Consulta Amigable (SIAF) capturados vía [amigable](https://github.com/crafter-research/amigable) (Apache-2.0).

## Lab 01: El Oráculo Congelado (Resultados Medidos)

El Lab 01 combina **2 cortes reales con recibo SHA-256** (`2026-12-09` diario y `2026-11-30` mensual en `oracle/provenance/`) más **1 caso sintético explícitamente documentado** (`oracle/provenance/derivations.json`). La suite sembrada en Python pasa 4/4 en verde mientras absorbe `+S/ 42,246,370.00` por colisión del código `pliego 011`, recorta `-S/ 185,000.00` a cero y mezcla dos fechas de corte.

| Implementación | Tests propios | Mutantes AST muertos | Oráculo externo (SHA-256) |
| --- | --- | --- | --- |
| Python, sembrado (`work/resumen.py`) | 4/4 pasan (verde) | 8/26 (30.8%, timeouts=0) | FAIL 1/4 (`mixed_cutoff`, `inverted_sequence`, `pliego_011`) |
| Python, reparado (`solution/resumen.py` + Hypothesis) | 7/7 pasan (2 propiedades) | 34+/37 (>91%, 6/6 mutantes de recorte muertos) | PASS 4/4 (paridad al centavo) |
| R, R base (`conformance/resumen.R`, cero paquetes) | n/a | n/a | PASS 4/4 (mismo manifiesto SHA-256) |

*Alcance de `v0.1`: el evaluador de referencia implementa el esquema `summary`/`error` del Lab 01 (centavos enteros estrictos, fechas ISO válidas, rechazo de BOM UTF-8, protección contra path traversal e identidad telescópica de 5 brechas). La generalización para los Labs 2-5 y el adaptador `webR` en navegador forman parte de `exocheck/1.0`.*

## Inicio rápido (solo Python, cero JS requerido)

Requiere [uv](https://docs.astral.sh/uv/) (Python >=3.11) y opcionalmente `Rscript` para conformidad en R.

```bash
# 1. Instalar dependencias de desarrollo (pytest + hypothesis) y CLI local
uv sync --no-config

# 2. Los tests sembrados pasan en verde (exit 0)
uv run --no-config pytest labs/01-frozen-oracle/work -q

# 3. El oráculo externo SHA-256 atrapa los 3 errores (exit 1)
uv run --no-config exocheck verify labs/01-frozen-oracle --mode work

# 4. Comparar tasa de mutantes muertos en código sembrado vs. reparado
uv run --no-config exocheck mutate labs/01-frozen-oracle/work/resumen.py --tests labs/01-frozen-oracle/work/test_resumen.py
uv run --no-config exocheck mutate labs/01-frozen-oracle/solution/resumen.py --tests labs/01-frozen-oracle/solution/test_resumen.py

# 5. Verificar solución reparada en Python (exit 0)
uv run --no-config exocheck verify labs/01-frozen-oracle --mode solution

# 6. Verificar conformidad en R base contra exactamente el mismo oráculo (exit 0)
Rscript labs/01-frozen-oracle/conformance/resumen.R labs/01-frozen-oracle/work/data out-r
uv run --no-config exocheck verify labs/01-frozen-oracle --artifacts out-r
```

## Mesa web y paquete LAN de aula

Abre la mesa en vivo en [exocheck.crafter.ing/?lang=es](https://exocheck.crafter.ing/?lang=es) ([English](https://exocheck.crafter.ing/?lang=en)), o compila en local con [Bun](https://bun.sh):

```bash
bun install
bun run pack:lab01    # empaqueta Pyodide 314.0.8 + 7 wheels, compila web + SW SHA-256 y crea zip LAN
bun run web:dev
```

- **Cero peticiones externas:** Pyodide 314.0.8, `pytest 9.2.0`, `hypothesis 6.173.0` (`wasm32`), `PROTOCOL.md`, `LIMITS.md` y el Lab 01 se sirven desde el mismo origen (`15.68 MB` sin comprimir; `~9.3 MB` en `dist/exocheck-lab01-pack.zip`).
- **LAN HTTP en aula y HTTPS offline:** Por HTTP en Wi-Fi local (`python3 serve-classroom.py 8080`), `verify` usa un SHA-256 FIPS 180-4 en TypeScript puro sin internet. Por HTTPS o `localhost`, un Service Worker con mapa SHA-256 inyectado en build verifica cada archivo cacheado para recargas 100% offline.

## Límites honestos

El modo navegador es una superficie pedagógica tamper-evident, no enforcement a prueba de trampas. El enforcement real vive en CI frente a la rama base protegida (`git diff --exit-code origin/main -- ':(glob)labs/*/oracle/**' ':(glob)labs/*/work/data/**'`). Ver [LIMITS.md](LIMITS.md).

## Licencias, atribución y citación

- **Código fuente y esquemas JSON (`spec/*.schema.json`):** Apache-2.0 (`LICENSE`, `NOTICE`).
- **Laboratorios, skills y documentación (`spec/*.md`):** CC BY 4.0 (`LICENSE-CONTENT`).
- **Trazas de replay construidas y anotaciones:** CC0 1.0 (`LICENSE-CONTENT`).
- **Atribución de datos públicos (obligatoria):** Las cifras presupuestales provienen de registros públicos del Ministerio de Economía y Finanzas del Perú (MEF Consulta Amigable / SIAF). ExoCheck no tiene afiliación con el MEF.
- **Binarios de terceros en navegador:** Pyodide 314.0.8 (MPL-2.0), CPython 3.14.2 (PSF-2.0), Hypothesis 6.173.0 (MPL-2.0); ver `scripts/third-party-licenses.txt`.
- **Citación:** Ver [`CITATION.cff`](CITATION.cff) y [`.zenodo.json`](.zenodo.json).
