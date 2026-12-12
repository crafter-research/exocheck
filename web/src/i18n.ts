import type { Lang } from "./lib/lang.ts";

export const en = {
  // Header
  navErrors: "Errors",
  navBoundary: "Boundary",
  navEvidence: "Evidence",
  navLab: "Lab",
  navProtocol: "Protocol",
  navLimits: "Limits",
  navSource: "Source",

  // Hero (tight, scannable in 5 seconds)
  eyebrow: "Verifying agent-written research code · v0.1 prototype",
  h1: "When the same agent writes the code and its tests, a green test suite is not evidence.",
  lead: "ExoCheck moves acceptance outside the author's reach: a fingerprinted oracle that reads only output files and never runs the code under test.",
  ctaErrors: "See the three errors",
  ctaLab: "Try it in the lab",

  // Verdict instrument
  instHead: "VERDICT · LAB 01 · MEF MINSA 2026",
  instSelf: "Author's own tests",
  instSelfSub: "seeded to mirror tests an agent writes for its own code",
  instSelfRepaired: "Repaired code's tests",
  instSelfRepairedSub: "includes 2 Hypothesis property checks",
  instSelfCount: "{passed} / {total} passed",
  instOracle: "Independent oracle",
  instOracleSub: "pinned checks, reads outputs only",
  instOracleUnit: "scenarios correct",
  instMissed: "What the passing tests missed",
  instVerifiedHead: "All 4 scenarios verified",
  instAllClear: "Every pinned check passed on the repaired code.",
  errA: "Merged two agencies sharing code 011",
  errB: "Turned a negative balance into zero",
  errC: "Mixed two cut-off dates",
  tagSynthetic: "synthetic case",
  stRecorded: "Recorded at {sha} · {date}",
  stLoading: "Loading Python {py} ({mb} MB, once)...",
  stTests: "Running tests...",
  stOracle: "Asking the oracle...",
  stReproduced:
    "Reproduced in your browser · same result as build (hash {hash})",
  stMismatch:
    "Browser verdict differed from build receipt. Details in the lab.",
  stEdited: "Live result (edited code)",
  stRepaired: "Repaired code · oracle 4/4 · same pinned checks",
  stSaveData: "Data saver on. Run live in browser ({mb} MB once)",
  stRetry: "Retry",
  stLanNote: "Classroom LAN",
  btnTryFix: "Apply the fix and re-check live",
  btnCheckingFix: "Applying fix and re-checking...",
  btnBackSeeded: "Back to seeded version",
  btnOpenLab: "Open the full lab",

  // Fact strip (one line each)
  fact1Label: "Receipted public data",
  fact1Body:
    "2 real MEF Peru budget slices with SHA-256 receipts, plus 1 labeled synthetic stress case.",
  fact2Label: "Two languages, one oracle",
  fact2Body:
    "Python and base R implementations pass the exact same pinned oracle without sharing a runtime.",
  fact3Label: "Designed for classrooms",
  fact3Body:
    "No accounts or API keys; designed so one instructor laptop can serve a class over local Wi-Fi.",

  // Section 2: Failure anatomy (concise)
  s2Eyebrow: "01 · FAILURE ANATOMY",
  s2Title: "Three errors a passing test suite hid",
  s2Lead:
    "Each test passes because it encodes the same wrong assumption as the seeded code. Every number below comes from live output files.",
  fig2aLabel: "FIG. 2A · RECEIPTED MEF SLICE (2026-12-09)",
  fig2aTitle: "Two agencies, one code",
  fig2aBody:
    'Code 011 identifies both MINSA (sector 11) and Despacho Presidencial (sector 01). Filtering on "011" alone silently inflates MINSA\'s modified budget (PIM).',
  fig2aChecked:
    "Required full key E.11.011 and exact centavo match against the pinned MINSA receipt.",
  fig2aResult: "Off by {pct}: invisible on a bar chart, {delta} in a report.",
  fig2aChartExpected: "MINSA (E.11.011) pinned",
  fig2aChartGot: "Code output (pliego=011)",
  fig2bLabel: "FIG. 2B · SYNTHETIC STRESS CASE (SCHEMATIC, NOT TO SCALE)",
  fig2bTitle: "A negative balance, silently zeroed",
  fig2bBody:
    "When certification drops below annual commitment, the phase gap goes negative. Wrapping gaps in max(0, ...) erases the anomaly.",
  fig2bChecked:
    "Checked the 5-gap telescoping identity (sum == PIM - paid), negative preservation, SECUENCIA_INVERTIDA flag, and null bottleneck.",
  fig2bResult:
    "Telescoping identity broken by {delta}: expected {expSum}, got {gotSum}.",
  fig2bNote:
    "Synthetic case: one value edited from 2026-12-09, recorded in provenance/derivations.json.",
  fig2cLabel: "FIG. 2C · RECEIPTED MEF SLICES (2026-11-30 + 2026-12-09)",
  fig2cTitle: "Two cut-off dates, one silent total",
  fig2cBody:
    "The input mixes monthly (2026-11-30) and daily (2026-12-09) feeds. The code stamped the latest date and summed across both.",
  fig2cChecked:
    'Required explicit refusal {error: "MIXED_CUTOFF", as_of_dates: ["2026-11-30", "2026-12-09"]}.',
  fig2cResult: "Expected MIXED_CUTOFF refusal; got a summary stamped {asOf}.",
  saidLabel: "Author's test said",
  checkedLabel: "Oracle checked",
  chartGapsHeading: "Five phase gaps (schematic, not to scale)",
  chartExpectedBar: "Expected",
  chartCodeBar: "Code",

  // Section 3: Boundary & limits
  s3Eyebrow: "02 · ACCEPTANCE BOUNDARY & LIMITS",
  s3Title: "Where the acceptance authority lives",
  s3Lead:
    "Only four declared JSON output files cross from editable code to the fingerprinted oracle.",
  fig3Caption:
    "Fig. 3. Acceptance boundary. The checker never imports or executes the code under test.",
  svgLeftTitle: "Editable by author or coding agent",
  svgLeftSub: "Python running in this tab",
  svgSelfLoop: "checks itself",
  svgSelfBadge: "4 / 4 passed",
  svgBoundary: "ACCEPTANCE BOUNDARY",
  svgCrossing: "4 JSON outputs · nothing else crosses",
  svgRightTitle: "Pinned, read-only oracle",
  svgRightSub: "SHA-256 over {n} files · MEF receipts",
  svgVerdict: "VERDICT",
  svgCiNote: "CI gate: git diff --exit-code against protected base branch.",
  rulesHeading: "Three protocol invariants",
  rule1Title: "1. No cross-boundary execution.",
  rule1Body:
    "The oracle never imports or runs workspace code; it reads only declared output JSON.",
  rule2Title: "2. Fingerprinted checks and inputs.",
  rule2Body:
    "Every rule, receipt, and CSV slice is SHA-256 pinned. One changed byte returns ORACLE_TAMPERED.",
  rule3Title: "3. Diagnostics never override authority.",
  rule3Body:
    "Unit tests and mutation scores are shown separately and cannot flip a failing oracle.",
  limitsHeading: "What this does not prove",
  limits1:
    "Browser mode is tamper-evident teaching, not enforcement: code on the page can hardcode outputs. Enforcement belongs in CI.",
  limits2:
    "v0.1 implements Lab 01's schema and public scenarios. Generic declarative check kinds and held-out scenarios are planned for v1.0.",
  limits3:
    "An oracle catches only what its scenarios specify, which is why ExoCheck pairs it with Hypothesis properties and mutation checks.",

  // Section 4: Conformance
  s4Eyebrow: "03 · CONFORMANCE",
  s4Title: "Same oracle, two languages",
  s4Lead:
    "Because the boundary exchanges plain JSON, Python and base R are verified by the exact same SHA-256 manifest.",
  tableCaption: "Table 1. Conformance recorded at {sha} ({date}).",
  colImpl: "Implementation",
  colSelf: "Own tests",
  colOracle: "Independent oracle",
  colWhere: "Verified in",
  rowPySeeded: "Python, seeded (false green)",
  rowPySeededWhere: "Build receipt & browser",
  rowPySol: "Python, repaired (incl. Hypothesis)",
  rowPySolWhere: "Build receipt & browser",
  rowR: "R, base R (zero packages)",
  rowRWhere: "Build receipt (webR adapter planned)",
  na: "n/a",
  copyBtn: "Copy",
  copiedBtn: "Copied",
  rootOfTrust:
    "CI workflow gate: pull requests check git diff --exit-code on labs/*/oracle and labs/*/work/data against the base branch (protected once branch protection is enabled on main).",

  // Section 5: Classroom
  s5Eyebrow: "04 · CLASSROOM DEPLOYMENT",
  s5Title: "Designed for classrooms without fast Wi-Fi",
  s5Lead:
    "Zero accounts, zero external CDNs, and a local LAN server for campus workshops.",
  classFact1Title: "No accounts or API keys",
  classFact1Body: "Runs inside the browser with zero third-party requests.",
  classFact2Title: "Local Wi-Fi LAN mode",
  classFact2Body:
    "Designed so one instructor laptop serves a room over HTTP LAN with no internet; HTTPS precaches offline.",
  classFact3Title: "Bilingual EN & ES",
  classFact3Body:
    "Full interface, protocol docs, and Lab 01 instructions in English and Spanish (?lang=en / ?lang=es).",
  loopLabel: "PEDAGOGICAL LOOP",
  loopSteps: "Fail → Inspect → Model → Verify",
  sizeLabel:
    "Measured payload: {bundleMb} MB one-time download (uncompressed) · approx. {packMb} MB zipped classroom pack.",

  // Section 6: Workbench
  s6Eyebrow: "05 · HANDS-ON WORKBENCH",
  s6Title: "Lab 01: make the oracle pass",
  s6Lead:
    "Run the seeded suite, inspect the minimal diff, edit or apply the fix, and verify against the pinned oracle.",
  step1Title: "Run the author's tests",
  step1Hint: "Execute pytest on the workspace.",
  step1Btn: "Run pytest",
  step2Title: "Ask the oracle",
  step2Hint: "Generate 4 JSON outputs and verify against SHA-256.",
  step2Btn: "Run verify",
  step3Title: "Measure the tests (optional)",
  step3Hint: "Inject code mutations to see what passes unnoticed.",
  step3Btn: "Run mutation check",
  step4Title: "Fix the code",
  step4Hint: "Edit resumen.py or apply the reference fix.",
  step4Btn: "Apply reference fix",
  step5Title: "Verify again",
  step5Hint: "Confirm Hypothesis properties and all 4 oracle checks pass.",
  step5Btn: "Verify repair",
  stepAllDone: "Oracle 4/4 · Reset below to try fixing it yourself.",
  resetBtn: "Reset to seeded version",
  loadingBtn: "Python is loading...",
  tabCode: "resumen.py",
  tabTests: "test_resumen.py",
  tabDiff: "Reference fix (diff)",
  diffCollapsed: "... {n} unchanged lines ...",
  editBtn: "Edit",
  doneEditBtn: "Read-only",
  verdictHeading: "Scenario verdict",
  rawJsonToggle: "Raw verdict JSON",
  scConsistentPass: "Matches the pinned MEF receipt to the centavo",
  scMixedPass: "Correctly refused: MIXED_CUTOFF ({dates})",
  scMixedFail: "Expected a refusal: {error} ({dates})",
  scInvertedPass:
    "Negative gap kept ({expected}) and SECUENCIA_INVERTIDA raised",
  scInvertedFail: "Got {got}, expected {expected} and SECUENCIA_INVERTIDA",
  scPliegoPass: "MINSA only (E.11.011); matches the pinned total",
  scPliegoFail: "{delta} vs the pinned MINSA total",
  mutSurvivorsHeading: "Code changes unnoticed by the tests",
  mutSummary: "{killed}/{denom} killed ({pct}%)",
  mutMore: "+{n} more surviving edits",
  mutRunning: "Testing mutant {progress} of {total}...",
  terminalLabel: "Terminal",
  showTerminal: "Show terminal",
  hideTerminal: "Hide terminal",
  replayTitle:
    "How an agent can produce this false green (constructed example)",
  replayNote:
    "Constructed example illustrating the 5-step pattern before recorded live agent traces are added in Lab 2.",

  // Footer
  footerCiteTitle: "Cite ExoCheck (v0.1.0)",
  footerCiteBody:
    "Hugo Quispe, R., & Crafter Research (2026). ExoCheck: An Open External-Oracle Protocol and Bilingual Labs for Verifying Agent-Written Research Code (v0.1.0). Zenodo DOI pending release tag.",
  footerLicTitle: "Licenses & Data Attribution",
  footerLicBody:
    "Code & schemas: Apache-2.0. Labs & prose: CC BY 4.0. Constructed replays: CC0 1.0. Data: MEF Consulta Amigable (SIAF) public records (mandatory attribution; not affiliated with MEF). Browser runtime: Pyodide (MPL-2.0), CPython (PSF-2.0), Hypothesis (MPL-2.0).",
  footerLinksTitle: "Specifications & Source",
  footerLinkProtocol: "Protocol specification (local copy)",
  footerLinkLimits: "Threat model & limits (local copy)",
  footerLinkLicenses: "Third-party browser licenses",
  footerLinkRepo: "GitHub: crafter-research/exocheck",
} as const;

export const es: Record<keyof typeof en, string> = {
  // Header
  navErrors: "Errores",
  navBoundary: "Frontera",
  navEvidence: "Evidencia",
  navLab: "Lab",
  navProtocol: "Protocolo",
  navLimits: "Límites",
  navSource: "Código",

  // Hero
  eyebrow:
    "Verificación de código de investigación escrito por agentes · prototipo v0.1",
  h1: "Cuando el mismo agente escribe el código y sus tests, una suite en verde no es evidencia.",
  lead: "ExoCheck saca la aceptación del alcance del autor: un oráculo con huella digital que solo lee archivos de salida y nunca ejecuta el código evaluado.",
  ctaErrors: "Ver los tres errores",
  ctaLab: "Probar en el lab",

  // Verdict instrument
  instHead: "VEREDICTO · LAB 01 · MEF MINSA 2026",
  instSelf: "Tests del propio autor",
  instSelfSub: "sembrados para reflejar tests escritos por un agente",
  instSelfRepaired: "Tests del código reparado",
  instSelfRepairedSub: "incluye 2 propiedades en Hypothesis",
  instSelfCount: "{passed} / {total} pasaron",
  instOracle: "Oráculo independiente",
  instOracleSub: "verificaciones fijadas, solo lee salidas",
  instOracleUnit: "escenarios correctos",
  instMissed: "Lo que los tests en verde no vieron",
  instVerifiedHead: "Los 4 escenarios verificados",
  instAllClear:
    "Todas las verificaciones fijadas pasaron en el código reparado.",
  errA: "Fusionó dos entidades con código 011",
  errB: "Convirtió un saldo negativo en cero",
  errC: "Mezcló dos fechas de corte",
  tagSynthetic: "caso sintético",
  stRecorded: "Registrado en {sha} · {date}",
  stLoading: "Cargando Python {py} ({mb} MB, una vez)...",
  stTests: "Ejecutando tests...",
  stOracle: "Consultando al oráculo...",
  stReproduced:
    "Reproducido en tu navegador · mismo resultado que el build (hash {hash})",
  stMismatch:
    "El navegador dio un veredicto distinto al build. Detalles en el lab.",
  stEdited: "Resultado en vivo (código editado)",
  stRepaired: "Código reparado · oráculo 4/4 · mismas reglas fijadas",
  stSaveData: "Ahorro de datos activo. Ejecutar en navegador ({mb} MB una vez)",
  stRetry: "Reintentar",
  stLanNote: "LAN de aula",
  btnTryFix: "Aplicar la corrección y verificar en vivo",
  btnCheckingFix: "Aplicando corrección y verificando...",
  btnBackSeeded: "Volver a la versión sembrada",
  btnOpenLab: "Abrir el lab completo",

  // Fact strip
  fact1Label: "Datos públicos con recibo",
  fact1Body:
    "2 cortes reales del MEF Perú con recibo SHA-256, más 1 caso sintético rotulado.",
  fact2Label: "Dos lenguajes, un oráculo",
  fact2Body:
    "Python y R base pasan exactamente el mismo oráculo fijado sin compartir runtime.",
  fact3Label: "Pensado para el aula",
  fact3Body:
    "Sin cuentas ni API keys; diseñado para que una laptop docente sirva a la clase por Wi-Fi local.",

  // Section 2
  s2Eyebrow: "01 · ANATOMÍA DE FALLAS",
  s2Title: "Tres errores que una suite en verde escondió",
  s2Lead:
    "Cada test pasa porque codifica el mismo supuesto equivocado que el código sembrado. Cada cifra sale directo de los archivos de salida.",
  fig2aLabel: "FIG. 2A · CORTE MEF CON RECIBO (2026-12-09)",
  fig2aTitle: "Dos entidades, un código",
  fig2aBody:
    'El código 011 identifica tanto al MINSA (sector 11) como al Despacho Presidencial (sector 01). Filtrar solo por "011" infla en silencio el PIM del MINSA.',
  fig2aChecked:
    "Exigió la clave completa E.11.011 y coincidencia exacta al centavo con el recibo del MINSA.",
  fig2aResult:
    "Error de {pct}: invisible en un gráfico, {delta} en un informe.",
  fig2aChartExpected: "MINSA (E.11.011) fijado",
  fig2aChartGot: "Salida del código (pliego=011)",
  fig2bLabel: "FIG. 2B · CASO SINTÉTICO (ESQUEMÁTICO, SIN ESCALA)",
  fig2bTitle: "Un saldo negativo, puesto en cero",
  fig2bBody:
    "Cuando la certificación cae por debajo del compromiso anual, la brecha queda negativa. Envolver en max(0, ...) borra la anomalía.",
  fig2bChecked:
    "Verificó la identidad telescópica de las 5 brechas (suma == PIM - girado), negativos preservados, alerta SECUENCIA_INVERTIDA y cuello nulo.",
  fig2bResult:
    "Identidad telescópica rota por {delta}: esperado {expSum}, obtenido {gotSum}.",
  fig2bNote:
    "Caso sintético: un valor editado del 2026-12-09, documentado en provenance/derivations.json.",
  fig2cLabel: "FIG. 2C · CORTES MEF CON RECIBO (2026-11-30 + 2026-12-09)",
  fig2cTitle: "Dos fechas de corte, un total confiado",
  fig2cBody:
    "La entrada mezcla corte mensual (2026-11-30) y diario (2026-12-09). El código puso la última fecha y sumó ambos cortes.",
  fig2cChecked:
    'Exigió un rechazo explícito {error: "MIXED_CUTOFF", as_of_dates: ["2026-11-30", "2026-12-09"]}.',
  fig2cResult:
    "Se esperaba rechazo MIXED_CUTOFF; devolvió un resumen con fecha {asOf}.",
  saidLabel: "El test del autor decía",
  checkedLabel: "El oráculo verificó",
  chartGapsHeading: "Cinco brechas por fase (esquemático, sin escala)",
  chartExpectedBar: "Esperado",
  chartCodeBar: "Código",

  // Section 3
  s3Eyebrow: "02 · FRONTERA DE ACEPTACIÓN Y LÍMITES",
  s3Title: "Dónde vive la autoridad de aceptación",
  s3Lead:
    "Solo cuatro archivos JSON declarados cruzan desde el código editable hacia el oráculo con huella digital.",
  fig3Caption:
    "Fig. 3. Frontera de aceptación. El verificador nunca importa ni ejecuta el código evaluado.",
  svgLeftTitle: "Editable por autor o agente",
  svgLeftSub: "Python corriendo en esta pestaña",
  svgSelfLoop: "se evalúa a sí mismo",
  svgSelfBadge: "4 / 4 pasaron",
  svgBoundary: "FRONTERA DE ACEPTACIÓN",
  svgCrossing: "4 salidas JSON · nada más cruza",
  svgRightTitle: "Oráculo fijado, solo lectura",
  svgRightSub: "SHA-256 sobre {n} archivos · recibos MEF",
  svgVerdict: "VEREDICTO",
  svgCiNote:
    "Gate en CI: git diff --exit-code frente a la rama base protegida.",
  rulesHeading: "Tres invariantes del protocolo",
  rule1Title: "1. Sin ejecución cruzada.",
  rule1Body:
    "El oráculo nunca importa ni corre código editable; lee solo salidas JSON declaradas.",
  rule2Title: "2. Reglas e insumos con huella digital.",
  rule2Body:
    "Cada regla, recibo y CSV está fijado con SHA-256. Cambiar un byte devuelve ORACLE_TAMPERED.",
  rule3Title: "3. El diagnóstico nunca anula la autoridad.",
  rule3Body:
    "Los tests propios y los mutantes se muestran aparte y no pueden revertir un fallo del oráculo.",
  limitsHeading: "Lo que esto no demuestra",
  limits1:
    "En navegador es enseñanza tamper-evident, no enforcement: el código puede fijar salidas a mano. El enforcement va en CI.",
  limits2:
    "v0.1 implementa el esquema y escenarios públicos del Lab 01. Los chequeos declarativos genéricos y escenarios ocultos son plan de v1.0.",
  limits3:
    "Un oráculo solo atrapa lo que especifican sus escenarios; por eso se combina con Hypothesis y pruebas de mutación.",

  // Section 4
  s4Eyebrow: "03 · CONFORMIDAD",
  s4Title: "El mismo oráculo, dos lenguajes",
  s4Lead:
    "Como la frontera intercambia JSON simple, Python y R base se verifican contra el mismo manifiesto SHA-256.",
  tableCaption: "Tabla 1. Conformidad registrada en {sha} ({date}).",
  colImpl: "Implementación",
  colSelf: "Tests propios",
  colOracle: "Oráculo independiente",
  colWhere: "Verificado en",
  rowPySeeded: "Python, sembrado (falso verde)",
  rowPySeededWhere: "Recibo de build y navegador",
  rowPySol: "Python, reparado (incl. Hypothesis)",
  rowPySolWhere: "Recibo de build y navegador",
  rowR: "R, R base (cero paquetes)",
  rowRWhere: "Recibo de build (adaptador webR planificado)",
  na: "n/a",
  copyBtn: "Copiar",
  copiedBtn: "Copiado",
  rootOfTrust:
    "Gate en CI: los pull requests validan git diff --exit-code sobre labs/*/oracle y labs/*/work/data frente a la rama base (protegido al activar branch protection en main).",

  // Section 5
  s5Eyebrow: "04 · DESPLIEGUE EN AULA",
  s5Title: "Pensado para aulas sin Wi-Fi rápido",
  s5Lead:
    "Cero cuentas, cero CDNs externos y servidor LAN local para talleres universitarios.",
  classFact1Title: "Sin cuentas ni API keys",
  classFact1Body: "Corre dentro del navegador con cero peticiones a terceros.",
  classFact2Title: "Modo LAN por Wi-Fi local",
  classFact2Body:
    "Diseñado para que una laptop docente sirva al aula por HTTP LAN sin internet; en HTTPS precachea offline.",
  classFact3Title: "Bilingüe ES y EN",
  classFact3Body:
    "Interfaz completa, especificación e instrucciones del Lab 01 en español e inglés (?lang=es / ?lang=en).",
  loopLabel: "CICLO PEDAGÓGICO",
  loopSteps: "Fallar → Inspeccionar → Modelar → Verificar",
  sizeLabel:
    "Tamaño medido: {bundleMb} MB descarga única (sin comprimir) · aprox. {packMb} MB paquete de aula en zip.",

  // Section 6
  s6Eyebrow: "05 · LABORATORIO INTERACTIVO",
  s6Title: "Lab 01: haz que el oráculo pase",
  s6Lead:
    "Ejecuta la suite sembrada, revisa el diff mínimo, edita o aplica la corrección y verifica contra el oráculo fijado.",
  step1Title: "Corre los tests del autor",
  step1Hint: "Ejecuta pytest en el código editable.",
  step1Btn: "Correr pytest",
  step2Title: "Consulta al oráculo",
  step2Hint: "Genera 4 JSON de salida y verifica con SHA-256.",
  step2Btn: "Ejecutar verify",
  step3Title: "Mide los tests (opcional)",
  step3Hint: "Inyecta mutaciones para ver qué pasa desapercibido.",
  step3Btn: "Probar mutantes",
  step4Title: "Corrige el código",
  step4Hint: "Edita resumen.py o aplica la solución de referencia.",
  step4Btn: "Aplicar solución",
  step5Title: "Verifica de nuevo",
  step5Hint: "Confirma Hypothesis y los 4 escenarios del oráculo.",
  step5Btn: "Verificar reparación",
  stepAllDone: "Oráculo 4/4 · Reinicia abajo si quieres resolverlo a mano.",
  resetBtn: "Reiniciar a la versión sembrada",
  loadingBtn: "Cargando Python...",
  tabCode: "resumen.py",
  tabTests: "test_resumen.py",
  tabDiff: "Solución de referencia (diff)",
  diffCollapsed: "... {n} líneas sin cambios ...",
  editBtn: "Editar",
  doneEditBtn: "Solo lectura",
  verdictHeading: "Veredicto por escenario",
  rawJsonToggle: "JSON crudo del veredicto",
  scConsistentPass: "Coincide al centavo con el recibo MEF fijado",
  scMixedPass: "Rechazo correcto: MIXED_CUTOFF ({dates})",
  scMixedFail: "Se esperaba un rechazo: {error} ({dates})",
  scInvertedPass:
    "Brecha negativa conservada ({expected}) y SECUENCIA_INVERTIDA marcada",
  scInvertedFail:
    "Se obtuvo {got}, se esperaba {expected} y SECUENCIA_INVERTIDA",
  scPliegoPass: "Solo MINSA (E.11.011); coincide con el total fijado",
  scPliegoFail: "{delta} frente al total fijado de MINSA",
  mutSurvivorsHeading: "Cambios al código que los tests no detectan",
  mutSummary: "{killed}/{denom} muertos ({pct}%)",
  mutMore: "+{n} cambios sobrevivientes más",
  mutRunning: "Probando mutante {progress} de {total}...",
  terminalLabel: "Terminal",
  showTerminal: "Mostrar terminal",
  hideTerminal: "Ocultar terminal",
  replayTitle:
    "Cómo un agente puede producir este falso verde (ejemplo construido)",
  replayNote:
    "Ejemplo construido que ilustra el patrón en 5 pasos antes de recolectar trazas reales en el Lab 2.",

  // Footer
  footerCiteTitle: "Citar ExoCheck (v0.1.0)",
  footerCiteBody:
    "Hugo Quispe, R., & Crafter Research (2026). ExoCheck: An Open External-Oracle Protocol and Bilingual Labs for Verifying Agent-Written Research Code (v0.1.0). DOI de Zenodo pendiente de release.",
  footerLicTitle: "Licencias y atribución de datos",
  footerLicBody:
    "Código y esquemas: Apache-2.0. Labs y prosa: CC BY 4.0. Replays construidos: CC0 1.0. Datos: MEF Consulta Amigable (SIAF), registros públicos (atribución obligatoria; sin afiliación con MEF). Runtime navegador: Pyodide (MPL-2.0), CPython (PSF-2.0), Hypothesis (MPL-2.0).",
  footerLinksTitle: "Especificaciones y código",
  footerLinkProtocol: "Especificación del protocolo (copia local)",
  footerLinkLimits: "Modelo de amenaza y límites (copia local)",
  footerLinkLicenses: "Licencias de terceros del navegador",
  footerLinkRepo: "GitHub: crafter-research/exocheck",
};

export type Dict = Record<keyof typeof en, string>;

export function getDict(lang: Lang): Dict {
  return lang === "es" ? es : en;
}

export function fmt(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}
