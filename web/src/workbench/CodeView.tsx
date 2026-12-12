import { useMemo, useState } from "react";
import { type Dict, fmt } from "../i18n.ts";
import { highlightPythonLine } from "../lib/highlight.ts";
import { computeLineDiff, type DiffLine } from "../lib/linediff.ts";

interface CodeViewProps {
  t: Dict;
  resumenCode: string;
  testCode: string;
  seededCode: string;
  solutionCode: string;
  onEditResumen: (next: string) => void;
  onEditTests: (next: string) => void;
}

type DiffRenderRow =
  | { type: "line"; key: string; line: DiffLine }
  | { type: "collapsed"; key: string; count: number };

function collapseUnchanged(lines: DiffLine[]): DiffRenderRow[] {
  const rows: DiffRenderRow[] = [];
  let i = 0;
  while (i < lines.length) {
    const cur = lines[i];
    if (!cur) break;
    if (cur.kind !== "same") {
      rows.push({
        type: "line",
        key: `${cur.kind}-${cur.oldLine ?? "x"}-${cur.newLine ?? "y"}`,
        line: cur,
      });
      i += 1;
      continue;
    }

    let j = i;
    while (j < lines.length && lines[j]?.kind === "same") {
      j += 1;
    }
    const runLen = j - i;
    if (runLen <= 6) {
      for (let k = i; k < j; k += 1) {
        const l = lines[k];
        if (l) {
          rows.push({
            type: "line",
            key: `same-${l.oldLine}-${l.newLine}`,
            line: l,
          });
        }
      }
    } else {
      const keepStart = i === 0 ? 1 : 2;
      const keepEnd = j === lines.length ? 1 : 2;
      for (let k = i; k < i + keepStart; k += 1) {
        const l = lines[k];
        if (l) {
          rows.push({
            type: "line",
            key: `same-${l.oldLine}-${l.newLine}`,
            line: l,
          });
        }
      }
      rows.push({
        type: "collapsed",
        key: `col-${i}-${j}`,
        count: runLen - keepStart - keepEnd,
      });
      for (let k = j - keepEnd; k < j; k += 1) {
        const l = lines[k];
        if (l) {
          rows.push({
            type: "line",
            key: `same-${l.oldLine}-${l.newLine}`,
            line: l,
          });
        }
      }
    }
    i = j;
  }
  return rows;
}

export function CodeView({
  t,
  resumenCode,
  testCode,
  seededCode,
  solutionCode,
  onEditResumen,
  onEditTests,
}: CodeViewProps) {
  const [tab, setTab] = useState<"code" | "tests" | "diff">("code");
  const [editing, setEditing] = useState(false);

  const diffRows = useMemo(
    () => collapseUnchanged(computeLineDiff(seededCode, solutionCode)),
    [seededCode, solutionCode],
  );

  const activeSource = tab === "code" ? resumenCode : testCode;
  const numberedLines = useMemo(
    () =>
      activeSource
        .split("\n")
        .map((text, n) => ({ lineNo: n + 1, id: `ln-${n + 1}`, text })),
    [activeSource],
  );

  return (
    <div className="x-code-card">
      <div className="x-code-card__bar">
        <div className="x-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "code"}
            className={`x-tab ${tab === "code" ? "x-tab--active" : ""}`}
            onClick={() => setTab("code")}
          >
            {t.tabCode}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "tests"}
            className={`x-tab ${tab === "tests" ? "x-tab--active" : ""}`}
            onClick={() => setTab("tests")}
          >
            {t.tabTests}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "diff"}
            className={`x-tab ${tab === "diff" ? "x-tab--active" : ""}`}
            onClick={() => {
              setTab("diff");
              setEditing(false);
            }}
          >
            {t.tabDiff}
          </button>
        </div>

        {tab !== "diff" && (
          <button
            type="button"
            className="x-link-btn"
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? t.doneEditBtn : t.editBtn}
          </button>
        )}
      </div>

      {tab === "diff" ? (
        <pre className="x-code-pre">
          {diffRows.map((row) => {
            if (row.type === "collapsed") {
              return (
                <div key={row.key} className="x-diff-collapse">
                  {fmt(t.diffCollapsed, { n: row.count })}
                </div>
              );
            }
            const { line } = row;
            return (
              <div
                key={row.key}
                className={`x-diff-line ${
                  line.kind === "del"
                    ? "x-diff-line--del"
                    : line.kind === "add"
                      ? "x-diff-line--add"
                      : ""
                }`}
              >
                <span className="x-code-ln">{line.oldLine ?? ""}</span>
                <span className="x-code-ln">{line.newLine ?? ""}</span>
                <span aria-hidden="true">
                  {line.kind === "del" ? "-" : line.kind === "add" ? "+" : " "}
                </span>
                <span>{highlightPythonLine(line.text, row.key)}</span>
              </div>
            );
          })}
        </pre>
      ) : editing ? (
        <textarea
          className="x-code-textarea"
          spellCheck={false}
          value={activeSource}
          onChange={(e) =>
            tab === "code"
              ? onEditResumen(e.target.value)
              : onEditTests(e.target.value)
          }
          aria-label={
            tab === "code" ? "Edit resumen.py" : "Edit test_resumen.py"
          }
        />
      ) : (
        <pre className="x-code-pre">
          {numberedLines.map((item) => (
            <div key={item.id} className="x-code-line">
              <span className="x-code-ln">{item.lineNo}</span>
              <span>{highlightPythonLine(item.text, item.id)}</span>
            </div>
          ))}
        </pre>
      )}
    </div>
  );
}
