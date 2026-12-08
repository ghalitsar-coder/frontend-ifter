import type { ClassRecapSummary, StudentRecap } from '@/types/recap';

export type HistoriAttentionFilter = 'all' | 'alpa' | 'low_rate';

const LOW_ATTENDANCE_THRESHOLD = 80;

/**
 * Totals used by the histori metric strip and stacked status bar.
 */
export type HistoriTotals = {
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  missing: number;
  recorded: number;
  scheduled: number;
  rate: number;
};

/**
 * Sum attendance counts across student rows for the active filter.
 *
 * @param rows - Filtered student recap rows.
 * @returns Aggregate counts and presence rate.
 */
export function sumHistoriTotals(rows: StudentRecap[]): HistoriTotals {
  const hadir = rows.reduce((total, row) => total + row.total_hadir, 0);
  const sakit = rows.reduce((total, row) => total + row.total_sakit, 0);
  const izin = rows.reduce((total, row) => total + row.total_izin, 0);
  const alpa = rows.reduce((total, row) => total + row.total_alpa, 0);
  const missing = rows.reduce((total, row) => total + row.total_belum_tercatat, 0);
  const scheduled = rows.reduce((total, row) => total + row.total_dijadwalkan, 0);
  const recorded = hadir + sakit + izin + alpa;

  return {
    alpa,
    hadir,
    izin,
    missing,
    rate: scheduled === 0 ? 0 : (hadir / scheduled) * 100,
    recorded,
    sakit,
    scheduled,
  };
}

/**
 * Keep student rows that match the class filter and name/class search.
 *
 * @param rows - Full student recap list for the month.
 * @param classFilter - Selected class id, or `all`.
 * @param query - Lower-cased search text.
 * @param attention - Optional attention filter: `all`, `alpa`, or `low_rate`.
 * @returns Matching rows in name order.
 */
export function filterHistoriStudents(
  rows: StudentRecap[],
  classFilter: number | 'all',
  query: string,
  attention: HistoriAttentionFilter = 'all',
): StudentRecap[] {
  return rows
    .filter((row) => {
      const matchesClass = classFilter === 'all' || row.class_id === classFilter;
      const haystack = `${row.student_name} ${row.class_name}`.toLowerCase();
      const matchesAttention =
        attention === 'all' ||
        (attention === 'alpa' && row.total_alpa > 0) ||
        (attention === 'low_rate' && row.persentase_hadir < LOW_ATTENDANCE_THRESHOLD);

      return matchesClass && matchesAttention && (query === '' || haystack.includes(query));
    })
    .toSorted((left, right) => left.student_name.localeCompare(right.student_name));
}

/**
 * Escape a CSV field value by wrapping in double quotes.
 *
 * @param value - String or number to escape.
 * @returns Quoted CSV field.
 */
function escapeCsvField(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`;
}

/**
 * Serialize filtered student recap rows as CSV for client-side download.
 *
 * @param rows - Filtered student recap rows.
 * @returns UTF-8 CSV content.
 */
export function buildHistoriCsv(rows: StudentRecap[]): string {
  const header = [
    'No',
    'Nama Siswa',
    'Kelas',
    'Hadir',
    'Sakit',
    'Izin',
    'Alpa',
    'Terjadwal',
    'Belum tercatat',
    '% Hadir',
    'Status',
  ];
  const lines = rows.map((row, index) =>
    [
      index + 1,
      row.student_name,
      row.class_name,
      row.total_hadir,
      row.total_sakit,
      row.total_izin,
      row.total_alpa,
      row.total_dijadwalkan,
      row.total_belum_tercatat,
      `${row.persentase_hadir}%`,
      row.status_kunci,
    ]
      .map(escapeCsvField)
      .join(','),
  );

  return [header.join(','), ...lines].join('\n');
}

/**
 * Rank students by alpa count, then by name, for the attention list.
 *
 * @param rows - Filtered student rows.
 * @param limit - Max rows to keep.
 * @returns Highest-alpa students first.
 */
export function rankByAlpa(rows: StudentRecap[], limit: number): StudentRecap[] {
  return rows
    .toSorted(
      (left, right) =>
        right.total_alpa - left.total_alpa || left.student_name.localeCompare(right.student_name),
    )
    .filter((row) => row.total_alpa > 0)
    .slice(0, limit);
}

/**
 * Pick the class with the highest presence rate for the metric strip.
 *
 * @param summaries - Per-class aggregates.
 * @returns Best class, or undefined when empty.
 */
export function bestClassSummary(summaries: ClassRecapSummary[]): ClassRecapSummary | undefined {
  return summaries.toSorted(
    (left, right) =>
      right.persentase_hadir - left.persentase_hadir ||
      left.class_name.localeCompare(right.class_name),
  )[0];
}
