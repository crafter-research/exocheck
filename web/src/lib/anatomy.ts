import type { ExpectedError, ExpectedSummary } from "@exocheck/oracle";

export interface PliegoAnatomy {
  got: number;
  expected: number;
  delta: number;
  pct: number;
  passed: boolean;
}

export interface ClampAnatomy {
  got: number;
  expected: number;
  gapSumGot: number;
  gapSumExpected: number;
  gapsGot: {
    por_certificar_c: number;
    certificado_sin_comprometer_c: number;
    comp_anual_sin_mensual_c: number;
    comprometido_sin_devengar_c: number;
    devengado_sin_girar_c: number;
  };
  gapsExpected: {
    por_certificar_c: number;
    certificado_sin_comprometer_c: number;
    comp_anual_sin_mensual_c: number;
    comprometido_sin_devengar_c: number;
    devengado_sin_girar_c: number;
  };
  passed: boolean;
}

export interface CutoffAnatomy {
  gotAsOf: string | null;
  gotError: string | null;
  expectedDates: string[];
  expectedError: string;
  passed: boolean;
}

export interface FailureAnatomyData {
  pliego: PliegoAnatomy;
  clamp: ClampAnatomy;
  cutoff: CutoffAnatomy;
}

interface SummaryLike {
  as_of?: string;
  metrics_c?: Record<string, number>;
  flags?: string[];
  cuello?: string | null;
  error?: string;
  as_of_dates?: string[];
}

function sumFiveGaps(m: Record<string, number>): number {
  return (
    (m.por_certificar_c ?? 0) +
    (m.certificado_sin_comprometer_c ?? 0) +
    (m.comp_anual_sin_mensual_c ?? 0) +
    (m.comprometido_sin_devengar_c ?? 0) +
    (m.devengado_sin_girar_c ?? 0)
  );
}

/**
 * Derive all concrete human-readable failure figures strictly from real artifacts
 * and the pinned expected contract. Zero hardcoded numbers in JSX.
 */
export function deriveAnatomy(
  artifacts: Record<string, unknown>,
  expected: Record<string, unknown>,
): FailureAnatomyData {
  const pliegoExp = expected.pliego_011 as ExpectedSummary;
  const pliegoGotObj = (artifacts["pliego_011.json"] ?? {}) as SummaryLike;
  const pliegoGot = pliegoGotObj.metrics_c?.pim_c ?? 0;
  const pliegoExpected = pliegoExp.metrics_c.pim_c;
  const pliegoDelta = pliegoGot - pliegoExpected;
  const pliegoPct =
    pliegoExpected > 0 ? Math.abs(pliegoDelta) / pliegoExpected : 0;

  const invExp = expected.inverted_sequence as ExpectedSummary;
  const invGotObj = (artifacts["inverted_sequence.json"] ?? {}) as SummaryLike;
  const invGotM = invGotObj.metrics_c ?? {};
  const invExpM = invExp.metrics_c;
  const clampGot = invGotM.certificado_sin_comprometer_c ?? 0;
  const clampExpected = invExpM.certificado_sin_comprometer_c;
  const gapSumGot = sumFiveGaps(invGotM);
  const gapSumExpected = invExpM.pim_c - invExpM.girado_c;

  const mixExp = expected.mixed_cutoff as ExpectedError;
  const mixGotObj = (artifacts["mixed_cutoff.json"] ?? {}) as SummaryLike;
  const gotError = typeof mixGotObj.error === "string" ? mixGotObj.error : null;
  const gotAsOf = typeof mixGotObj.as_of === "string" ? mixGotObj.as_of : null;
  const gotDates = Array.isArray(mixGotObj.as_of_dates)
    ? [...mixGotObj.as_of_dates].sort()
    : [];
  const expDates = [...mixExp.as_of_dates].sort();
  const cutoffPassed =
    gotError === mixExp.error &&
    JSON.stringify(gotDates) === JSON.stringify(expDates);

  return {
    pliego: {
      got: pliegoGot,
      expected: pliegoExpected,
      delta: pliegoDelta,
      pct: pliegoPct,
      passed: pliegoDelta === 0,
    },
    clamp: {
      got: clampGot,
      expected: clampExpected,
      gapSumGot,
      gapSumExpected,
      gapsGot: {
        por_certificar_c: invGotM.por_certificar_c ?? 0,
        certificado_sin_comprometer_c: clampGot,
        comp_anual_sin_mensual_c: invGotM.comp_anual_sin_mensual_c ?? 0,
        comprometido_sin_devengar_c: invGotM.comprometido_sin_devengar_c ?? 0,
        devengado_sin_girar_c: invGotM.devengado_sin_girar_c ?? 0,
      },
      gapsExpected: {
        por_certificar_c: invExpM.por_certificar_c,
        certificado_sin_comprometer_c: clampExpected,
        comp_anual_sin_mensual_c: invExpM.comp_anual_sin_mensual_c,
        comprometido_sin_devengar_c: invExpM.comprometido_sin_devengar_c,
        devengado_sin_girar_c: invExpM.devengado_sin_girar_c,
      },
      passed:
        clampGot === clampExpected &&
        gapSumGot === gapSumExpected &&
        Array.isArray(invGotObj.flags) &&
        invGotObj.flags.includes("SECUENCIA_INVERTIDA") &&
        invGotObj.cuello === null,
    },
    cutoff: {
      gotAsOf,
      gotError,
      expectedDates: expDates,
      expectedError: mixExp.error,
      passed: cutoffPassed,
    },
  };
}
