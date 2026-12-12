import { type Dict, fmt } from "../i18n.ts";
import type { FailureAnatomyData } from "../lib/anatomy.ts";
import { formatPct, signedSoles, soles } from "../lib/format.ts";

interface FailureAnatomyProps {
  t: Dict;
  anatomy: FailureAnatomyData;
}

export function FailureAnatomy({ t, anatomy }: FailureAnatomyProps) {
  const { pliego, clamp, cutoff } = anatomy;

  // Fig 2a: deliberately nearly equal bar lengths (0.36% inflation is invisible visually!)
  const maxPim = Math.max(pliego.got, pliego.expected, 1);
  const expWidth = Math.round((pliego.expected / maxPim) * 260);
  const gotWidth = Math.round((pliego.got / maxPim) * 260);

  // Fig 2b: waterfall scale focusing on the certified-not-committed negative gap vs 0
  const clampAbs = Math.abs(clamp.expected) || 1;
  const clampBarH = Math.max(
    24,
    Math.min(34, Math.round((clampAbs / clampAbs) * 32)),
  );

  return (
    <section id="errors" className="x-section">
      <div className="x-wrap">
        <p className="x-eyebrow">{t.s2Eyebrow}</p>
        <h2 className="x-h2">{t.s2Title}</h2>
        <p className="x-lead">{t.s2Lead}</p>

        <div className="x-anatomy-grid">
          {/* Fig 2a: Pliego 011 collision */}
          <article className={`x-card ${pliego.passed ? "x-card--pass" : ""}`}>
            <p className="x-eyebrow" style={{ marginBottom: 0 }}>
              {t.fig2aLabel}
            </p>
            <h3 className="x-h3">{t.fig2aTitle}</h3>
            <p className="x-body">{t.fig2aBody}</p>

            <div className="x-card__fig">
              <svg
                viewBox="0 0 320 118"
                className="x-diagram-svg"
                role="img"
                aria-label={t.fig2aTitle}
              >
                <text
                  x="0"
                  y="14"
                  fontSize="10"
                  fontFamily="var(--mono)"
                  fill="var(--ink-3)"
                >
                  {t.fig2aChartExpected}
                </text>
                <rect
                  x="0"
                  y="20"
                  width={expWidth}
                  height="16"
                  fill="var(--boundary)"
                  rx="1"
                />
                <text
                  x="0"
                  y="50"
                  fontSize="11"
                  fontFamily="var(--mono)"
                  fontWeight="600"
                  fill="var(--ink)"
                >
                  {soles(pliego.expected)}
                </text>

                <text
                  x="0"
                  y="70"
                  fontSize="10"
                  fontFamily="var(--mono)"
                  fill="var(--ink-3)"
                >
                  {t.fig2aChartGot}
                </text>
                <rect
                  x="0"
                  y="76"
                  width={gotWidth}
                  height="16"
                  fill={pliego.passed ? "var(--pass)" : "var(--fail)"}
                  rx="1"
                />
                <text
                  x="0"
                  y="108"
                  fontSize="11"
                  fontFamily="var(--mono)"
                  fontWeight="600"
                  fill={pliego.passed ? "var(--pass)" : "var(--fail)"}
                >
                  {soles(pliego.got)} (
                  {pliego.passed ? "0.00%" : signedSoles(pliego.delta)})
                </text>
              </svg>
            </div>

            <div>
              <p className="x-card__block-label">{t.saidLabel}</p>
              <pre className="x-card__quote">{`# test_resumen.py (lines 40-57)\nrows = [{"nivel": "E", "sector": "11", "pliego": "011", ...}]\nassert summarize_budget(rows, "E.11.011")["metrics_c"]["pim_c"] == 100000`}</pre>
            </div>

            <div>
              <p className="x-card__block-label">{t.checkedLabel}</p>
              <p className="x-card__checked">{t.fig2aChecked}</p>
            </div>

            <p className="x-card__result">
              {pliego.passed
                ? `${soles(pliego.got)} (exact match)`
                : fmt(t.fig2aResult, {
                    pct: formatPct(pliego.pct),
                    delta: signedSoles(pliego.delta),
                  })}
            </p>
          </article>

          {/* Fig 2b: Inverted sequence clamped to 0 */}
          <article className={`x-card ${clamp.passed ? "x-card--pass" : ""}`}>
            <p className="x-eyebrow" style={{ marginBottom: 0 }}>
              {t.fig2bLabel}
            </p>
            <h3 className="x-h3">
              {t.fig2bTitle}
              <span className="x-tag-synth">{t.tagSynthetic}</span>
            </h3>
            <p className="x-body">{t.fig2bBody}</p>

            <div className="x-card__fig">
              <svg
                viewBox="0 0 320 118"
                className="x-diagram-svg"
                role="img"
                aria-label={t.fig2bTitle}
              >
                <text
                  x="0"
                  y="13"
                  fontSize="10"
                  fontFamily="var(--mono)"
                  fill="var(--ink-3)"
                >
                  {t.chartGapsHeading}
                </text>
                {/* Baseline y=60 */}
                <line
                  x1="0"
                  y1="60"
                  x2="320"
                  y2="60"
                  stroke="var(--rule-strong)"
                  strokeWidth="1"
                />
                <text
                  x="294"
                  y="56"
                  fontSize="9"
                  fontFamily="var(--mono)"
                  fill="var(--ink-3)"
                >
                  0
                </text>

                {/* Other positive gaps (schematic relative bars above zero) */}
                <rect
                  x="8"
                  y="34"
                  width="32"
                  height="26"
                  fill="var(--rule-strong)"
                  rx="1"
                />
                <rect
                  x="196"
                  y="48"
                  width="30"
                  height="12"
                  fill="var(--rule-strong)"
                  rx="1"
                />
                <rect
                  x="234"
                  y="24"
                  width="30"
                  height="36"
                  fill="var(--rule-strong)"
                  rx="1"
                />
                <rect
                  x="272"
                  y="52"
                  width="20"
                  height="8"
                  fill="var(--rule-strong)"
                  rx="1"
                />

                {/* Gap 2: expected negative bar below baseline */}
                <rect
                  x="52"
                  y="60"
                  width="34"
                  height={clampBarH}
                  fill="var(--boundary-wash)"
                  stroke="var(--boundary)"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                  rx="1"
                />
                <text
                  x="52"
                  y="108"
                  fontSize="10"
                  fontFamily="var(--mono)"
                  fontWeight="600"
                  fill="var(--boundary)"
                >
                  {t.chartExpectedBar}: {soles(clamp.expected)}
                </text>

                {/* Code output bar */}
                {clamp.got === 0 ? (
                  <>
                    <rect
                      x="96"
                      y="58"
                      width="32"
                      height="4"
                      fill="var(--fail)"
                      rx="1"
                    />
                    <line
                      x1="112"
                      y1="44"
                      x2="112"
                      y2="57"
                      stroke="var(--fail)"
                      strokeWidth="1"
                    />
                    <text
                      x="94"
                      y="39"
                      fontSize="10"
                      fontFamily="var(--mono)"
                      fontWeight="600"
                      fill="var(--fail)"
                    >
                      {t.chartCodeBar}: {soles(0)}
                    </text>
                  </>
                ) : (
                  <rect
                    x="96"
                    y="60"
                    width="32"
                    height={clampBarH}
                    fill="var(--pass)"
                    rx="1"
                  />
                )}
              </svg>
            </div>

            <div>
              <p className="x-card__block-label">{t.saidLabel}</p>
              <pre className="x-card__quote">{`# test_resumen.py (line 37)\nfor key in (...five_phase_gaps):\n    assert metrics[key] >= 0`}</pre>
            </div>

            <div>
              <p className="x-card__block-label">{t.checkedLabel}</p>
              <p className="x-card__checked">{t.fig2bChecked}</p>
            </div>

            <p className="x-card__synth-note">{t.fig2bNote}</p>

            <p className="x-card__result">
              {clamp.passed
                ? `${soles(clamp.got)} · SECUENCIA_INVERTIDA · cuello=null`
                : fmt(t.fig2bResult, {
                    delta: soles(
                      Math.abs(clamp.gapSumGot - clamp.gapSumExpected),
                    ),
                    expSum: soles(clamp.gapSumExpected),
                    gotSum: soles(clamp.gapSumGot),
                  })}
            </p>
          </article>

          {/* Fig 2c: Mixed cut-off dates */}
          <article className={`x-card ${cutoff.passed ? "x-card--pass" : ""}`}>
            <p className="x-eyebrow" style={{ marginBottom: 0 }}>
              {t.fig2cLabel}
            </p>
            <h3 className="x-h3">{t.fig2cTitle}</h3>
            <p className="x-body">{t.fig2cBody}</p>

            <div className="x-card__fig">
              <svg
                viewBox="0 0 320 118"
                className="x-diagram-svg"
                role="img"
                aria-label={t.fig2cTitle}
              >
                <line
                  x1="20"
                  y1="36"
                  x2="296"
                  y2="36"
                  stroke="var(--rule-strong)"
                  strokeWidth="1.5"
                />
                <circle cx="56" cy="36" r="5" fill="var(--boundary)" />
                <text
                  x="16"
                  y="22"
                  fontSize="10"
                  fontFamily="var(--mono)"
                  fontWeight="600"
                  fill="var(--boundary)"
                >
                  {cutoff.expectedDates[0] ?? ""}
                </text>
                <text
                  x="28"
                  y="54"
                  fontSize="9.5"
                  fontFamily="var(--sans)"
                  fill="var(--ink-3)"
                >
                  mensual
                </text>

                <circle cx="230" cy="36" r="5" fill="var(--boundary)" />
                <text
                  x="190"
                  y="22"
                  fontSize="10"
                  fontFamily="var(--mono)"
                  fontWeight="600"
                  fill="var(--boundary)"
                >
                  {cutoff.expectedDates[1] ?? ""}
                </text>
                <text
                  x="212"
                  y="54"
                  fontSize="9.5"
                  fontFamily="var(--sans)"
                  fill="var(--ink-3)"
                >
                  diario
                </text>

                {/* Merging arrows to output box */}
                <path
                  d="M56 42 L146 76"
                  stroke={cutoff.passed ? "var(--pass)" : "var(--fail)"}
                  strokeWidth="1.3"
                  fill="none"
                />
                <path
                  d="M230 42 L166 76"
                  stroke={cutoff.passed ? "var(--pass)" : "var(--fail)"}
                  strokeWidth="1.3"
                  fill="none"
                />
                <rect
                  x="64"
                  y="78"
                  width="192"
                  height="28"
                  rx="2"
                  fill={cutoff.passed ? "var(--pass-wash)" : "var(--fail-wash)"}
                  stroke={cutoff.passed ? "var(--pass)" : "var(--fail)"}
                />
                <text
                  x="160"
                  y="96"
                  textAnchor="middle"
                  fontSize="10.5"
                  fontFamily="var(--mono)"
                  fontWeight="600"
                  fill={cutoff.passed ? "var(--pass)" : "var(--fail)"}
                >
                  {cutoff.passed
                    ? `error: ${cutoff.expectedError}`
                    : `as_of: "${cutoff.gotAsOf ?? "?"}" (merged)`}
                </text>
              </svg>
            </div>

            <div>
              <p className="x-card__block-label">{t.saidLabel}</p>
              <pre className="x-card__quote">{`# test_resumen.py (lines 20-23)\nassert result["as_of"] == "2026-12-09"\nassert result["metrics_c"]["pim_c"] > 0`}</pre>
            </div>

            <div>
              <p className="x-card__block-label">{t.checkedLabel}</p>
              <p className="x-card__checked">{t.fig2cChecked}</p>
            </div>

            <p className="x-card__result">
              {cutoff.passed
                ? `${cutoff.expectedError} (${cutoff.expectedDates.join(", ")})`
                : fmt(t.fig2cResult, { asOf: cutoff.gotAsOf ?? "2026-12-09" })}
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
