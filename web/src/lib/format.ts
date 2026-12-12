/**
 * Format exact integer centavos as Peruvian Soles:
 *   4224637000 -> "S/ 42,246,370.00"
 *   -18500000  -> "-S/ 185,000.00"
 */
export function soles(centavos: number): string {
  const neg = centavos < 0;
  const abs = Math.abs(Math.trunc(centavos));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}S/ ${grouped}.${frac}`;
}

export function signedSoles(centavos: number): string {
  if (centavos > 0) return `+${soles(centavos)}`;
  return soles(centavos);
}

export function formatPct(ratio: number, digits = 2): string {
  return `${(ratio * 100).toFixed(digits)}%`;
}
