import { type Dict, fmt } from "../i18n.ts";
import type { BuildReceipt } from "../state/useExoRuntime.ts";

interface ClassroomProps {
  t: Dict;
  receipt: BuildReceipt;
}

export function Classroom({ t, receipt }: ClassroomProps) {
  return (
    <section id="classroom" className="x-section">
      <div className="x-wrap">
        <p className="x-eyebrow">{t.s5Eyebrow}</p>
        <h2 className="x-h2">{t.s5Title}</h2>
        <p className="x-lead">{t.s5Lead}</p>

        <div className="x-class-grid">
          <div>
            <h3 className="x-h3">{t.classFact1Title}</h3>
            <p className="x-body">{t.classFact1Body}</p>
          </div>
          <div>
            <h3 className="x-h3">{t.classFact2Title}</h3>
            <p className="x-body">{t.classFact2Body}</p>
          </div>
          <div>
            <h3 className="x-h3">{t.classFact3Title}</h3>
            <p className="x-body">{t.classFact3Body}</p>
          </div>
        </div>

        <div className="x-class-bar">
          <div>
            <p className="x-eyebrow" style={{ marginBottom: 4 }}>
              {t.loopLabel}
            </p>
            <div className="x-class-bar__cmd">{t.loopSteps}</div>
          </div>
          <div>
            <div className="x-class-bar__cmd">
              python3 serve-classroom.py 8080
            </div>
            <div className="x-class-bar__meta">
              {fmt(t.sizeLabel, {
                bundleMb: receipt.bundle_mb,
                packMb: receipt.pack_mb,
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
