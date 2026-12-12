import { type Dict, fmt } from "../i18n.ts";

interface BoundaryDiagramProps {
  t: Dict;
  pinnedFileCount: number;
  verifyingNow: boolean;
}

export function BoundaryDiagram({
  t,
  pinnedFileCount,
  verifyingNow,
}: BoundaryDiagramProps) {
  return (
    <section id="boundary" className="x-section">
      <div className="x-wrap">
        <p className="x-eyebrow">{t.s3Eyebrow}</p>
        <h2 className="x-h2">{t.s3Title}</h2>
        <p className="x-lead">{t.s3Lead}</p>

        <figure className="x-diagram-frame">
          <svg
            viewBox="0 0 1080 380"
            className="x-diagram-svg"
            role="img"
            aria-label={t.fig3Caption}
          >
            <desc>{t.fig3Caption}</desc>
            <defs>
              <marker
                id="arrow-ink"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink-2)" />
              </marker>
              <marker
                id="arrow-blue"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--boundary)" />
              </marker>
            </defs>

            {/* Left Zone: Editable workspace */}
            <rect
              x="24"
              y="26"
              width="380"
              height="294"
              rx="2"
              fill="var(--code-bg)"
              stroke="var(--ink-3)"
              strokeWidth="1.2"
            />
            <text
              x="44"
              y="56"
              fontSize="13"
              fontWeight="600"
              fontFamily="var(--sans)"
              fill="var(--ink)"
            >
              {t.svgLeftTitle}
            </text>
            <text
              x="44"
              y="76"
              fontSize="12"
              fontFamily="var(--mono)"
              fill="var(--ink-3)"
            >
              {t.svgLeftSub}
            </text>

            {/* File boxes inside left zone */}
            <rect
              x="44"
              y="102"
              width="160"
              height="44"
              rx="2"
              fill="var(--paper)"
              stroke="var(--rule-strong)"
            />
            <text
              x="124"
              y="129"
              textAnchor="middle"
              fontSize="13"
              fontFamily="var(--mono)"
              fontWeight="600"
              fill="var(--ink)"
            >
              resumen.py
            </text>

            <rect
              x="220"
              y="102"
              width="164"
              height="44"
              rx="2"
              fill="var(--paper)"
              stroke="var(--rule-strong)"
            />
            <text
              x="302"
              y="129"
              textAnchor="middle"
              fontSize="13"
              fontFamily="var(--mono)"
              fontWeight="600"
              fill="var(--ink)"
            >
              test_resumen.py
            </text>

            {/* Self-check loop */}
            <path
              d="M 124 146 L 124 210 L 302 210 L 302 150"
              fill="none"
              stroke="var(--ink-2)"
              strokeWidth="1.3"
              markerEnd="url(#arrow-ink)"
            />
            <text
              x="213"
              y="198"
              textAnchor="middle"
              fontSize="11.5"
              fontFamily="var(--mono)"
              fill="var(--ink-2)"
            >
              {t.svgSelfLoop}
            </text>

            {/* Self-reported green box */}
            <rect
              x="130"
              y="236"
              width="166"
              height="38"
              rx="2"
              fill="var(--pass-wash)"
              stroke="var(--pass)"
            />
            <rect x="148" y="250" width="10" height="10" fill="var(--pass)" />
            <text
              x="168"
              y="259"
              fontSize="12.5"
              fontFamily="var(--mono)"
              fontWeight="600"
              fill="var(--pass)"
            >
              {t.svgSelfBadge}
            </text>

            {/* Acceptance boundary dashed line */}
            <line
              x1="540"
              y1="14"
              x2="540"
              y2="346"
              stroke="var(--boundary)"
              strokeWidth="2"
              strokeDasharray="6 5"
            />
            <rect x="446" y="20" width="188" height="24" fill="var(--paper)" />
            <text
              x="540"
              y="36"
              textAnchor="middle"
              fontSize="11"
              fontFamily="var(--mono)"
              fontWeight="700"
              letterSpacing="0.06em"
              fill="var(--boundary)"
            >
              {t.svgBoundary}
            </text>

            {/* Single crossing arrow */}
            <line
              x1="404"
              y1="196"
              x2="668"
              y2="196"
              stroke="var(--boundary)"
              strokeWidth="2.2"
              className={verifyingNow ? "x-crossing-active" : ""}
              markerEnd="url(#arrow-blue)"
            />
            <rect x="442" y="142" width="196" height="40" fill="var(--paper)" />
            <text
              x="540"
              y="158"
              textAnchor="middle"
              fontSize="11.5"
              fontFamily="var(--mono)"
              fontWeight="600"
              fill="var(--boundary)"
            >
              {t.svgCrossing.split("·")[0]?.trim() ?? t.svgCrossing}
            </text>
            <text
              x="540"
              y="174"
              textAnchor="middle"
              fontSize="10.5"
              fontFamily="var(--mono)"
              fill="var(--ink-2)"
            >
              {t.svgCrossing.split("·")[1]?.trim() ?? ""}
            </text>

            {/* Right Zone: Pinned read-only oracle */}
            <rect
              x="676"
              y="26"
              width="380"
              height="294"
              rx="2"
              fill="var(--boundary-wash)"
              stroke="var(--boundary)"
              strokeWidth="1.5"
            />

            {/* Lock glyph */}
            <g transform="translate(696, 40)">
              <rect
                x="2"
                y="8"
                width="12"
                height="10"
                rx="1"
                fill="none"
                stroke="var(--boundary)"
                strokeWidth="1.5"
              />
              <path
                d="M 5 8 V 5 A 3 3 0 0 1 11 5 V 8"
                fill="none"
                stroke="var(--boundary)"
                strokeWidth="1.5"
              />
            </g>

            <text
              x="720"
              y="56"
              fontSize="13"
              fontWeight="600"
              fontFamily="var(--sans)"
              fill="var(--ink)"
            >
              {t.svgRightTitle}
            </text>
            <text
              x="696"
              y="76"
              fontSize="11.5"
              fontFamily="var(--mono)"
              fill="var(--boundary)"
            >
              {fmt(t.svgRightSub, { n: pinnedFileCount })}
            </text>

            {/* Oracle artifacts */}
            <rect
              x="696"
              y="102"
              width="164"
              height="38"
              rx="2"
              fill="var(--paper)"
              stroke="var(--boundary)"
            />
            <text
              x="778"
              y="125"
              textAnchor="middle"
              fontSize="12"
              fontFamily="var(--mono)"
              fill="var(--ink)"
            >
              manifest.json
            </text>

            <rect
              x="874"
              y="102"
              width="162"
              height="38"
              rx="2"
              fill="var(--paper)"
              stroke="var(--boundary)"
            />
            <text
              x="955"
              y="125"
              textAnchor="middle"
              fontSize="12"
              fontFamily="var(--mono)"
              fill="var(--ink)"
            >
              checks.json
            </text>

            <rect
              x="696"
              y="152"
              width="164"
              height="38"
              rx="2"
              fill="var(--paper)"
              stroke="var(--boundary)"
            />
            <text
              x="778"
              y="175"
              textAnchor="middle"
              fontSize="12"
              fontFamily="var(--mono)"
              fill="var(--ink)"
            >
              expected.json
            </text>

            <rect
              x="874"
              y="152"
              width="162"
              height="38"
              rx="2"
              fill="var(--paper)"
              stroke="var(--boundary)"
            />
            <text
              x="955"
              y="175"
              textAnchor="middle"
              fontSize="12"
              fontFamily="var(--mono)"
              fill="var(--ink)"
            >
              4 MEF receipts
            </text>

            {/* Arrow down to Verdict */}
            <line
              x1="866"
              y1="196"
              x2="866"
              y2="230"
              stroke="var(--boundary)"
              strokeWidth="1.6"
              markerEnd="url(#arrow-blue)"
            />

            <rect
              x="756"
              y="238"
              width="220"
              height="42"
              rx="2"
              fill="var(--ink)"
            />
            <text
              x="866"
              y="264"
              textAnchor="middle"
              fontSize="13"
              fontFamily="var(--mono)"
              fontWeight="700"
              letterSpacing="0.08em"
              fill="var(--paper)"
            >
              {t.svgVerdict}
            </text>

            {/* Bottom CI note */}
            <text
              x="1056"
              y="354"
              textAnchor="end"
              fontSize="12"
              fontFamily="var(--mono)"
              fill="var(--ink-2)"
            >
              {t.svgCiNote}
            </text>
          </svg>
          <figcaption className="x-diagram-caption">{t.fig3Caption}</figcaption>
        </figure>

        <div className="x-rules-grid">
          <div className="x-rules">
            <h3 className="x-h3">{t.rulesHeading}</h3>
            <div className="x-rule-item">
              <p className="x-rule-item__title">{t.rule1Title}</p>
              <p className="x-body">{t.rule1Body}</p>
            </div>
            <div className="x-rule-item">
              <p className="x-rule-item__title">{t.rule2Title}</p>
              <p className="x-body">{t.rule2Body}</p>
            </div>
            <div className="x-rule-item">
              <p className="x-rule-item__title">{t.rule3Title}</p>
              <p className="x-body">{t.rule3Body}</p>
            </div>
          </div>

          <aside className="x-limits" aria-label={t.limitsHeading}>
            <h3 className="x-limits__title">{t.limitsHeading}</h3>
            <ul className="x-limits__list">
              <li>{t.limits1}</li>
              <li>{t.limits2}</li>
              <li>{t.limits3}</li>
            </ul>
          </aside>
        </div>
      </div>
    </section>
  );
}
