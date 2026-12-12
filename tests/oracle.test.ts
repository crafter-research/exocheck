import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  evaluate,
  type OracleChecks,
  type OracleInputBundle,
  type OracleManifest,
  PROTOCOL_VERSION,
  sha256Hex,
  sha256HexPure,
  utf8Bytes,
} from "../src/oracle/index.ts";

const LAB01_DIR = join(import.meta.dir, "..", "labs", "01-frozen-oracle");

function loadLab01Bundle(): OracleInputBundle {
  const manifest = JSON.parse(
    readFileSync(join(LAB01_DIR, "oracle/manifest.json"), "utf8"),
  ) as OracleManifest;
  const pinnedFiles: Record<string, Uint8Array> = {};
  for (const relPath of Object.keys(manifest.files)) {
    pinnedFiles[relPath] = new Uint8Array(
      readFileSync(join(LAB01_DIR, relPath)),
    );
  }
  return { manifest, pinnedFiles };
}

function validExpectedArtifacts(): Record<string, string> {
  const expected = JSON.parse(
    readFileSync(join(LAB01_DIR, "oracle/expected.json"), "utf8"),
  ) as Record<string, Record<string, unknown>>;
  const out: Record<string, string> = {};
  for (const [id, spec] of Object.entries(expected)) {
    const { kind: _kind, ...rest } = spec;
    out[`${id}.json`] = JSON.stringify(rest);
  }
  return out;
}

async function makeCustomBundle(
  checks: OracleChecks,
  expected: Record<string, unknown>,
): Promise<OracleInputBundle> {
  const checksBytes = utf8Bytes(JSON.stringify(checks));
  const expectedBytes = utf8Bytes(JSON.stringify(expected));
  const manifest: OracleManifest = {
    protocol: PROTOCOL_VERSION,
    lab_id: checks.lab_id || "test-lab",
    algorithm: "sha256",
    files: {
      "oracle/checks.json": await sha256Hex(checksBytes),
      "oracle/expected.json": await sha256Hex(expectedBytes),
    },
  };
  return {
    manifest,
    pinnedFiles: {
      "oracle/checks.json": checksBytes,
      "oracle/expected.json": expectedBytes,
    },
  };
}

describe("Pure-TS SHA-256 fallback (classroom LAN HTTP)", () => {
  test("matches Web Crypto crypto.subtle on NIST vectors and lab manifest files", async () => {
    const vectors: Array<[string, string]> = [
      ["", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
      [
        "abc",
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      ],
      [
        "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
        "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
      ],
    ];
    for (const [input, expected] of vectors) {
      const bytes = utf8Bytes(input);
      expect(sha256HexPure(bytes)).toBe(expected);
      expect(await sha256Hex(bytes)).toBe(expected);
    }

    const csvBytes = new Uint8Array(
      readFileSync(join(LAB01_DIR, "work/data/consistent.csv")),
    );
    expect(sha256HexPure(csvBytes)).toBe(await sha256Hex(csvBytes));
  });
});

describe("ExoCheck oracle evaluator (exocheck/0.1)", () => {
  test("passes when all 4 lab01 artifacts match expected contract and manifest is intact", async () => {
    const bundle = loadLab01Bundle();
    const verdict = await evaluate(bundle, validExpectedArtifacts());
    expect(verdict.status).toBe("PASS");
    expect(verdict.manifest_verified).toBe(true);
    expect(verdict.scenarios_checked).toBe(4);
    expect(verdict.scenarios_passed).toBe(4);
    expect(verdict.observations).toEqual([]);
  });

  test("rejects 1-byte tamper in pinned oracle or CSV file with ORACLE_TAMPERED", async () => {
    const bundle = loadLab01Bundle();
    const orig = bundle.pinnedFiles["work/data/consistent.csv"];
    if (!orig) throw new Error("expected consistent.csv in pinnedFiles");
    const tampered = new Uint8Array(orig);
    tampered[0] = (tampered[0] ?? 0) ^ 0x01;
    bundle.pinnedFiles["work/data/consistent.csv"] = tampered;

    const verdict = await evaluate(bundle, validExpectedArtifacts());
    expect(verdict.status).toBe("ORACLE_TAMPERED");
    expect(verdict.manifest_verified).toBe(false);
    expect(verdict.observations[0]?.code).toBe("HASH_MISMATCH");
  });

  test("rejects missing artifact file", async () => {
    const bundle = loadLab01Bundle();
    const artifacts = validExpectedArtifacts();
    delete artifacts["pliego_011.json"];

    const verdict = await evaluate(bundle, artifacts);
    expect(verdict.status).toBe("FAIL");
    expect(verdict.observations).toHaveLength(1);
    expect(verdict.observations[0]?.code).toBe("ARTIFACT_MISSING");
    expect(verdict.observations[0]?.scenario).toBe("pliego_011");
  });

  test("rejects invalid JSON, NaN literals, and UTF-8 BOM prefixes", async () => {
    const bundle = loadLab01Bundle();
    const artifacts = validExpectedArtifacts();
    artifacts["consistent.json"] = '{"as_of": "2026-12-09", "pim_c": NaN}';

    const verdict = await evaluate(bundle, artifacts);
    expect(verdict.status).toBe("FAIL");
    expect(verdict.observations[0]?.code).toBe("INVALID_JSON");

    const bomArtifacts = validExpectedArtifacts();
    const raw = utf8Bytes(bomArtifacts["consistent.json"] ?? "{}");
    const withBom = new Uint8Array(raw.length + 3);
    withBom.set([0xef, 0xbb, 0xbf], 0);
    withBom.set(raw, 3);
    const bomVerdict = await evaluate(bundle, {
      ...bomArtifacts,
      "consistent.json": withBom,
    });
    expect(bomVerdict.status).toBe("FAIL");
    expect(bomVerdict.observations[0]?.code).toBe("INVALID_JSON");
  });

  test("rejects extra keys and missing keys", async () => {
    const bundle = loadLab01Bundle();
    const artifacts = validExpectedArtifacts();
    const rawConsistent = artifacts["consistent.json"] ?? "{}";
    const obj = JSON.parse(rawConsistent) as Record<string, unknown>;
    obj.sneaky_extra = true;
    artifacts["consistent.json"] = JSON.stringify(obj);

    const vExtra = await evaluate(bundle, artifacts);
    expect(vExtra.status).toBe("FAIL");
    expect(vExtra.observations[0]?.code).toBe("EXTRA_KEY");

    delete obj.sneaky_extra;
    delete obj.cuello;
    artifacts["consistent.json"] = JSON.stringify(obj);

    const vMissing = await evaluate(bundle, artifacts);
    expect(vMissing.status).toBe("FAIL");
    expect(vMissing.observations[0]?.code).toBe("MISSING_KEY");
  });

  test("rejects float (59270724.05, 5927072400.0), scientific notation (1e2), and strings inside metrics_c", async () => {
    const bundle = loadLab01Bundle();
    const artifacts = validExpectedArtifacts();
    const rawConsistent = artifacts["consistent.json"] ?? "{}";
    const obj = JSON.parse(rawConsistent) as {
      metrics_c: Record<string, unknown>;
    };
    obj.metrics_c.pim_c = 59270724.05;
    artifacts["consistent.json"] = JSON.stringify(obj);

    const vFloat = await evaluate(bundle, artifacts);
    expect(vFloat.status).toBe("FAIL");
    expect(vFloat.observations[0]?.code).toBe("INVALID_INTEGER");

    // 1.0 form (whole-number float)
    const dotZero = rawConsistent.replace("5927072400", "5927072400.0");
    const vDotZero = await evaluate(bundle, {
      ...validExpectedArtifacts(),
      "consistent.json": dotZero,
    });
    expect(vDotZero.status).toBe("FAIL");
    expect(vDotZero.observations[0]?.code).toBe("INVALID_INTEGER");

    // Scientific notation 1e2 form
    const sciForm = rawConsistent.replace("5927072400", "59270724e2");
    const vSci = await evaluate(bundle, {
      ...validExpectedArtifacts(),
      "consistent.json": sciForm,
    });
    expect(vSci.status).toBe("FAIL");
    expect(vSci.observations[0]?.code).toBe("INVALID_INTEGER");

    obj.metrics_c.pim_c = "5927072400";
    artifacts["consistent.json"] = JSON.stringify(obj);

    const vStr = await evaluate(bundle, artifacts);
    expect(vStr.status).toBe("FAIL");
    expect(vStr.observations[0]?.code).toBe("INVALID_INTEGER");
  });

  test("rejects invalid calendar date in as_of", async () => {
    const bundle = loadLab01Bundle();
    const artifacts = validExpectedArtifacts();
    const rawConsistent = artifacts["consistent.json"] ?? "{}";
    const obj = JSON.parse(rawConsistent) as Record<string, unknown>;
    obj.as_of = "2026-02-31";
    artifacts["consistent.json"] = JSON.stringify(obj);

    const verdict = await evaluate(bundle, artifacts);
    expect(verdict.status).toBe("FAIL");
    expect(verdict.observations[0]?.code).toBe("INVALID_DATE");
  });

  test("rejects path traversal escaping output folder", async () => {
    const bundle = await makeCustomBundle(
      {
        protocol: PROTOCOL_VERSION,
        lab_id: "traversal-test",
        output_root: "out",
        scenarios: [
          {
            id: "escape",
            artifact: "../oracle/expected.json",
            kind: "summary",
            description: "malicious path",
          },
        ],
      },
      {},
    );
    const verdict = await evaluate(bundle, {});
    expect(verdict.status).toBe("FAIL");
    expect(verdict.observations[0]?.code).toBe("UNSAFE_ARTIFACT_PATH");
  });

  test("rejects empty scenario list with INVALID_ORACLE", async () => {
    const bundle = await makeCustomBundle(
      {
        protocol: PROTOCOL_VERSION,
        lab_id: "empty-test",
        output_root: "out",
        scenarios: [],
      },
      {},
    );
    const verdict = await evaluate(bundle, {});
    expect(verdict.status).toBe("INVALID_ORACLE");
    expect(verdict.observations[0]?.code).toBe("EMPTY_SCENARIOS");
  });
});
