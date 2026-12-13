/**
 * Format a calendar date for the school.
 * @param timeZone - IANA time zone used by the school.
 * @param instant - Instant to display.
 * @returns The local calendar date in YYYY-MM-DD format.
 */
export function schoolDate(timeZone = 'Asia/Jakarta', instant = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}
