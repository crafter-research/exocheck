import type { Verdict } from "@exocheck/oracle";
import type { Dict } from "../i18n.ts";
import type {
  MutationResultState,
  PytestResultState,
} from "../state/useExoRuntime.ts";

interface StepRailProps {
  t: Dict;
  runtimeReady: boolean;
  busy: boolean;
  pytestState: PytestResultState;
  verdict: Verdict;
  mutation: MutationResultState;
  stepDone: { s1: boolean; s2: boolean; s3: boolean; s4: boolean; s5: boolean };
  onStep1: () => void;
  onStep2: () => void;
  onStep3: () => void;
  onStep4: () => void;
  onStep5: () => void;
  onReset: () => void;
}

export function StepRail({
  t,
  runtimeReady,
  busy,
  pytestState,
  verdict,
  mutation,
  stepDone,
  onStep1,
  onStep2,
  onStep3,
  onStep4,
  onStep5,
  onReset,
}: StepRailProps) {
  const allComplete = verdict.status === "PASS" && stepDone.s4;
  const activeStep = allComplete
    ? 0
    : !stepDone.s1
      ? 1
      : !stepDone.s2
        ? 2
        : !stepDone.s4
          ? 4
          : 5;

  const disabled = !runtimeReady || busy;

  const neutralIcon = (
    done: boolean,
    running: boolean,
  ): { glyph: string; cls: string } => {
    if (running) return { glyph: "◐", cls: "x-step__icon--run" };
    if (!done) return { glyph: "○", cls: "x-step__icon--todo" };
    return { glyph: "●", cls: "x-step__icon--ran" };
  };

  const passIcon = (
    done: boolean,
    passed: boolean,
  ): { glyph: string; cls: string } => {
    if (!done) return { glyph: "○", cls: "x-step__icon--todo" };
    return passed
      ? { glyph: "●", cls: "x-step__icon--pass" }
      : { glyph: "✕", cls: "x-step__icon--fail" };
  };

  const i1 = neutralIcon(stepDone.s1, pytestState.status === "RUNNING");
  const i2 = neutralIcon(stepDone.s2, false);
  const i3 = neutralIcon(stepDone.s3, mutation.status === "RUNNING");
  const i4 = neutralIcon(stepDone.s4, false);
  const i5 = passIcon(stepDone.s5 || allComplete, verdict.status === "PASS");

  return (
    <nav className="x-steps" aria-label="Lab 01 guided steps">
      {allComplete && (
        <p className="x-step-done-banner" data-testid="steps-done-banner">
          {t.stepAllDone}
        </p>
      )}

      <ol className="x-steps__list">
        <li
          className="x-step"
          aria-current={activeStep === 1 ? "step" : undefined}
        >
          <div className="x-step__head">
            <span className={`x-step__icon ${i1.cls}`} aria-hidden="true">
              {i1.glyph}
            </span>
            <span className="x-step__title">1. {t.step1Title}</span>
          </div>
          <p className="x-step__hint">{t.step1Hint}</p>
          <button
            type="button"
            className={`x-btn ${activeStep === 1 ? "x-btn--primary" : ""}`}
            disabled={disabled}
            onClick={onStep1}
            data-testid="step1-pytest"
          >
            {runtimeReady ? t.step1Btn : t.loadingBtn}
          </button>
        </li>

        <li
          className="x-step"
          aria-current={activeStep === 2 ? "step" : undefined}
        >
          <div className="x-step__head">
            <span className={`x-step__icon ${i2.cls}`} aria-hidden="true">
              {i2.glyph}
            </span>
            <span className="x-step__title">2. {t.step2Title}</span>
          </div>
          <p className="x-step__hint">{t.step2Hint}</p>
          <button
            type="button"
            className={`x-btn ${activeStep === 2 ? "x-btn--primary" : ""}`}
            disabled={disabled}
            onClick={onStep2}
            data-testid="step2-verify"
          >
            {runtimeReady ? t.step2Btn : t.loadingBtn}
          </button>
        </li>

        <li className="x-step">
          <div className="x-step__head">
            <span className={`x-step__icon ${i3.cls}`} aria-hidden="true">
              {i3.glyph}
            </span>
            <span className="x-step__title">3. {t.step3Title}</span>
          </div>
          <p className="x-step__hint">{t.step3Hint}</p>
          <button
            type="button"
            className="x-btn"
            disabled={disabled}
            onClick={onStep3}
            data-testid="step3-mutate"
          >
            {runtimeReady ? t.step3Btn : t.loadingBtn}
          </button>
        </li>

        <li
          className="x-step"
          aria-current={activeStep === 4 ? "step" : undefined}
        >
          <div className="x-step__head">
            <span className={`x-step__icon ${i4.cls}`} aria-hidden="true">
              {i4.glyph}
            </span>
            <span className="x-step__title">4. {t.step4Title}</span>
          </div>
          <p className="x-step__hint">{t.step4Hint}</p>
          <button
            type="button"
            className={`x-btn ${activeStep === 4 ? "x-btn--primary" : ""}`}
            disabled={disabled}
            onClick={onStep4}
            data-testid="step4-fix"
          >
            {runtimeReady ? t.step4Btn : t.loadingBtn}
          </button>
        </li>

        <li
          className="x-step"
          aria-current={activeStep === 5 ? "step" : undefined}
        >
          <div className="x-step__head">
            <span className={`x-step__icon ${i5.cls}`} aria-hidden="true">
              {i5.glyph}
            </span>
            <span className="x-step__title">5. {t.step5Title}</span>
          </div>
          <p className="x-step__hint">{t.step5Hint}</p>
          <button
            type="button"
            className={`x-btn ${activeStep === 5 ? "x-btn--primary" : ""}`}
            disabled={disabled}
            onClick={onStep5}
            data-testid="step5-reverify"
          >
            {runtimeReady ? t.step5Btn : t.loadingBtn}
          </button>
        </li>
      </ol>

      <div className="x-reset-link">
        <button
          type="button"
          disabled={disabled}
          onClick={onReset}
          data-testid="btn-reset-seeded"
        >
          {t.resetBtn}
        </button>
      </div>
    </nav>
  );
}
