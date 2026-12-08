'use client';

import { useTranslations } from 'next-intl';
import type { StudentDailyAttendance, StudentDailyStatus, StudentRecap } from '@/types/recap';

const ALL_STATUSES = ['hadir', 'sakit', 'izin', 'alpa'] as const;

/** Translation key of every status, shared by the calendar cells and the picker. */
const STATUS_KEY = {
  alpa: 'status_alpa',
  hadir: 'status_hadir',
  izin: 'status_izin',
  sakit: 'status_sakit',
} as const satisfies Record<StudentDailyStatus, string>;

/** Translation key suffix of every correction reason offered in the picker. */
const CORRECTION_REASONS = [
  'reason_guardian',
  'reason_manual',
  'reason_school_event',
  'reason_device',
] as const;

const WEEKDAY_KEYS = [
  'weekday_mon',
  'weekday_tue',
  'weekday_wed',
  'weekday_thu',
  'weekday_fri',
  'weekday_sat',
  'weekday_sun',
] as const;

const STATUS_DOT: Record<StudentDailyStatus, string> = {
  alpa: 'bg-rose-500',
  hadir: 'bg-emerald-500',
  izin: 'bg-sky-500',
  sakit: 'bg-yellow-300',
};

/**
 * Cell appearance for one calendar day.
 *
 * @param isWeekend - Whether the date falls on Saturday or Sunday.
 * @param status - Attendance status shown in the cell.
 * @returns Class names for the day cell, its badge, and the label key.
 */
function dayTone(isWeekend: boolean, status: StudentDailyStatus) {
  if (isWeekend) {
    return {
      badge: 'bg-slate-200/70 text-slate-500',
      cell: 'bg-slate-100 border-slate-200/80 opacity-60 cursor-not-allowed',
      labelKey: 'label_weekend',
    };
  }

  if (status === 'alpa') {
    return {
      badge: 'bg-rose-100 text-rose-800',
      cell: 'bg-rose-50 border-rose-300 hover:border-rose-500 shadow-xs cursor-pointer',
      labelKey: STATUS_KEY.alpa,
    };
  }

  if (status === 'sakit') {
    return {
      badge: 'bg-yellow-100 text-yellow-800',
      cell: 'bg-white border-slate-200 hover:border-slate-400 hover:shadow-sm cursor-pointer',
      labelKey: STATUS_KEY.sakit,
    };
  }

  if (status === 'izin') {
    return {
      badge: 'bg-sky-100 text-sky-800',
      cell: 'bg-white border-slate-200 hover:border-slate-400 hover:shadow-sm cursor-pointer',
      labelKey: STATUS_KEY.izin,
    };
  }

  return {
    badge: 'bg-emerald-100 text-emerald-800',
    cell: 'bg-white border-slate-200 hover:border-slate-400 hover:shadow-sm cursor-pointer',
    labelKey: STATUS_KEY.hadir,
  };
}

/**
 * Text tone for the day number inside a calendar cell.
 *
 * @param isWeekend - Whether the date falls on Saturday or Sunday.
 * @param status - Attendance status shown in the cell.
 * @returns Tailwind classes for the day number.
 */
function dayNumberTone(isWeekend: boolean, status: StudentDailyStatus) {
  if (isWeekend) {
    return 'text-slate-400';
  }

  return status === 'alpa' ? 'text-rose-600 font-bold' : 'text-slate-700';
}

/**
 * First two initials of a name, used by the avatar bubble.
 *
 * @param name - Student name.
 * @returns Up to two uppercase initials.
 */
function initialsOf(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/**
 * Build the leading blank cells plus every day of the selected month.
 *
 * @param props - Year, month, recorded attendance, the weekday picker, and a status label reader.
 * @returns Calendar cells in Monday-first order.
 */
function buildMonthCells(props: {
  year: number;
  month: number;
  dailyData: StudentDailyAttendance[];
  statusLabel: (status: StudentDailyStatus) => string;
  weekendLabel: string;
  onPickDay: (day: number, status: StudentDailyStatus, keterangan: string | null) => void;
}) {
  const firstWeekday = new Date(props.year, props.month - 1, 1).getDay();
  const leadingBlanks = (firstWeekday + 6) % 7;
  const totalDays = new Date(props.year, props.month, 0).getDate();
  const cells: React.ReactNode[] = [];

  for (let blank = 0; blank < leadingBlanks; blank += 1) {
    cells.push(
      <div
        className="min-h-[74px] rounded-xl border border-slate-200/40 bg-slate-50/50 p-2 opacity-30"
        key={`blank-${blank}`}
      />,
    );
  }

  for (let day = 1; day <= totalDays; day += 1) {
    const weekday = new Date(props.year, props.month - 1, day).getDay();
    const isWeekend = weekday === 0 || weekday === 6;
    const record = props.dailyData.find((entry) => new Date(entry.tanggal).getDate() === day);
    const status: StudentDailyStatus = record?.status ?? 'hadir';
    const tone = dayTone(isWeekend, status);
    const label =
      tone.labelKey === 'label_weekend' ? props.weekendLabel : props.statusLabel(status);

    cells.push(
      <button
        aria-label={label}
        className={`flex min-h-[74px] flex-col justify-between rounded-xl border p-2 text-left transition ${tone.cell}`}
        disabled={isWeekend}
        key={day}
        onClick={() => {
          props.onPickDay(day, status, record?.keterangan ?? null);
        }}
        type="button"
      >
        <span className={`text-xs font-semibold ${dayNumberTone(isWeekend, status)}`}>{day}</span>
        <span
          className={`w-full rounded px-1 py-1 text-center text-[10px] font-medium ${tone.badge}`}
        >
          {label}
        </span>
      </button>,
    );
  }

  return cells;
}

/**
 * Correction popover for a single calendar day.
 *
 * @param props - Day label, student, chosen values and their callbacks.
 * @returns The correction popover element.
 */
function CorrectionPopover(props: {
  dateLabel: string;
  student: StudentRecap;
  originStatus: StudentDailyStatus;
  status: StudentDailyStatus;
  reason: string;
  notes: string;
  onStatusChange: (status: StudentDailyStatus) => void;
  onReasonChange: (reason: string) => void;
  onNotesChange: (notes: string) => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  const t = useTranslations('PresensiHistoriPage');

  return (
    <div className="absolute top-1/2 left-1/2 z-50 w-[390px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-300/90 bg-white p-4 text-left shadow-2xl sm:w-[430px]">
      <div className="relative z-10 mb-3 flex items-start justify-between border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
            <h3 className="text-sm font-bold tracking-tight text-slate-900">
              {t('correction_title', { date: props.dateLabel })}
            </h3>
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-slate-500">
            {props.student.student_name} • ID: {props.student.student_id}
          </p>
        </div>
        <button
          aria-label={t('correction_close')}
          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          onClick={props.onCancel}
          type="button"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>

      <div className="mb-3.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold tracking-wider text-slate-700 uppercase">
            {t('correction_pick_status')}
          </span>
          <span className="text-[10px] text-slate-500">
            {t('correction_origin', { status: t(STATUS_KEY[props.originStatus]) })}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {ALL_STATUSES.map((option) => {
            const isChosen = props.status === option;

            return (
              <button
                className={`flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-semibold transition-all ${
                  isChosen
                    ? 'bg-[#173F36] font-bold text-white shadow-sm ring-1 ring-[#173F36]'
                    : 'text-slate-600 hover:bg-white/80'
                }`}
                key={option}
                onClick={() => {
                  props.onStatusChange(option);
                }}
                type="button"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[option]}`} />
                {t(STATUS_KEY[option])}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-3">
        <label
          className="mb-1 block text-[11px] font-bold tracking-wider text-slate-700 uppercase"
          htmlFor="correction-reason"
        >
          {t('correction_reason')}
        </label>
        <select
          className="w-full cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-[#173F36]/40 focus:outline-none"
          id="correction-reason"
          onChange={(event) => {
            props.onReasonChange(event.target.value);
          }}
          value={props.reason}
        >
          {CORRECTION_REASONS.map((reasonKey) => (
            <option key={reasonKey} value={t(reasonKey)}>
              {t(reasonKey)}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between">
          <label
            className="text-[11px] font-bold tracking-wider text-slate-700 uppercase"
            htmlFor="correction-notes"
          >
            {t('correction_notes')}
          </label>
          <span className="text-[10px] text-slate-400">{t('correction_notes_optional')}</span>
        </div>
        <textarea
          className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2 text-xs leading-relaxed font-normal text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#173F36]/40 focus:outline-none"
          id="correction-notes"
          onChange={(event) => {
            props.onNotesChange(event.target.value);
          }}
          placeholder={t('correction_notes_placeholder')}
          rows={2}
          value={props.notes}
        />
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2">
        <button
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-800"
          onClick={props.onCancel}
          type="button"
        >
          {t('correction_cancel')}
        </button>
        <button
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#173F36] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#12322b] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={props.saving}
          onClick={props.onSave}
          type="button"
        >
          {props.saving ? t('correction_saving') : t('correction_save')}
        </button>
      </div>
    </div>
  );
}

/**
 * Daily attendance calendar modal with per-day correction.
 *
 * @param props - Student, selected period, calendar data and their callbacks.
 * @returns The recap calendar modal element.
 */
export function PresensiRecapCalendarModal(props: {
  student: StudentRecap;
  year: number;
  month: number;
  dailyData: StudentDailyAttendance[];
  isLoadingDaily: boolean;
  editing: { day: number; dateStr: string; status: StudentDailyStatus } | null;
  status: StudentDailyStatus;
  reason: string;
  notes: string;
  onClose: () => void;
  onPickDay: (day: number, status: StudentDailyStatus, keterangan: string | null) => void;
  onStatusChange: (status: StudentDailyStatus) => void;
  onReasonChange: (reason: string) => void;
  onNotesChange: (notes: string) => void;
  onCancelCorrection: () => void;
  onSaveCorrection: () => void;
  savingCorrection: boolean;
  onVerify: () => void;
}) {
  const t = useTranslations('PresensiHistoriPage');
  const { student } = props;
  const initials = initialsOf(student.student_name);
  const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(
    new Date(props.year, props.month - 1, 1),
  );
  const needsAttention = student.total_alpa > 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex flex-col justify-between gap-4 bg-[#173F36] px-6 py-4 text-white md:flex-row md:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E57373] text-lg font-bold text-white shadow-inner">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl leading-tight font-bold tracking-tight text-white">
                  {student.student_name}
                </h2>
                <span className="inline-flex items-center rounded bg-amber-400 px-2 py-0.5 text-xs font-semibold text-amber-950">
                  {needsAttention ? t('badge_attention') : t('badge_normal')}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-2 text-xs text-slate-300">
                <span>
                  {t('modal_student_id')}:{' '}
                  <strong className="font-medium text-white">{student.student_id}</strong>
                </span>
                <span>•</span>
                <span>{t('modal_class', { name: student.class_name })}</span>
                <span>•</span>
                <span className="rounded bg-[#245248] px-2 py-0.5 text-[11px] font-medium text-white">
                  {t('modal_period', { month: monthLabel, year: props.year })}
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <div className="flex items-center gap-1.5 rounded-lg border border-[#23584c] bg-[#102d27] p-1.5">
              <span className="rounded bg-white px-2 py-1 text-xs font-semibold text-slate-800 shadow-sm">
                {t('legend_hadir')}: {student.total_hadir}
              </span>
              <span className="rounded bg-sky-200 px-2 py-1 text-xs font-semibold text-sky-900 shadow-sm">
                {t('legend_izin')}: {student.total_izin}
              </span>
              <span className="rounded bg-yellow-200 px-2 py-1 text-xs font-semibold text-yellow-900 shadow-sm">
                {t('legend_sakit')}: {student.total_sakit}
              </span>
              <span className="rounded bg-rose-300 px-2 py-1 text-xs font-semibold text-rose-950 shadow-sm">
                {t('legend_alpa')}: {student.total_alpa}
              </span>
            </div>
            <button
              aria-label={t('modal_close')}
              className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg bg-[#245248] text-slate-200 transition-colors hover:bg-[#2c6357] hover:text-white"
              onClick={props.onClose}
              type="button"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </header>

        <main className="relative max-h-[60vh] overflow-y-auto bg-slate-50/50 p-6">
          {props.isLoadingDaily ? (
            <div className="py-12 text-center text-sm text-slate-500">{t('modal_loading')}</div>
          ) : (
            <div>
              <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <span>{t('modal_hint')}</span>
                <span className="font-semibold">
                  {t('modal_recorded_days', { count: props.dailyData.length })}
                </span>
              </div>

              <div className="mb-2 grid grid-cols-7 gap-2 text-center">
                {WEEKDAY_KEYS.map((labelKey) => (
                  <div
                    className="py-1 text-[11px] font-bold text-slate-600 uppercase"
                    key={labelKey}
                  >
                    {t(labelKey)}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2.5">
                {buildMonthCells({
                  dailyData: props.dailyData,
                  month: props.month,
                  onPickDay: props.onPickDay,
                  statusLabel: (status) => t(STATUS_KEY[status]),
                  weekendLabel: t('label_weekend'),
                  year: props.year,
                })}
              </div>
            </div>
          )}

          {props.editing !== null && (
            <CorrectionPopover
              dateLabel={props.editing.dateStr}
              notes={props.notes}
              onCancel={props.onCancelCorrection}
              onNotesChange={props.onNotesChange}
              onReasonChange={props.onReasonChange}
              onSave={props.onSaveCorrection}
              onStatusChange={props.onStatusChange}
              originStatus={props.editing.status}
              reason={props.reason}
              saving={props.savingCorrection}
              status={props.status}
              student={student}
            />
          )}
        </main>

        <footer className="flex items-center justify-between gap-4 border-t border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">{t('modal_recap_status')}:</span>
            <span className="rounded-md bg-slate-100 px-2 py-1 font-mono font-medium">
              {student.status_kunci === 'dikunci'
                ? t('detail_status_locked')
                : t('detail_status_draft')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {student.status_kunci !== 'dikunci' && (
              <button
                className="rounded-lg bg-[#173F36] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#12322b]"
                onClick={props.onVerify}
                type="button"
              >
                {t('modal_verify')}
              </button>
            )}
            <button
              className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-200"
              onClick={props.onClose}
              type="button"
            >
              {t('modal_close_action')}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
