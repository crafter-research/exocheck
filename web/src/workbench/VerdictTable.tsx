import type { Verdict } from "@exocheck/oracle";
import { type Dict, fmt } from "../i18n.ts";
import type { FailureAnatomyData } from "../lib/anatomy.ts";
import { signedSoles, soles } from "../lib/format.ts";
import type { MutationResultState } from "../state/useExoRuntime.ts";

interface VerdictTableProps {
  t: Dict;
  verdict: Verdict;
  anatomy: FailureAnatomyData;
  mutation: MutationResultState;
}

const SCENARIO_IDS = [
  "consistent",
  "mixed_cutoff",
  "inverted_sequence",
  "pliego_011",
] as const;

export function VerdictTable({
  t,
  verdict,
  anatomy,
  mutation,
}: VerdictTableProps) {
  const obsByScenario = new Map(
    verdict.observations.map((o) => [o.scenario, o]),
  );

  const plainReason = (id: (typeof SCENARIO_IDS)[number]): string => {
    const obs = obsByScenario.get(id);
    if (!obs) {
      if (id === "consistent") return t.scConsistentPass;
      if (id === "mixed_cutoff") {
        return fmt(t.scMixedPass, {
          dates: anatomy.cutoff.expectedDates.join(", "),
        });
      }
      if (id === "inverted_sequence") {
        return fmt(t.scInvertedPass, {
          expected: soles(anatomy.clamp.expected),
        });
      }
      return t.scPliegoPass;
    }

    if (id === "pliego_011") {
      return fmt(t.scPliegoFail, { delta: signedSoles(anatomy.pliego.delta) });
    }
    if (id === "inverted_sequence") {
      return fmt(t.scInvertedFail, {
        got: soles(anatomy.clamp.got),
        expected: soles(anatomy.clamp.expected),
      });
    }
    if (id === "mixed_cutoff") {
      return fmt(t.scMixedFail, {
        error: anatomy.cutoff.expectedError,
        dates: anatomy.cutoff.expectedDates.join(", "),
      });
    }
    return obs.message;
  };

  const denom = mutation.killed + mutation.survived;
  const pct = denom > 0 ? Math.round((mutation.killed / denom) * 100) : 0;

  return (
    <div className="x-panel" data-testid="verdict-table">
      <div className="x-panel__head">
        <span>{t.verdictHeading}</span>
        <span>
          {verdict.status} · {verdict.scenarios_passed}/
          {verdict.scenarios_checked}
        </span>
      </div>

      <ul className="x-verdict-rows">
        {SCENARIO_IDS.map((id) => {
          const failed = obsByScenario.has(id);
          return (
            <li key={id} className="x-verdict-row">
              <span
                className={`x-sq ${failed ? "x-sq--fail" : "x-sq--pass"}`}
                style={{ marginTop: 4 }}
                aria-hidden="true"
              />
              <div>
                <div className="x-verdict-row__name">{id}</div>
                <div className="x-verdict-row__msg">{plainReason(id)}</div>
              </div>
            </li>
          );
        })}
      </ul>

      {mutation.status !== "IDLE" && (
        <div className="x-mut-box" data-testid="mutation-results">
          <p className="x-mut-box__head">
            {mutation.status === "RUNNING"
              ? fmt(t.mutRunning, {
                  progress: mutation.progress,
                  total: mutation.total,
                })
              : mutation.status === "ERROR"
                ? mutation.errorMessage
                : `${t.mutSurvivorsHeading} · ${fmt(t.mutSummary, {
                    killed: mutation.killed,
                    denom,
                    pct,
                  })}`}
          </p>
          {mutation.survivors.length > 0 && (
            <ul className="x-mut-box__list">
              {mutation.survivors.slice(0, 6).map((s) => (
                <li key={s.index}>
                  L{s.lineno} [{s.operator}]: {s.description}
                </li>
              ))}
              {mutation.survivors.length > 6 && (
                <li>{fmt(t.mutMore, { n: mutation.survivors.length - 6 })}</li>
              )}
            </ul>
          )}
        </div>
      )}

      <details className="x-details">
        <summary>{t.rawJsonToggle}</summary>
        <pre>{JSON.stringify(verdict, null, 2)}</pre>
      </details>
    </div>
  );
}
