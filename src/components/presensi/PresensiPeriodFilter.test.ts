import { describe, expect, it } from 'vitest';
import {
  periodDateValue,
  periodSelectionForDate,
} from '@/components/presensi/PresensiPeriodFilter';

describe(periodSelectionForDate, () => {
  describe('Semester boundary', () => {
    it('keeps July in the ganjil semester of the same calendar year', () => {
      const selection = periodSelectionForDate(new Date(2026, 6, 1));

      expect(selection).toStrictEqual({
        academicYear: 2026,
        semester: 'ganjil',
        month: 7,
        day: 1,
      });
    });

    it('keeps December in the ganjil semester of the same calendar year', () => {
      const selection = periodSelectionForDate(new Date(2026, 11, 8));

      expect(selection).toStrictEqual({
        academicYear: 2026,
        semester: 'ganjil',
        month: 12,
        day: 8,
      });
    });

    it('moves January into the genap semester of the previous academic year', () => {
      const selection = periodSelectionForDate(new Date(2027, 0, 15));

      expect(selection).toStrictEqual({
        academicYear: 2026,
        semester: 'genap',
        month: 1,
        day: 15,
      });
    });

    it('keeps June in the genap semester of the previous academic year', () => {
      const selection = periodSelectionForDate(new Date(2027, 5, 30));

      expect(selection).toStrictEqual({
        academicYear: 2026,
        semester: 'genap',
        month: 6,
        day: 30,
      });
    });
  });

  describe('Round trip', () => {
    it('builds back the same date it was given', () => {
      const today = new Date(2027, 1, 10);
      const selection = periodSelectionForDate(today);

      expect(
        periodDateValue(selection.academicYear, selection.semester, selection.month, selection.day),
      ).toBe('2027-02-10');
    });
  });
});
