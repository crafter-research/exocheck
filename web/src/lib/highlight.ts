import type { ReactNode } from "react";
import { createElement } from "react";

const KEYWORDS = new Set([
  "from",
  "import",
  "def",
  "return",
  "if",
  "elif",
  "else",
  "for",
  "in",
  "with",
  "as",
  "not",
  "and",
  "or",
  "is",
  "assert",
  "None",
  "True",
  "False",
  "lambda",
  "pass",
  "raise",
]);

const BUILTINS = new Set([
  "sum",
  "int",
  "str",
  "list",
  "dict",
  "max",
  "min",
  "len",
  "sorted",
  "any",
  "all",
  "Path",
]);

const TOKEN_RE =
  /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|f?"(?:\\.|[^"\\])*"|f?'(?:\\.|[^'\\])*')|(@[A-Za-z_][A-Za-z0-9_.]*)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

/**
 * Lightweight Python tokenizer returning React elements (zero innerHTML, zero deps).
 */
export function highlightPythonLine(
  line: string,
  lineKey: string,
): ReactNode[] {
  const out: ReactNode[] = [];
  let lastIdx = 0;
  let tok = 0;
  TOKEN_RE.lastIndex = 0;

  let match = TOKEN_RE.exec(line);
  while (match !== null) {
    if (match.index > lastIdx) {
      out.push(line.slice(lastIdx, match.index));
    }
    const [full, comment, strLit, decorator, numLit, ident] = match;
    let cls = "";
    if (comment) cls = "tok-comment";
    else if (strLit) cls = "tok-str";
    else if (decorator) cls = "tok-dec";
    else if (numLit) cls = "tok-num";
    else if (ident && KEYWORDS.has(ident)) cls = "tok-kw";
    else if (ident && BUILTINS.has(ident)) cls = "tok-fn";

    if (cls) {
      out.push(
        createElement(
          "span",
          { key: `${lineKey}-${tok}`, className: cls },
          full,
        ),
      );
    } else {
      out.push(full);
    }
    tok += 1;
    lastIdx = match.index + full.length;
    match = TOKEN_RE.exec(line);
  }

  if (lastIdx < line.length) {
    out.push(line.slice(lastIdx));
  }
  return out.length > 0 ? out : [" "];
}
