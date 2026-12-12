import type { Verdict } from "@exocheck/oracle";
import type { Dict } from "../i18n.ts";
import type { FailureAnatomyData } from "../lib/anatomy.ts";
import type {
  BuildReceipt,
  ProvenancePhase,
  PytestResultState,
} from "../state/useExoRuntime.ts";
import { FactStrip } from "./FactStrip.tsx";
import { VerdictInstrument } from "./VerdictInstrument.tsx";

interface HeroProps {
  t: Dict;
  receipt: BuildReceipt;
  runtimeReady: boolean;
  busy: boolean;
  usingSolution: boolean;
  phase: ProvenancePhase;
  errorMsg: string;
  isSecureCtx: boolean;
  pytestState: PytestResultState;
  verdict: Verdict;
  verdictSha: string;
  anatomy: FailureAnatomyData;
  onRetry: () => void;
  onTryFix: () => void;
  onResetSeeded: () => void;
}

export function Hero({
  t,
  receipt,
  runtimeReady,
  busy,
  usingSolution,
  phase,
  errorMsg,
  isSecureCtx,
  pytestState,
  verdict,
  verdictSha,
  anatomy,
  onRetry,
  onTryFix,
  onResetSeeded,
}: HeroProps) {
  return (
    <section id="top" className="x-section x-section--hero">
      <div className="x-wrap">
        <div className="x-hero__grid">
          <div className="x-hero__copy">
            <p className="x-eyebrow">{t.eyebrow}</p>
            <h1 className="x-h1">{t.h1}</h1>
            <p className="x-lead">{t.lead}</p>
            <div className="x-hero__links">
              <a href="#errors">{t.ctaErrors} ↓</a>
              <a href="#lab">{t.ctaLab} ↓</a>
            </div>
          </div>

          <div className="x-hero__instrument">
            <VerdictInstrument
              t={t}
              receipt={receipt}
              runtimeReady={runtimeReady}
              busy={busy}
              usingSolution={usingSolution}
              phase={phase}
              errorMsg={errorMsg}
              isSecureCtx={isSecureCtx}
              pytestState={pytestState}
              verdict={verdict}
              verdictSha={verdictSha}
              anatomy={anatomy}
              onRetry={onRetry}
              onTryFix={onTryFix}
              onResetSeeded={onResetSeeded}
            />
          </div>
        </div>

        <FactStrip t={t} />
      </div>
    </section>
  );
}
