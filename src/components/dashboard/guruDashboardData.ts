import type { HomeroomStudent } from '@/services/presensiApi';
import type { StudentRecap } from '@/types/recap';

export type HomeroomFilter = 'all' | 'incomplete' | 'alpa';

export type ClassAttendanceState = 'needs' | 'complete' | 'empty';

export type SchoolDate = {
  dateKey: string;
  day: number;
  month: number;
  year: number;
  label: string;
};

export type HomeroomTotals = {
  scheduled: number;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  belum: number;
  incompleteStudents: number;
  rate: number;
};

/**
 * Read the current calendar date in the school's time zone.
 *
 * @param timeZone - IANA time zone from the dashboard profile.
 * @param now - Clock instant to format, defaults to the current time.
 * @returns Date parts plus the Indonesian full-date label.
 */
export function schoolDate(timeZone?: string | null, now = new Date()): SchoolDate {
  const zone = timeZone ?? undefined;
  const dateKey = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: zone,
    year: 'numeric',
  }).format(now);
  const [year = 1970, month = 1, day = 1] = dateKey.split('-').map(Number);
  const label = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: zone }).format(now);
  return { dateKey, day, label, month, year };
}

/**
 * Derive the active semester badge label from the profile period text.
 *
 * @param period - Academic period from the dashboard profile, for example `2026/2027 ganjil`.
 * @returns Short Indonesian semester label.
 */
export function semesterLabel(period?: string | null): string {
  const value = (period ?? '').toLowerCase();
  if (value.includes('ganjil')) {
    return 'Semester Ganjil';
  }
  if (value.includes('genap')) {
    return 'Semester Genap';
  }
  return 'Semester Aktif';
}

/**
 * Aggregate monthly attendance recap rows for the dashboard KPI cards.
 *
 * @param recaps - Student recap rows for the active month.
 * @returns Totals, presence rate, and count of students with unrecorded sessions.
 */
export function summarizeHomeroomRecaps(recaps: StudentRecap[]): HomeroomTotals {
  const totals = { alpa: 0, belum: 0, hadir: 0, izin: 0, sakit: 0, scheduled: 0 };
  for (const recap of recaps) {
    totals.alpa += recap.total_alpa;
    totals.belum += recap.total_belum_tercatat;
    totals.hadir += recap.total_hadir;
    totals.izin += recap.total_izin;
    totals.sakit += recap.total_sakit;
    totals.scheduled += recap.total_dijadwalkan;
  }
  const rate =
    totals.scheduled === 0 ? 0 : Math.round((totals.hadir / totals.scheduled) * 1000) / 10;
  const incompleteStudents = recaps.filter((recap) => recap.total_belum_tercatat > 0).length;
  return { ...totals, incompleteStudents, rate };
}

/**
 * Build short labels for sick and permitted students shown on the KPI card.
 *
 * @param recaps - Student recap rows for the active month.
 * @param limit - Maximum labels to return.
 * @returns Labels such as `Aisyah Puspita (Sakit)`.
 */
export function attendanceNotes(recaps: StudentRecap[], limit = 2): string[] {
  return recaps
    .flatMap((recap) => {
      const notes: string[] = [];
      if (recap.total_sakit > 0) {
        notes.push(`${recap.student_name} (Sakit)`);
      }
      if (recap.total_izin > 0) {
        notes.push(`${recap.student_name} (Izin)`);
      }
      return notes;
    })
    .slice(0, limit);
}

/**
 * Shorten the backend SP status sentence into a compact badge label.
 *
 * @param statusSp - Status text returned by the discipline watchlist.
 * @returns Short status such as `SP1` or `Peringatan Lisan`.
 */
export function shortSpStatus(statusSp?: string | null): string {
  if (!statusSp) {
    return 'Aman';
  }
  for (const level of ['SP3', 'SP2', 'SP1']) {
    if (statusSp.startsWith(level)) {
      return level;
    }
  }
  if (statusSp.includes('Panggilan')) {
    return 'Panggilan Ortu';
  }
  if (statusSp.includes('Peringatan')) {
    return 'Peringatan Lisan';
  }
  return statusSp;
}

/**
 * Filter homeroom students by search text and attendance completeness.
 *
 * @param input - Homeroom students, recap rows, search query, and active filter.
 * @returns Matching students in roster order.
 */
export function filterHomeroomStudents(input: {
  students: HomeroomStudent[];
  recaps: StudentRecap[];
  query: string;
  filter: HomeroomFilter;
}): HomeroomStudent[] {
  const recapByStudent = new Map(input.recaps.map((recap) => [recap.student_id, recap]));
  const query = input.query.trim().toLowerCase();
  return input.students.filter((student) => {
    const recap = recapByStudent.get(student.id);
    const haystack = `${student.nama} ${student.nis ?? ''} ${student.nisn ?? ''}`.toLowerCase();
    const matchesQuery = query === '' || haystack.includes(query);
    const matchesFilter =
      input.filter === 'all' ||
      (input.filter === 'incomplete'
        ? (recap?.total_belum_tercatat ?? 0) > 0
        : (recap?.total_alpa ?? 0) > 0);
    return matchesQuery && matchesFilter;
  });
}

/**
 * Strip formatting from a parent phone number and add the Indonesian country code.
 *
 * @param phone - Raw phone number from the watchlist record.
 * @returns Digits usable in a wa.me link, or null when no number is stored.
 */
export function whatsappNumber(phone?: string | null): string | null {
  if (!phone) {
    return null;
  }
  const digits = phone.replaceAll(/\D/gu, '');
  if (digits === '') {
    return null;
  }
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Render a KPI headline value according to the query state.
 *
 * @param input - Query flags plus the ready value.
 * @returns Ellipsis while loading, an em dash on failure, else the value text.
 */
export function kpiValue(input: { pending: boolean; error: boolean; value: number | string }): string {
  if (input.pending) {
    return '…';
  }
  if (input.error) {
    return '—';
  }
  return String(input.value);
}

/**
 * Render a KPI supporting sentence according to the query state.
 *
 * @param input - Query flags, messaging, and ready text.
 * @returns Pending text, error text, or the ready description.
 */
export function kpiCaption(input: {
  pending: boolean;
  error: boolean;
  pendingText: string;
  errorText: string;
  value: string;
}): string {
  if (input.pending) {
    return input.pendingText;
  }
  if (input.error) {
    return input.errorText;
  }
  return input.value;
}

/**
 * Classify a class's monthly attendance state from its recap totals.
 *
 * @param scheduled - Total scheduled attendance slots for the class this month.
 * @param belum - Total unrecorded slots.
 * @returns Needs action, complete, or no sessions yet.
 */
export function classAttendanceState(scheduled: number, belum: number): ClassAttendanceState {
  if (belum > 0) {
    return 'needs';
  }
  if (scheduled > 0) {
    return 'complete';
  }
  return 'empty';
}

/**
 * Narrow a select value to a supported homeroom filter option.
 *
 * @param value - Raw select value.
 * @returns The matching filter, falling back to `all`.
 */
export function parseHomeroomFilter(value: string): HomeroomFilter {
  if (value === 'incomplete' || value === 'alpa') {
    return value;
  }
  return 'all';
}

/**
 * Short display name (first two words) for compact student labels.
 *
 * @param name - Full student name.
 * @returns Shortened label without trailing punctuation.
 */
export function shortName(name: string): string {
  return name.trim().split(/\s+/u).slice(0, 2).join(' ');
}
