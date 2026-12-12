export interface DiffLine {
  kind: "same" | "del" | "add";
  oldLine: number | null;
  newLine: number | null;
  text: string;
}

/**
 * Compute an exact line-level LCS diff between two files.
 */
export function computeLineDiff(before: string, after: string): DiffLine[] {
  const a = before.replace(/\r\n/g, "\n").split("\n");
  const b = after.replace(/\r\n/g, "\n").split("\n");
  const m = a.length;
  const n = b.length;

  const dp: Uint32Array[] = Array.from(
    { length: m + 1 },
    () => new Uint32Array(n + 1),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    const row = dp[i];
    const nextRow = dp[i + 1];
    if (!row || !nextRow) continue;
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        row[j] = (nextRow[j + 1] ?? 0) + 1;
      } else {
        const down = nextRow[j] ?? 0;
        const right = row[j + 1] ?? 0;
        row[j] = down >= right ? down : right;
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({
        kind: "same",
        oldLine: i + 1,
        newLine: j + 1,
        text: a[i] ?? "",
      });
      i += 1;
      j += 1;
    } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
      result.push({
        kind: "del",
        oldLine: i + 1,
        newLine: null,
        text: a[i] ?? "",
      });
      i += 1;
    } else {
      result.push({
        kind: "add",
        oldLine: null,
        newLine: j + 1,
        text: b[j] ?? "",
      });
      j += 1;
    }
  }
  while (i < m) {
    result.push({
      kind: "del",
      oldLine: i + 1,
      newLine: null,
      text: a[i] ?? "",
    });
    i += 1;
  }
  while (j < n) {
    result.push({
      kind: "add",
      oldLine: null,
      newLine: j + 1,
      text: b[j] ?? "",
    });
    j += 1;
  }
  return result;
}
