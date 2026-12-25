'use client';

import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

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
 * Period selection restored when the teacher asks to jump back to today.
 */
export type PresensiPeriodSelection = {
  academicYear: number;
  semester: PresensiSemester;
  month: number;
  day: number;
};

/**
 * Map a real date onto the academic year, semester, month, and day the toolbar understands.
 *
 * The academic year starts in July, so any date from July onwards belongs to that calendar year's
 * ganjil semester while January to June belongs to the genap semester of the previous year, for
 * example 2027-02-10 is TA 2026/2027 genap.
 *
 * @param today - Date to resolve, defaults to the current date.
 * @returns Selection whose `periodDateValue` equals the input date.
 */
export function periodSelectionForDate(today: Date = new Date()): PresensiPeriodSelection {
  const month = today.getMonth() + 1;
  const isGanjil = month >= GANJIL_MONTHS[0];

  return {
    academicYear: isGanjil ? today.getFullYear() : today.getFullYear() - 1,
    semester: isGanjil ? 'ganjil' : 'genap',
    month,
    day: today.getDate(),
  };
}

/**
 * Build a matcher that greys out the days outside the chosen semester.
 *
 * @param semester - Semester whose months stay selectable.
 * @returns Predicate returning true for days that must be disabled.
 */
function isOutsideSemester(semester: PresensiSemester) {
  const allowed = semesterMonths(semester);

  return (date: Date) => !allowed.includes(date.getMonth() + 1);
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
  /** True when the current selection already points at today. */
  isToday?: boolean;
  onAcademicYearChange: (year: number) => void;
  onSemesterChange: (semester: PresensiSemester) => void;
  onDateSelect: (date: Date) => void;
  onResetToToday: () => void;
}) {
  const t = useTranslations('PresensiPage');
  const [open, setOpen] = useState(false);
  const year = semesterCalendarYear(props.academicYear, props.semester);
  const currentAcademicYear = periodSelectionForDate().academicYear;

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

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          className="inline-flex items-center gap-2 rounded-lg border border-border-control bg-surface px-3 py-1.5 font-label-md text-label-md text-on-surface transition-colors hover:border-pine-deep hover:bg-surface-container data-[popup-open]:border-pine-deep data-[popup-open]:ring-1 data-[popup-open]:ring-pine-deep"
          aria-label={t('filter_date_picker_label')}
        >
          <span className="material-symbols-outlined text-[18px] text-pine-deep">
            calendar_month
          </span>
          <span className="font-semibold">
            {format(new Date(year, props.month - 1, props.day), 'd MMM yyyy', {
              locale: idLocale,
            })}
          </span>
          <span className="material-symbols-outlined text-[18px] text-text-muted">expand_more</span>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-auto border border-border-control bg-surface-card p-0 text-on-surface shadow-xl"
        >
          <Calendar
            mode="single"
            required
            selected={new Date(year, props.month - 1, props.day)}
            startMonth={new Date(year, props.semester === 'ganjil' ? 6 : 0, 1)}
            endMonth={new Date(year, props.semester === 'ganjil' ? 11 : 5, 1)}
            defaultMonth={new Date(year, props.month - 1, 1)}
            locale={idLocale}
            weekStartsOn={1}
            disabled={isOutsideSemester(props.semester)}
            onSelect={(date) => {
              props.onDateSelect(date);
              setOpen(false);
            }}
            className="[--cell-size:--spacing(9)] bg-surface-card text-on-surface"
          />
          <div className="flex items-center justify-between gap-2 border-t border-border-subtle px-3 py-2">
            <span className="font-caption text-caption text-text-muted">
              {t('filter_date_hint', {
                semester: t(
                  props.semester === 'ganjil' ? 'filter_semester_ganjil' : 'filter_semester_genap',
                ),
              })}
            </span>
            <button
              className="rounded-md px-2 py-1 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:bg-surface-container disabled:pointer-events-none disabled:opacity-40"
              disabled={props.isToday === true}
              onClick={() => {
                props.onResetToToday();
                setOpen(false);
              }}
              type="button"
            >
              {t('filter_reset_today')}
            </button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
