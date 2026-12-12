import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deriveAnatomy } from "../web/src/lib/anatomy.ts";

describe("deriveAnatomy", () => {
  test("computes exact golden failure figures from build receipt", () => {
    const receiptPath = join(
      import.meta.dir,
      "..",
      "web",
      "src",
      "generated",
      "receipt.json",
    );
    const receipt = JSON.parse(readFileSync(receiptPath, "utf8")) as {
      expected: Record<string, unknown>;
      seeded: { artifacts: Record<string, unknown> };
      solution: { artifacts: Record<string, unknown> };
    };

    const seeded = deriveAnatomy(receipt.seeded.artifacts, receipt.expected);
    expect(seeded.pliego.delta).toBe(4224637000);
    expect(seeded.pliego.pct).toBeCloseTo(0.00356, 4);
    expect(seeded.pliego.passed).toBe(false);

    expect(seeded.clamp.got).toBe(0);
    expect(seeded.clamp.expected).toBe(-18500000);
    expect(seeded.clamp.gapSumExpected).toBe(3941434707);
    expect(seeded.clamp.gapSumGot).toBe(3959934707);
    expect(seeded.clamp.passed).toBe(false);

    expect(seeded.cutoff.gotAsOf).toBe("2026-12-09");
    expect(seeded.cutoff.expectedDates).toEqual(["2026-11-30", "2026-12-09"]);
    expect(seeded.cutoff.passed).toBe(false);

    const solved = deriveAnatomy(receipt.solution.artifacts, receipt.expected);
    expect(solved.pliego.passed).toBe(true);
    expect(solved.clamp.passed).toBe(true);
    expect(solved.cutoff.passed).toBe(true);
  });
});
