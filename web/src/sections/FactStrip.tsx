import type { Dict } from "../i18n.ts";

export function FactStrip({ t }: { t: Dict }) {
  return (
    <div className="x-facts">
      <div className="x-fact">
        <p className="x-fact__label">{t.fact1Label}</p>
        <p className="x-fact__body">{t.fact1Body}</p>
      </div>
      <div className="x-fact">
        <p className="x-fact__label">{t.fact2Label}</p>
        <p className="x-fact__body">{t.fact2Body}</p>
      </div>
      <div className="x-fact">
        <p className="x-fact__label">{t.fact3Label}</p>
        <p className="x-fact__body">{t.fact3Body}</p>
      </div>
    </div>
  );
}
