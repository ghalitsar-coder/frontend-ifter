import { describe, expect, it } from 'vitest';
import {
  bestClassSummary,
  buildHistoriCsv,
  buildSeededDailyAttendances,
  filterHistoriStudents,
  rankByAlpa,
  sumHistoriTotals,
} from '@/components/presensi/presensiHistori';
import type { StudentRecap } from '@/types/recap';

function row(
  values: Partial<StudentRecap> & Pick<StudentRecap, 'id' | 'student_name'>,
): StudentRecap {
  return {
    bulan: 11,
    class_id: 1,
    class_name: 'VIII A',
    created_at: '2026-11-01T00:00:00Z',
    persentase_hadir: 0,
    status_kunci: 'draft',
    student_id: values.id,
    tahun: 2026,
    total_alpa: 0,
    total_hadir: 0,
    total_izin: 0,
    total_sakit: 0,
    verified_by: null,
    ...values,
  };
}

describe(sumHistoriTotals, () => {
  it('sums statuses and computes presence rate', () => {
    expect(
      sumHistoriTotals([
        row({ id: 1, student_name: 'Ada', total_alpa: 1, total_hadir: 8, total_izin: 1 }),
        row({ id: 2, student_name: 'Ben', total_hadir: 10 }),
      ]),
    ).toStrictEqual({
      alpa: 1,
      hadir: 18,
      izin: 1,
      rate: 90,
      recorded: 20,
      sakit: 0,
    });
  });
});

describe(filterHistoriStudents, () => {
  it('filters by class and search text', () => {
    const rows = [
      row({ class_id: 1, class_name: 'VIII A', id: 1, student_name: 'Ada Byte' }),
      row({ class_id: 2, class_name: 'VIII B', id: 2, student_name: 'Ben Code' }),
    ];

    expect(filterHistoriStudents(rows, 1, 'ada').map((item) => item.id)).toStrictEqual([1]);
    expect(filterHistoriStudents(rows, 'all', 'viii b').map((item) => item.id)).toStrictEqual([2]);
  });

  it('filters by attention preset', () => {
    const rows = [
      row({ id: 1, persentase_hadir: 95, student_name: 'Ada', total_alpa: 0 }),
      row({ id: 2, persentase_hadir: 70, student_name: 'Ben', total_alpa: 2 }),
    ];

    expect(filterHistoriStudents(rows, 'all', '', 'alpa').map((item) => item.id)).toStrictEqual([
      2,
    ]);
    expect(filterHistoriStudents(rows, 'all', '', 'low_rate').map((item) => item.id)).toStrictEqual(
      [2],
    );
  });
});

describe(buildSeededDailyAttendances, () => {
  it('generates weekday records matching monthly totals', () => {
    const records = buildSeededDailyAttendances(
      row({
        bulan: 11,
        id: 5,
        student_id: 5,
        student_name: 'Ada',
        tahun: 2026,
        total_alpa: 1,
        total_hadir: 4,
        total_izin: 1,
        total_sakit: 1,
      }),
    );

    expect(records).toHaveLength(7);
    expect(records.filter((item) => item.status === 'hadir')).toHaveLength(4);
    expect(records.filter((item) => item.status === 'alpa')).toHaveLength(1);
  });
});

describe(buildHistoriCsv, () => {
  it('formats header and student rows as csv', () => {
    const csv = buildHistoriCsv([
      row({ id: 1, persentase_hadir: 90, student_name: 'Ada, Jr.', total_hadir: 9 }),
    ]);

    expect(csv.split('\n')).toHaveLength(2);
    expect(csv).toContain('"Ada, Jr."');
  });
});

describe(rankByAlpa, () => {
  it('keeps only positive alpa rows ordered by count', () => {
    const ranked = rankByAlpa(
      [
        row({ id: 1, student_name: 'Ada', total_alpa: 2 }),
        row({ id: 2, student_name: 'Ben', total_alpa: 0 }),
        row({ id: 3, student_name: 'Cara', total_alpa: 5 }),
      ],
      2,
    );

    expect(ranked.map((item) => item.id)).toStrictEqual([3, 1]);
  });
});

describe(bestClassSummary, () => {
  it('returns the highest presence class', () => {
    expect(
      bestClassSummary([
        {
          class_id: 1,
          class_name: 'VIII A',
          persentase_hadir: 80,
          student_count: 2,
          total_alpa: 2,
          total_hadir: 16,
          total_izin: 1,
          total_sakit: 1,
        },
        {
          class_id: 2,
          class_name: 'VIII B',
          persentase_hadir: 95,
          student_count: 2,
          total_alpa: 0,
          total_hadir: 19,
          total_izin: 1,
          total_sakit: 0,
        },
      ])?.class_id,
    ).toBe(2);
  });
});
