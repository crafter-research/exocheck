import type { Verdict } from "@exocheck/oracle";
import { type Dict, fmt } from "../i18n.ts";
import type { FailureAnatomyData } from "../lib/anatomy.ts";
import { signedSoles, soles } from "../lib/format.ts";
import type {
  BuildReceipt,
  ProvenancePhase,
  PytestResultState,
} from "../state/useExoRuntime.ts";

interface VerdictInstrumentProps {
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

export function VerdictInstrument({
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
}: VerdictInstrumentProps) {
  const oraclePassed = verdict.status === "PASS";
  const loadingActive =
    phase === "loading" ||
    phase === "running_tests" ||
    phase === "running_oracle" ||
    busy;

  let footerText = "";
  if (oraclePassed && usingSolution) {
    footerText = t.stRepaired;
  } else if (phase === "recorded") {
    footerText = fmt(t.stRecorded, {
      sha: receipt.commit,
      date: receipt.generated_at,
    });
  } else if (phase === "save_data") {
    footerText = fmt(t.stSaveData, { mb: receipt.bundle_mb });
  } else if (phase === "loading") {
    footerText = fmt(t.stLoading, {
      py: receipt.python_version.split(".").slice(0, 2).join("."),
      mb: receipt.bundle_mb,
    });
  } else if (phase === "running_tests") {
    footerText = t.stTests;
  } else if (phase === "running_oracle") {
    footerText = t.stOracle;
  } else if (phase === "reproduced") {
    footerText = fmt(t.stReproduced, {
      hash: verdictSha.slice(0, 8),
    });
  } else if (phase === "mismatch") {
    footerText = t.stMismatch;
  } else if (phase === "edited") {
    footerText = t.stEdited;
  } else if (phase === "error") {
    footerText = errorMsg || "Runtime failed to load.";
  }

  const footerToneClass =
    phase === "reproduced" || (oraclePassed && usingSolution)
      ? "x-inst__footer--reproduced"
      : phase === "mismatch" || phase === "error"
        ? "x-inst__footer--mismatch"
        : "";

  return (
    <aside
      className="x-inst"
      aria-label="Live verification verdict instrument"
      data-testid="verdict-instrument"
    >
      <div className="x-inst__head">{t.instHead}</div>

      <div className="x-inst__row">
        <div className="x-inst__label">
          <span className="x-inst__title">
            {usingSolution ? t.instSelfRepaired : t.instSelf}
          </span>
          <span className="x-inst__sub">
            {usingSolution ? t.instSelfRepairedSub : t.instSelfSub}
          </span>
        </div>
        <span
          className="x-inst__metric x-inst__metric--secondary"
          data-testid="inst-self-count"
        >
          <span
            className={`x-sq ${pytestState.status === "FAIL" ? "x-sq--fail" : "x-sq--pass"}`}
            aria-hidden="true"
          />
          {fmt(t.instSelfCount, {
            passed: pytestState.passed,
            total: pytestState.total || receipt.seeded.pytest.total,
          })}
        </span>
      </div>

      <div className="x-inst__row">
        <div className="x-inst__label">
          <span className="x-inst__title x-inst__title--primary">
            {t.instOracle}
          </span>
          <span className="x-inst__sub">{t.instOracleSub}</span>
        </div>
        <div
          className={`x-inst__metric-stack ${oraclePassed ? "x-inst__metric--pass" : ""}`}
          data-testid="inst-oracle-count"
        >
          <span
            className={`x-inst__metric x-inst__metric--primary ${oraclePassed ? "x-inst__metric--pass" : ""}`}
          >
            <span
              className={`x-sq ${oraclePassed ? "x-sq--pass" : "x-sq--fail"}`}
              aria-hidden="true"
            />
            {verdict.scenarios_passed} / {verdict.scenarios_checked}
          </span>
          <span className="x-inst__metric-unit">{t.instOracleUnit}</span>
        </div>
      </div>

      <div className="x-inst__missed">
        <p className="x-inst__missed-head">
          {oraclePassed ? t.instVerifiedHead : t.instMissed}
        </p>
        <ul className="x-inst__deltas" data-testid="inst-deltas">
          <li className="x-inst__delta-row">
            <span className="x-inst__delta-desc">{t.errA}</span>
            <span
              className={`x-inst__delta-val ${anatomy.pliego.passed ? "x-inst__delta-val--pass" : ""}`}
            >
              {anatomy.pliego.passed ? "OK" : signedSoles(anatomy.pliego.delta)}
            </span>
          </li>
          <li className="x-inst__delta-row">
            <span className="x-inst__delta-desc">
              {t.errB}
              <span className="x-tag-synth">{t.tagSynthetic}</span>
            </span>
            <span
              className={`x-inst__delta-val ${anatomy.clamp.passed ? "x-inst__delta-val--pass" : ""}`}
            >
              {anatomy.clamp.passed
                ? "OK"
                : `${soles(anatomy.clamp.expected)} → ${soles(anatomy.clamp.got)}`}
            </span>
          </li>
          <li className="x-inst__delta-row">
            <span className="x-inst__delta-desc">{t.errC}</span>
            <span
              className={`x-inst__delta-val ${anatomy.cutoff.passed ? "x-inst__delta-val--pass" : ""}`}
            >
              {anatomy.cutoff.passed
                ? "OK"
                : anatomy.cutoff.expectedDates.join(" + ")}
            </span>
          </li>
        </ul>
      </div>

      <div className="x-inst__cta-bar">
        {!oraclePassed ? (
          <button
            type="button"
            className="x-btn x-btn--primary"
            disabled={!runtimeReady || busy}
            onClick={onTryFix}
            data-testid="hero-try-fix"
          >
            {!runtimeReady
              ? t.loadingBtn
              : busy
                ? t.btnCheckingFix
                : t.btnTryFix}
          </button>
        ) : (
          <div className="x-inst__cta-row">
            <button
              type="button"
              className="x-link-btn"
              disabled={busy}
              onClick={onResetSeeded}
              data-testid="hero-back-seeded"
            >
              {t.btnBackSeeded}
            </button>
            <a href="#lab" className="x-inst__lab-link">
              {t.btnOpenLab} ↓
            </a>
          </div>
        )}
      </div>

      <div
        className={`x-inst__footer ${footerToneClass}`}
        data-testid="inst-provenance"
      >
        {loadingActive && (
          <div className="x-inst__progress" aria-hidden="true">
            <div className="x-inst__progress-bar" />
          </div>
        )}
        <span>
          {footerText}
          {!isSecureCtx ? ` · ${t.stLanNote}` : ""}
        </span>
        {(phase === "error" || phase === "save_data") && (
          <button type="button" className="x-link-btn" onClick={onRetry}>
            {phase === "error" ? t.stRetry : "Run"}
          </button>
        )}
      </div>
    </aside>
  );
}
