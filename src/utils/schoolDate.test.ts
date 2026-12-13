import { describe, expect, it } from 'vitest';
import { schoolDate } from './schoolDate';

describe(schoolDate, () => {
  it.each([
    ['2026-12-31T16:59:59Z', '2026-12-31'],
    ['2026-12-31T17:00:00Z', '2027-01-01'],
    ['2027-01-01T06:30:00+07:00', '2027-01-01'],
  ])('uses the WIB calendar day at %s', (instant, expected) => {
    expect(schoolDate(undefined, new Date(instant))).toBe(expected);
  });
});
