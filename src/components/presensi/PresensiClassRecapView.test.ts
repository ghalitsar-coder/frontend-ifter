import { describe, expect, it } from 'vitest';
import { needsAttention, summarizeClasses } from '@/components/presensi/PresensiClassRecapView';
import type { StudentRecap } from '@/types/recap';

/**
 * Build a recap row with sensible defaults.
 *
 * @param overrides - Fields to replace on the default row.
 * @returns A recap row usable by the recap view helpers.
 */
function recap(overrides: Partial<StudentRecap>): StudentRecap {
  return {
    bulan: 12,
    class_id: 1,
    class_name: '1A',
    created_at: '2026-12-08T00:00:00Z',
    id: 1,
    persentase_hadir: 100,
    source_revision: 'test',
    total_belum_tercatat: 0,
    total_dijadwalkan: 20,
    status_kunci: 'draft',
    student_id: 1,
    student_name: 'Siti Aminah',
    tahun: 2026,
    total_alpa: 0,
    total_hadir: 20,
    total_izin: 0,
    total_sakit: 0,
    verified_by: null,
    ...overrides,
  };
}

describe(summarizeClasses, () => {
  it('returns one entry per class with the student count', () => {
    const summary = summarizeClasses([
      recap({ class_id: 1, class_name: '1A', student_id: 1 }),
      recap({ class_id: 1, class_name: '1A', student_id: 2 }),
      recap({ class_id: 2, class_name: '2B', student_id: 3 }),
    ]);

    expect(summary).toStrictEqual([
      { class_name: '1A', studentCount: 2 },
      { class_name: '2B', studentCount: 1 },
    ]);
  });

  it('returns an empty list when the period has no recap yet', () => {
    expect(summarizeClasses([])).toStrictEqual([]);
  });
});

describe(needsAttention, () => {
  it('flags a student with more than one absence', () => {
    expect(needsAttention(recap({ total_alpa: 2 }))).toBeTruthy();
  });

  it('does not flag a student with a single absence and a healthy rate', () => {
    expect(needsAttention(recap({ persentase_hadir: 95, total_alpa: 1 }))).toBeFalsy();
  });

  it('flags a student whose attendance rate is below ninety percent', () => {
    expect(needsAttention(recap({ persentase_hadir: 89.5, total_alpa: 0 }))).toBeTruthy();
  });

  it('does not flag a student exactly at ninety percent', () => {
    expect(needsAttention(recap({ persentase_hadir: 90 }))).toBeFalsy();
  });
});
