import { describe, expect, test } from "bun:test";
import { en, es } from "../web/src/i18n.ts";

describe("i18n dictionary parity", () => {
  test("EN and ES have identical keys and no empty values", () => {
    const enKeys = Object.keys(en).sort();
    const esKeys = Object.keys(es).sort();
    expect(esKeys).toEqual(enKeys);

    for (const k of enKeys as Array<keyof typeof en>) {
      expect(en[k].trim().length).toBeGreaterThan(0);
      expect(es[k].trim().length).toBeGreaterThan(0);
    }
  });

  test("visible hero copy avoids implementation jargon", () => {
    const heroKeys: Array<keyof typeof en> = [
      "eyebrow",
      "h1",
      "lead",
      "instHead",
      "instSelf",
      "instSelfSub",
      "instOracle",
      "instOracleSub",
      "instMissed",
    ];
    for (const k of heroKeys) {
      for (const bad of ["worker", "/work", "AST", "CDN"]) {
        expect(en[k].toLowerCase()).not.toContain(bad.toLowerCase());
        expect(es[k].toLowerCase()).not.toContain(bad.toLowerCase());
      }
    }
  });
});
