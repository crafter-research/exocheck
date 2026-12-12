import { describe, expect, test } from "bun:test";
import {
  canonicalJson,
  canonicalVerdictSha256,
  PROTOCOL_VERSION,
  type Verdict,
} from "../src/oracle/index.ts";

describe("canonicalVerdictSha256", () => {
  test("produces identical digest regardless of object key insertion order", async () => {
    const v1: Verdict = {
      protocol: PROTOCOL_VERSION,
      lab_id: "01-frozen-oracle",
      status: "FAIL",
      manifest_verified: true,
      scenarios_checked: 4,
      scenarios_passed: 1,
      observations: [
        {
          scenario: "pliego_011",
          code: "VALUE_MISMATCH",
          message: "mismatch",
          details: ["a", "b"],
        },
      ],
    };

    const v2 = {
      observations: [
        {
          details: ["a", "b"],
          message: "mismatch",
          code: "VALUE_MISMATCH",
          scenario: "pliego_011",
        },
      ],
      scenarios_passed: 1,
      scenarios_checked: 4,
      manifest_verified: true,
      status: "FAIL",
      lab_id: "01-frozen-oracle",
      protocol: PROTOCOL_VERSION,
    } as Verdict;

    expect(canonicalJson(v1)).toBe(canonicalJson(v2));
    expect(await canonicalVerdictSha256(v1)).toBe(
      await canonicalVerdictSha256(v2),
    );
  });
});
