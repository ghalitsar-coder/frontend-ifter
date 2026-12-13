'use client';

import { useTranslations } from 'next-intl';
import type {
  StudentAttendanceStatus,
  StudentDailyAttendance,
  StudentDailyStatus,
  StudentRecap,
} from '@/types/recap';

const ALL_STATUSES = ['hadir', 'sakit', 'izin', 'alpa'] as const;

const CORRECTION_REASONS = [
  'Klarifikasi Wali Murid / Surat Susulan',
  'Koreksi Manual Wali Kelas',
  'Dispensasi Kegiatan Sekolah / Lomba',
  'Kendala Mesin Presensi / Kartu RFID Rusak',
];

const DAY_LABELS = ['SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'MINGGU'];

const STATUS_DOT: Record<(typeof ALL_STATUSES)[number], string> = {
  hadir: 'bg-emerald-500',
  sakit: 'bg-yellow-300',
  izin: 'bg-sky-500',
  alpa: 'bg-rose-500',
};

/**
 * Cell appearance for one calendar day.
 *
 * @param status - Attendance status shown in the cell.
 * @returns Class names for the day cell and its badge.
 */
function dayTone(status?: StudentDailyStatus) {
  if (status === undefined || status === 'belum_tercatat') {
    return {
      cell: 'bg-slate-100 border-slate-200/80',
      badge: 'bg-slate-200/70 text-slate-500',
      label: '',
    };
  }
  if (status === 'alpa') {
    return {
      cell: 'bg-rose-50 border-rose-300 hover:border-rose-500 shadow-xs cursor-pointer',
      badge: 'bg-rose-100 text-rose-800',
      label: 'Alpa',
    };
  }
  if (status === 'sakit') {
    return {
      cell: 'bg-white border-slate-200 hover:border-slate-400 hover:shadow-sm cursor-pointer',
      badge: 'bg-yellow-100 text-yellow-800',
      label: 'Sakit',
    };
  }
  if (status === 'izin') {
    return {
      cell: 'bg-white border-slate-200 hover:border-slate-400 hover:shadow-sm cursor-pointer',
      badge: 'bg-sky-100 text-sky-800',
      label: 'Izin',
    };
  }
  return {
    cell: 'bg-white border-slate-200 hover:border-slate-400 hover:shadow-sm cursor-pointer',
    badge: 'bg-emerald-100 text-emerald-800',
    label: 'Hadir',
  };
}

/**
 * Text tone for the day number inside a calendar cell.
 *
 * @param status - Attendance status shown in the cell.
 * @returns Tailwind classes for the day number.
 */
function dayNumberTone(status: StudentDailyStatus | undefined) {
  if (status === undefined) {
    return 'text-slate-400';
  }
  return status === 'alpa' ? 'text-rose-600 font-bold' : 'text-slate-700';
}

/**
 * Build the leading blank cells plus every day of the selected month.
 *
 * @param props - Year, month, recorded attendance and the weekday picker.
 * @returns Calendar cells in Monday-first order.
 */
function buildMonthCells(props: {
  year: number;
  month: number;
  dailyData: StudentDailyAttendance[];
  onPickDay: (record: StudentDailyAttendance) => void;
  labels: { unscheduled: string; unconfirmed: string; missing: string };
}) {
  const firstWeekday = new Date(props.year, props.month - 1, 1).getDay();
  const leadingBlanks = (firstWeekday + 6) % 7;
  const totalDays = new Date(props.year, props.month, 0).getDate();
  const cells: React.ReactNode[] = [];

  for (let blank = 0; blank < leadingBlanks; blank += 1) {
    cells.push(
      <div
        key={`blank-${blank}`}
        className="min-h-[74px] rounded-xl border border-slate-200/40 bg-slate-50/50 p-2 opacity-30"
      />,
    );
  }

  for (let day = 1; day <= totalDays; day += 1) {
    const date = `${props.year}-${String(props.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const record = props.dailyData.find((entry) => entry.tanggal === date);
    const statusTone = dayTone(record?.status);
    const tone = record?.is_locked ? statusTone : dayTone();
    const recordedLabel =
      record?.status === 'belum_tercatat' ? props.labels.missing : statusTone.label;
    let label = props.labels.unscheduled;
    if (record) {
      label = record.is_locked ? recordedLabel : `${recordedLabel} · ${props.labels.unconfirmed}`;
    }

    cells.push(
      <button
        key={day}
        type="button"
        disabled={record === undefined || record.is_locked || record.period_locked}
        aria-label={`Tanggal ${day}, ${label}`}
        onClick={() => {
          if (record !== undefined) {
            props.onPickDay(record);
          }
        }}
        className={`flex min-h-[74px] flex-col justify-between rounded-xl border p-2 text-left transition ${tone.cell}`}
      >
        <span className={`text-xs font-semibold ${dayNumberTone(record?.status)}`}>{day}</span>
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
  status: StudentAttendanceStatus;
  reason: string;
  notes: string;
  onStatusChange: (status: StudentAttendanceStatus) => void;
  onReasonChange: (reason: string) => void;
  onNotesChange: (notes: string) => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  return (
    <div className="absolute top-1/2 left-1/2 z-50 w-[390px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-300/90 bg-white p-4 text-left shadow-2xl sm:w-[430px]">
      <div className="relative z-10 mb-3 flex items-start justify-between border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
            <h3 className="text-sm font-bold tracking-tight text-slate-900">
              Koreksi Presensi — {props.dateLabel}
            </h3>
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-slate-500">
            {props.student.student_name} • ID: {props.student.student_id}
          </p>
        </div>
        <button
          onClick={props.onCancel}
          type="button"
          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Tutup Popover"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
      </div>

      <div className="mb-3.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold tracking-wider text-slate-700 uppercase">
            Pilih Status Baru
          </span>
          <span className="text-[10px] text-slate-500">
            Status asal:{' '}
            <strong className="font-semibold text-rose-600 uppercase">{props.originStatus}</strong>
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {ALL_STATUSES.map((option) => {
            const isChosen = props.status === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => {
                  props.onStatusChange(option);
                }}
                className={`flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-semibold transition-all ${
                  isChosen
                    ? 'bg-[#173F36] font-bold text-white shadow-sm ring-1 ring-[#173F36]'
                    : 'text-slate-600 hover:bg-white/80'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[option]}`} />
                {option.charAt(0).toUpperCase() + option.slice(1)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-3">
        <label
          htmlFor="correction-reason"
          className="mb-1 block text-[11px] font-bold tracking-wider text-slate-700 uppercase"
        >
          Alasan Koreksi Presensi
        </label>
        <select
          id="correction-reason"
          value={props.reason}
          onChange={(event) => {
            props.onReasonChange(event.target.value);
          }}
          className="w-full cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-[#173F36]/40 focus:outline-none"
        >
          {CORRECTION_REASONS.map((reason) => (
            <option key={reason}>{reason}</option>
          ))}
        </select>
      </div>

      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between">
          <label
            htmlFor="correction-notes"
            className="text-[11px] font-bold tracking-wider text-slate-700 uppercase"
          >
            Catatan / Keterangan
          </label>
          <span className="text-[10px] text-slate-400">Opsional</span>
        </div>
        <textarea
          id="correction-notes"
          rows={2}
          value={props.notes}
          onChange={(event) => {
            props.onNotesChange(event.target.value);
          }}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2 text-xs leading-relaxed font-normal text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#173F36]/40 focus:outline-none"
          placeholder="Tambahkan keterangan koreksi..."
        />
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2">
        <button
          onClick={props.onCancel}
          type="button"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-800"
        >
          Batal
        </button>
        <button
          disabled={props.saving}
          onClick={props.onSave}
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#173F36] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#12322b] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {props.saving ? 'Menyimpan...' : 'Simpan Koreksi'}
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
  dailyError: boolean;
  canVerify: boolean;
  verifying: boolean;
  editing: StudentDailyAttendance | null;
  status: StudentAttendanceStatus;
  reason: string;
  notes: string;
  onClose: () => void;
  onPickDay: (record: StudentDailyAttendance) => void;
  onStatusChange: (status: StudentAttendanceStatus) => void;
  onReasonChange: (reason: string) => void;
  onNotesChange: (notes: string) => void;
  onCancelCorrection: () => void;
  onSaveCorrection: () => void;
  savingCorrection: boolean;
  onVerify: () => void;
}) {
  const t = useTranslations('PresensiHistoriPage');
  const { student } = props;
  const initials = student.student_name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative my-8 flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex flex-col justify-between gap-4 bg-[#173F36] px-6 py-4 text-white md:flex-row md:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-[#E57373] text-lg font-bold text-white shadow-inner">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl leading-tight font-bold tracking-tight text-white">
                  {student.student_name}
                </h2>
                <span className="inline-flex items-center rounded bg-amber-400 px-2 py-0.5 text-xs font-semibold text-amber-950">
                  {student.total_alpa > 1 ? 'Perlu Perhatian' : 'Normal'}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-2 text-xs text-slate-300">
                <span>
                  ID Siswa: <strong className="font-medium text-white">{student.student_id}</strong>
                </span>
                <span>•</span>
                <span>Kelas {student.class_name}</span>
                <span>•</span>
                <span className="rounded bg-[#245248] px-2 py-0.5 text-[11px] font-medium text-white">
                  Bulan {props.month} • {props.year}
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <div className="flex items-center gap-1.5 rounded-lg border border-[#23584c] bg-[#102d27] p-1.5">
              <span className="rounded bg-white px-2 py-1 text-xs font-semibold text-slate-800 shadow-sm">
                Hadir: {student.total_hadir}
              </span>
              <span className="rounded bg-sky-200 px-2 py-1 text-xs font-semibold text-sky-900 shadow-sm">
                Izin: {student.total_izin}
              </span>
              <span className="rounded bg-yellow-200 px-2 py-1 text-xs font-semibold text-yellow-900 shadow-sm">
                Sakit: {student.total_sakit}
              </span>
              <span className="rounded bg-rose-300 px-2 py-1 text-xs font-semibold text-rose-950 shadow-sm">
                Alpa: {student.total_alpa}
              </span>
            </div>
            <button
              onClick={props.onClose}
              aria-label="Tutup Dialog"
              className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg bg-[#245248] text-slate-200 transition-colors hover:bg-[#2c6357] hover:text-white"
              type="button"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </header>

        <main className="relative max-h-[60vh] overflow-y-auto bg-slate-50/50 p-6">
          {props.isLoadingDaily && (
            <div className="py-12 text-center text-sm text-slate-500">
              Memuat kalender harian siswa...
            </div>
          )}
          {!props.isLoadingDaily && props.dailyError && (
            <p className="p-8 text-center text-sm text-error" role="alert">
              {t('history_load_failed')}
            </p>
          )}
          {!props.isLoadingDaily && !props.dailyError && (
            <div>
              <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <span>
                  {props.dailyData.length === 0
                    ? t('detail_no_daily')
                    : t('history_correction_scope')}
                </span>
              </div>

              <div className="mb-2 grid grid-cols-7 gap-2 text-center">
                {DAY_LABELS.map((label) => (
                  <div key={label} className="py-1 text-[11px] font-bold text-slate-600 uppercase">
                    {label}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2.5">
                {buildMonthCells({
                  year: props.year,
                  month: props.month,
                  dailyData: props.dailyData,
                  onPickDay: props.onPickDay,
                  labels: {
                    unscheduled: t('history_unscheduled'),
                    unconfirmed: t('history_unconfirmed'),
                    missing: t('legend_missing'),
                  },
                })}
              </div>
            </div>
          )}

          {props.editing !== null && (
            <CorrectionPopover
              dateLabel={props.editing.tanggal}
              student={student}
              originStatus={props.editing.status}
              status={props.status}
              reason={props.reason}
              notes={props.notes}
              onStatusChange={props.onStatusChange}
              onReasonChange={props.onReasonChange}
              onNotesChange={props.onNotesChange}
              onCancel={props.onCancelCorrection}
              onSave={props.onSaveCorrection}
              saving={props.savingCorrection}
            />
          )}
        </main>

        <footer className="flex items-center justify-between gap-4 border-t border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Status Rekap:</span>
            <span className="rounded-md bg-slate-100 px-2 py-1 font-mono font-medium">
              {student.status_kunci}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {props.canVerify &&
              student.status_kunci !== 'dikunci' &&
              student.id > 0 &&
              student.source_revision && (
                <button
                  disabled={
                    props.verifying ||
                    props.isLoadingDaily ||
                    props.dailyError ||
                    props.dailyData.some((record) => !record.is_locked)
                  }
                  onClick={props.onVerify}
                  className="rounded-lg bg-[#173F36] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#12322b]"
                  type="button"
                >
                  Verifikasi &amp; Kunci Rekap
                </button>
              )}
            <button
              onClick={props.onClose}
              className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-200"
              type="button"
            >
              Tutup
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
