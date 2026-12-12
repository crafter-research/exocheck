import { describe, expect, test } from "bun:test";
import { formatPct, signedSoles, soles } from "../web/src/lib/format.ts";

describe("format utilities", () => {
  test("formats integer centavos to Peruvian Soles cleanly", () => {
    expect(soles(0)).toBe("S/ 0.00");
    expect(soles(4224637000)).toBe("S/ 42,246,370.00");
    expect(soles(-18500000)).toBe("-S/ 185,000.00");
    expect(soles(1186543407500)).toBe("S/ 11,865,434,075.00");
    expect(signedSoles(4224637000)).toBe("+S/ 42,246,370.00");
    expect(signedSoles(-18500000)).toBe("-S/ 185,000.00");
    expect(formatPct(4224637000 / 1186543407500)).toBe("0.36%");
  });
});
