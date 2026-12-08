/**
 * Normalize a confirmed Indonesian mobile number for WhatsApp.
 * @param phone - Number entered for the guardian.
 * @returns International digits, or null when the number is unavailable or invalid.
 */
export function normalizeSummonsPhone(phone: string | null): string | null {
  const compact = (phone ?? '').replaceAll(/[\s().-]/gu, '');
  if (!/^(?:0|\+?62)8\d{8,11}$/u.test(compact)) {
    return null;
  }
  const normalized = compact.startsWith('0')
    ? `62${compact.slice(1)}`
    : compact.replace(/^\+/u, '');
  return normalized === '6281200000000' ? null : normalized;
}
