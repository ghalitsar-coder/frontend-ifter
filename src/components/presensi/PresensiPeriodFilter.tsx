'use client';

import { useTranslations } from 'next-intl';

const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const GANJIL_MONTHS = [7, 8, 9, 10, 11, 12] as const;
const GENAP_MONTHS = [1, 2, 3, 4, 5, 6] as const;

/** Semantic semester halves of one academic year. */
export type PresensiSemester = 'ganjil' | 'genap';

/**
 * Which months belong to each semester, following the Indonesian school calendar where the
 * academic year starts in July.
 *
 * @param semester - Semester half.
 * @returns Month numbers in display order, always six of them.
 */
export function semesterMonths(semester: PresensiSemester): readonly number[] {
  return semester === 'ganjil' ? GANJIL_MONTHS : GENAP_MONTHS;
}

/**
 * Calendar year a month falls in for the given academic year.
 *
 * The ganjil semester runs inside the academic year itself, while genap spills into the next
 * calendar year, for example TA 2026/2027 genap is January-June 2027.
 *
 * @param academicYear - First calendar year of the academic year, e.g. 2026.
 * @param semester - Semester half.
 * @returns Calendar year of that semester.
 */
export function semesterCalendarYear(academicYear: number, semester: PresensiSemester): number {
  return semester === 'ganjil' ? academicYear : academicYear + 1;
}

/**
 * Build the `yyyy-MM-dd` value the attendance session expects for one picked day.
 *
 * @param academicYear - First calendar year of the academic year.
 * @param semester - Semester half.
 * @param month - Month number, 1-12.
 * @param day - Day of month, 1-31.
 * @returns ISO date string.
 */
export function periodDateValue(
  academicYear: number,
  semester: PresensiSemester,
  month: number,
  day: number,
): string {
  const year = semesterCalendarYear(academicYear, semester);
  const paddedMonth = String(month).padStart(2, '0');
  const paddedDay = String(day).padStart(2, '0');
  return `${year}-${paddedMonth}-${paddedDay}`;
}

/**
 * Days in a month, honouring real month lengths and leap years, so February ends on the 28th in
 * 2027 but on the 29th in 2028.
 *
 * @param year - Calendar year.
 * @param month - Month number, 1-12.
 * @returns Number of days in that month.
 */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/**
 * Period picker: academic year, semester, month, and day, replacing the raw date input.
 *
 * @param props - Current selection and the change handlers.
 * @returns Filter toolbar.
 */
export function PresensiPeriodFilter(props: {
  academicYear: number;
  semester: PresensiSemester;
  month: number;
  day: number;
  onAcademicYearChange: (year: number) => void;
  onSemesterChange: (semester: PresensiSemester) => void;
  onMonthChange: (month: number) => void;
  onDayChange: (day: number) => void;
}) {
  const t = useTranslations('PresensiPage');
  const year = semesterCalendarYear(props.academicYear, props.semester);
  const monthDays = daysInMonth(year, props.month);
  const today = new Date();
  const currentAcademicYear = today.getFullYear() - (today.getMonth() < 6 ? 1 : 0);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="inline-flex items-center gap-1.5">
        <span className="sr-only">{t('filter_academic_year_label')}</span>
        <span className="material-symbols-outlined text-[18px] text-text-muted">school</span>
        <select
          className="rounded-lg border border-border-control bg-surface px-2 py-1 font-label-md text-label-md text-on-surface focus:border-pine-deep focus:ring-1 focus:ring-pine-deep focus:outline-none"
          onChange={(event) => {
            props.onAcademicYearChange(Number(event.target.value));
          }}
          value={props.academicYear}
        >
          {[currentAcademicYear, currentAcademicYear - 1].map((academicYear) => (
            <option key={academicYear} value={academicYear}>
              TA {academicYear}/{academicYear + 1}
            </option>
          ))}
        </select>
      </label>

      <div className="inline-flex rounded-lg border border-border-control bg-canvas-base p-0.5">
        <button
          className={`rounded-md px-2.5 py-1 font-label-md text-label-md transition-all ${
            props.semester === 'ganjil'
              ? 'bg-pine-deep font-semibold text-on-primary'
              : 'text-text-muted hover:text-text-primary'
          }`}
          onClick={() => {
            props.onSemesterChange('ganjil');
          }}
          type="button"
        >
          {t('filter_semester_ganjil')}
        </button>
        <button
          className={`rounded-md px-2.5 py-1 font-label-md text-label-md transition-all ${
            props.semester === 'genap'
              ? 'bg-pine-deep font-semibold text-on-primary'
              : 'text-text-muted hover:text-text-primary'
          }`}
          onClick={() => {
            props.onSemesterChange('genap');
          }}
          type="button"
        >
          {t('filter_semester_genap')}
        </button>
      </div>

      <label className="inline-flex items-center gap-1.5">
        <span className="sr-only">{t('filter_month_label')}</span>
        <select
          className="rounded-lg border border-border-control bg-surface px-2 py-1 font-label-md text-label-md text-on-surface focus:border-pine-deep focus:ring-1 focus:ring-pine-deep focus:outline-none"
          onChange={(event) => {
            props.onMonthChange(Number(event.target.value));
          }}
          value={props.month}
        >
          {semesterMonths(props.semester).map((month) => (
            <option key={month} value={month}>
              {MONTHS[month - 1]}
            </option>
          ))}
        </select>
      </label>

      <label className="inline-flex items-center gap-1.5">
        <span className="sr-only">{t('filter_day_label')}</span>
        <span className="material-symbols-outlined text-[18px] text-text-muted">
          calendar_today
        </span>
        <select
          className="rounded-lg border border-border-control bg-surface px-2 py-1 font-label-md text-label-md text-on-surface focus:border-pine-deep focus:ring-1 focus:ring-pine-deep focus:outline-none"
          onChange={(event) => {
            props.onDayChange(Number(event.target.value));
          }}
          value={props.day}
        >
          {Array.from({ length: monthDays }, (_, index) => index + 1).map((day) => (
            <option key={day} value={day}>
              {day}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
