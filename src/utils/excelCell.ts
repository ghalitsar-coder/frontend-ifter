/**
 * Neutralize a cell value that Excel would interpret as a formula.
 *
 * Excel treats a cell whose text begins with = + - @ (including the full-width
 * variants) as a formula. Data coming from a school (student names, notes,
 * etc.) must never run as one, so such text is prefixed with a single quote,
 * which Excel reads as "plain text".
 *
 * @param value - Raw cell value.
 * @returns The original value, or the value prefixed with `'` when it looks like a formula.
 */
export function neutralizeFormula(value: string): string {
  return /^(?:\p{Cc}|[\s\p{Cc}\p{Cf}]*[=+@＝＋＠－-])/u.test(value) ? `'${value}` : value;
}
