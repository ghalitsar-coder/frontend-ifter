import type {
  ClassRecapSummary,
  StudentDailyAttendance,
  StudentDailyStatus,
  StudentRecap,
} from '@/types/recap';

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
  recorded: number;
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
  const recorded = hadir + sakit + izin + alpa;

  return {
    alpa,
    hadir,
    izin,
    rate: recorded === 0 ? 0 : Math.round((hadir / recorded) * 100),
    recorded,
    sakit,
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
 * Build deterministic sample daily records matching a student's monthly totals
 * when the backend daily endpoint has no records yet.
 *
 * @param recap - Monthly student recap row.
 * @returns Daily records distributed across weekdays in that month.
 */
export function buildSeededDailyAttendances(recap: StudentRecap): StudentDailyAttendance[] {
  const daysInMonth = new Date(recap.tahun, recap.bulan, 0).getDate();
  const schoolDays: string[] = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const weekday = new Date(recap.tahun, recap.bulan - 1, day).getDay();
    if (weekday !== 0 && weekday !== 6) {
      schoolDays.push(
        `${recap.tahun}-${String(recap.bulan).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      );
    }
  }

  const statuses: StudentDailyStatus[] = [
    ...Array.from({ length: recap.total_hadir }, () => 'hadir' as const),
    ...Array.from({ length: recap.total_sakit }, () => 'sakit' as const),
    ...Array.from({ length: recap.total_izin }, () => 'izin' as const),
    ...Array.from({ length: recap.total_alpa }, () => 'alpa' as const),
  ];

  // Spread non-hadir statuses deterministically across school days based on student_id.
  const count = Math.min(schoolDays.length, statuses.length);
  const offset = count === 0 ? 0 : recap.student_id % count;
  const rotated = statuses
    .slice(0, count)
    .map((_, index) => statuses[(index + offset) % count] ?? 'hadir');

  return schoolDays.slice(0, count).map((tanggal, index) => ({
    keterangan:
      rotated[index] === 'hadir'
        ? null
        : `Catatan kehadiran status ${rotated[index]} tercatat pada sesi harian kelas`,
    status: rotated[index] ?? 'hadir',
    tanggal,
  }));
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
