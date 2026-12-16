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

/**
 * Format short Indonesian month and year for the school dashboard period labels.
 * @param timeZone - IANA time zone used by the school.
 * @param instant - Instant to display.
 * @returns Short month and year label (e.g. "Des 2026").
 */
export function schoolMonthYear(timeZone = 'Asia/Jakarta', instant = new Date()) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone,
    month: 'short',
    year: 'numeric',
  }).format(instant);
}
