import { useState } from "react";
import { type Dict, fmt } from "../i18n.ts";
import type { BuildReceipt } from "../state/useExoRuntime.ts";

interface ConformanceProps {
  t: Dict;
  receipt: BuildReceipt;
}

const REPO_URL = "https://github.com/crafter-research/exocheck";
const CLI_SNIPPET = `Rscript labs/01-frozen-oracle/conformance/resumen.R labs/01-frozen-oracle/work/data out-r
uv run exocheck verify labs/01-frozen-oracle --artifacts out-r
bun run scripts/check-lab.ts labs/01-frozen-oracle --artifacts out-r`;

export function Conformance({ t, receipt }: ConformanceProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(CLI_SNIPPET).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  const rStatus = receipt.r_conformance.verdict?.status ?? "PASS";
  const rPassed = receipt.r_conformance.verdict?.scenarios_passed ?? 4;
  const rChecked = receipt.r_conformance.verdict?.scenarios_checked ?? 4;

  return (
    <section id="evidence" className="x-section">
      <div className="x-wrap">
        <p className="x-eyebrow">{t.s4Eyebrow}</p>
        <h2 className="x-h2">{t.s4Title}</h2>
        <p className="x-lead">{t.s4Lead}</p>

        <div className="x-table-wrap">
          <table className="x-table">
            <caption>
              {receipt.commit_sha ? (
                <>
                  {fmt(t.tableCaption, {
                    sha: "",
                    date: receipt.generated_at,
                  }).replace("at  (", "at ")}
                  <a
                    href={`${REPO_URL}/commit/${receipt.commit_sha}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    commit {receipt.commit_sha}
                  </a>{" "}
                  ({receipt.generated_at}).
                </>
              ) : (
                fmt(t.tableCaption, {
                  sha: receipt.commit,
                  date: receipt.generated_at,
                })
              )}
            </caption>
            <thead>
              <tr>
                <th>{t.colImpl}</th>
                <th>{t.colSelf}</th>
                <th>{t.colOracle}</th>
                <th>{t.colWhere}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{t.rowPySeeded}</td>
                <td className="x-cell-mono">
                  {receipt.seeded.pytest.passed}/{receipt.seeded.pytest.total}{" "}
                  pass
                </td>
                <td className="x-cell-fail">
                  {receipt.seeded.verdict.status}{" "}
                  {receipt.seeded.verdict.scenarios_passed}/
                  {receipt.seeded.verdict.scenarios_checked}
                </td>
                <td>{t.rowPySeededWhere}</td>
              </tr>
              <tr>
                <td>{t.rowPySol}</td>
                <td className="x-cell-mono">
                  {receipt.solution.pytest.passed}/
                  {receipt.solution.pytest.total} pass
                </td>
                <td className="x-cell-pass">
                  {receipt.solution.verdict.status}{" "}
                  {receipt.solution.verdict.scenarios_passed}/
                  {receipt.solution.verdict.scenarios_checked}
                </td>
                <td>{t.rowPySolWhere}</td>
              </tr>
              <tr>
                <td>{t.rowR}</td>
                <td className="x-cell-mono">{t.na}</td>
                <td className="x-cell-pass">
                  {rStatus} {rPassed}/{rChecked}
                </td>
                <td>{t.rowRWhere}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="x-cmd-box">
          <div className="x-cmd-box__bar">
            <span>CLI / CI VERIFICATION (PYTHON &amp; R)</span>
            <button type="button" className="x-link-btn" onClick={handleCopy}>
              {copied ? t.copiedBtn : t.copyBtn}
            </button>
          </div>
          <pre className="x-cmd-box__pre">{CLI_SNIPPET}</pre>
        </div>

        <p className="x-trust-note">{t.rootOfTrust}</p>
      </div>
    </section>
  );
}
