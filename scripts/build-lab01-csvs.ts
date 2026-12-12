#!/usr/bin/env bun
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

interface ReceiptRow {
  code: string;
  label: string;
  pia: string;
  pim: string;
  certificacion: string;
  comp_anual: string;
  comp_mensual: string;
  devengado: string;
  girado: string;
}

interface ReceiptFile {
  as_of: string;
  envelope: {
    provenance: { as_of: string; source_feed: string };
    rows: ReceiptRow[];
  };
}

interface DerivationSpec {
  synthetic_modifications: Array<{
    file: string;
    row_match: { generica_code: string };
    field: string;
    from_value: number;
    to_value: number;
    source_feed_marker: string;
  }>;
}

function toCentavos(s: string): number {
  const clean = s.trim();
  const neg = clean.startsWith("-");
  const body = neg ? clean.slice(1) : clean;
  const [whole, frac = "00"] = body.split(".");
  const val = Number(whole) * 100 + Number(frac.padEnd(2, "0").slice(0, 2));
  return neg ? -val : val;
}

function csvEsc(s: string): string {
  return s.includes(",") || s.includes('"')
    ? `"${s.replaceAll('"', '""')}"`
    : s;
}

const HEADER =
  "as_of,source_feed,nivel,sector,pliego,entity_name,categoria,generica_code,generica_label,pia_c,pim_c,certificacion_c,comp_anual_c,comp_mensual_c,devengado_c,girado_c";

function formatRows(
  receipt: ReceiptFile,
  meta: {
    nivel: string;
    sector: string;
    pliego: string;
    entity_name: string;
    categoria: string;
  },
  override?: {
    generica_code: string;
    certificacion_c: number;
    source_feed: string;
  },
): string[] {
  const asOf = receipt.envelope.provenance.as_of;
  const baseFeed = receipt.envelope.provenance.source_feed;
  return receipt.envelope.rows.map((r) => {
    const isHit = override && r.code === override.generica_code;
    const feed = isHit ? override.source_feed : baseFeed;
    const certC = isHit
      ? override.certificacion_c
      : toCentavos(r.certificacion);
    return [
      asOf,
      feed,
      meta.nivel,
      meta.sector,
      meta.pliego,
      csvEsc(meta.entity_name),
      meta.categoria,
      r.code,
      csvEsc(r.label),
      toCentavos(r.pia),
      toCentavos(r.pim),
      certC,
      toCentavos(r.comp_anual),
      toCentavos(r.comp_mensual),
      toCentavos(r.devengado),
      toCentavos(r.girado),
    ].join(",");
  });
}

function main() {
  const repoRoot = resolve(import.meta.dir, "..");
  const labDir = join(repoRoot, "labs", "01-frozen-oracle");
  const provDir = join(labDir, "oracle", "provenance");
  const outDir = join(labDir, "work", "data");

  const readReceipt = (name: string): ReceiptFile =>
    JSON.parse(readFileSync(join(provDir, name), "utf8")) as ReceiptFile;

  const minsaPp = readReceipt("receipt-minsa-pp0068-diario.json");
  const minsaMen = readReceipt("receipt-minsa-pp0068-mensual.json");
  const minsaGen = readReceipt("receipt-minsa-generica-diario.json");
  const dpGen = readReceipt("receipt-dp-generica-diario.json");
  const derivations = JSON.parse(
    readFileSync(join(provDir, "derivations.json"), "utf8"),
  ) as DerivationSpec;

  const minsaPpMeta = {
    nivel: "E",
    sector: "11",
    pliego: "011",
    entity_name: "M. DE SALUD",
    categoria: "0068",
  };

  const consistentRows = formatRows(minsaPp, minsaPpMeta);
  writeFileSync(
    join(outDir, "consistent.csv"),
    `${[HEADER, ...consistentRows].join("\n")}\n`,
  );

  const mensualRows = formatRows(minsaMen, minsaPpMeta);
  writeFileSync(
    join(outDir, "mixed_cutoff.csv"),
    `${[HEADER, consistentRows[0] ?? "", ...mensualRows.slice(1)].join("\n")}\n`,
  );

  const synth = derivations.synthetic_modifications[0];
  if (!synth) {
    throw new Error("Expected synthetic modification spec in derivations.json");
  }
  const invertedRows = formatRows(minsaPp, minsaPpMeta, {
    generica_code: synth.row_match.generica_code,
    certificacion_c: synth.to_value,
    source_feed: synth.source_feed_marker,
  });
  writeFileSync(
    join(outDir, "inverted_sequence.csv"),
    `${[HEADER, ...invertedRows].join("\n")}\n`,
  );

  const minsaGenRows = formatRows(minsaGen, {
    nivel: "E",
    sector: "11",
    pliego: "011",
    entity_name: "M. DE SALUD",
    categoria: "ALL",
  });
  const dpGenRows = formatRows(dpGen, {
    nivel: "E",
    sector: "01",
    pliego: "011",
    entity_name: "DESPACHO PRESIDENCIAL",
    categoria: "ALL",
  });
  writeFileSync(
    join(outDir, "pliego_011.csv"),
    `${[HEADER, ...minsaGenRows, ...dpGenRows].join("\n")}\n`,
  );

  console.log(
    "Regenerated all 4 Lab 01 CSV slices deterministically from receipts + derivations.json.",
  );
}

main();
