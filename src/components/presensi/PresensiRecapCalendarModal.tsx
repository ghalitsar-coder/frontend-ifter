'use client';

import { useTranslations } from 'next-intl';
import type { StudentAttendanceStatus, StudentDailyAttendance, StudentDailyStatus, StudentRecap } from '@/types/recap';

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
function dayTone(status: StudentDailyStatus | undefined) {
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
        className='bg-slate-50/50 border border-slate-200/40 rounded-xl p-2 min-h-[74px] opacity-30'
      />,
    );
  }

  for (let day = 1; day <= totalDays; day += 1) {
    const date = `${props.year}-${String(props.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const record = props.dailyData.find((entry) => entry.tanggal === date);
    const statusTone = dayTone(record?.status);
    const tone = record?.is_locked ? statusTone : dayTone(undefined);
    const recordedLabel = record?.status === 'belum_tercatat' ? props.labels.missing : statusTone.label;
    const label = record === undefined
      ? props.labels.unscheduled
      : record.is_locked
        ? recordedLabel
        : `${recordedLabel} · ${props.labels.unconfirmed}`;

    cells.push(
      <button
        key={day}
        type='button'
        disabled={record === undefined || record.is_locked || record.period_locked}
        aria-label={`Tanggal ${day}, ${label}`}
        onClick={() => {
          if (record !== undefined) {
            props.onPickDay(record);
          }
        }}
        className={`border rounded-xl p-2 min-h-[74px] transition flex flex-col justify-between text-left ${tone.cell}`}
      >
        <span className={`text-xs font-semibold ${dayNumberTone(record?.status)}`}>{day}</span>
        <span className={`text-[10px] font-medium py-1 px-1 rounded text-center w-full ${tone.badge}`}>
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
    <div className='absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[390px] sm:w-[430px] bg-white rounded-2xl shadow-2xl border border-slate-300/90 text-left z-50 p-4'>
      <div className='flex items-start justify-between border-b border-slate-100 pb-3 mb-3 relative z-10'>
        <div>
          <div className='flex items-center gap-2'>
            <span className='w-2 h-2 rounded-full bg-amber-500 animate-pulse' />
            <h3 className='text-sm font-bold text-slate-900 tracking-tight'>
              Koreksi Presensi — {props.dateLabel}
            </h3>
          </div>
          <p className='text-[11px] text-slate-500 mt-0.5 font-medium'>
            {props.student.student_name} • ID: {props.student.student_id}
          </p>
        </div>
        <button
          onClick={props.onCancel}
          type='button'
          className='text-slate-400 hover:text-slate-700 p-1 rounded-md hover:bg-slate-100 transition-colors'
          aria-label='Tutup Popover'
        >
          <span className='material-symbols-outlined text-[16px]'>close</span>
        </button>
      </div>

      <div className='mb-3.5'>
        <div className='flex items-center justify-between mb-1.5'>
          <span className='text-[11px] font-bold text-slate-700 uppercase tracking-wider'>
            Pilih Status Baru
          </span>
          <span className='text-[10px] text-slate-500'>
            Status asal:{' '}
            <strong className='text-rose-600 font-semibold uppercase'>{props.originStatus}</strong>
          </span>
        </div>
        <div className='grid grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200'>
          {ALL_STATUSES.map((option) => {
            const isChosen = props.status === option;
            return (
              <button
                key={option}
                type='button'
                onClick={() => {
                  props.onStatusChange(option);
                }}
                className={`py-1.5 px-1 rounded-lg text-[10px] font-semibold transition-all flex flex-col items-center gap-1 ${
                  isChosen
                    ? 'bg-[#173F36] text-white shadow-sm ring-1 ring-[#173F36] font-bold'
                    : 'text-slate-600 hover:bg-white/80'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[option]}`} />
                {option.charAt(0).toUpperCase() + option.slice(1)}
              </button>
            );
          })}
        </div>
      </div>

      <div className='mb-3'>
        <label
          htmlFor='correction-reason'
          className='block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1'
        >
          Alasan Koreksi Presensi
        </label>
        <select
          id='correction-reason'
          value={props.reason}
          onChange={(event) => {
            props.onReasonChange(event.target.value);
          }}
          className='w-full text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#173F36]/40 cursor-pointer'
        >
          {CORRECTION_REASONS.map((reason) => (
            <option key={reason}>{reason}</option>
          ))}
        </select>
      </div>

      <div className='mb-3'>
        <div className='flex items-center justify-between mb-1'>
          <label
            htmlFor='correction-notes'
            className='text-[11px] font-bold text-slate-700 uppercase tracking-wider'
          >
            Catatan / Keterangan
          </label>
          <span className='text-[10px] text-slate-400'>Opsional</span>
        </div>
        <textarea
          id='correction-notes'
          rows={2}
          value={props.notes}
          onChange={(event) => {
            props.onNotesChange(event.target.value);
          }}
          className='w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#173F36]/40 leading-relaxed font-normal'
          placeholder='Tambahkan keterangan koreksi...'
        />
      </div>

      <div className='flex items-center justify-end gap-2 pt-2 border-t border-slate-100'>
        <button
          onClick={props.onCancel}
          type='button'
          className='px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition shadow-xs'
        >
          Batal
        </button>
        <button
          disabled={props.saving}
          onClick={props.onSave}
          type='button'
          className='px-3.5 py-1.5 text-xs font-semibold text-white bg-[#173F36] hover:bg-[#12322b] rounded-lg shadow-sm transition inline-flex items-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-60'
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
    <div className='fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto'>
      <div className='w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col my-8 relative'>
        <header className='bg-[#173F36] text-white px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4'>
          <div className='flex items-center gap-3.5'>
            <div className='w-12 h-12 rounded-full bg-[#E57373] text-white flex items-center justify-center font-bold text-lg shadow-inner flex-shrink-0'>
              {initials}
            </div>
            <div>
              <div className='flex items-center gap-2.5 flex-wrap'>
                <h2 className='text-xl font-bold tracking-tight text-white leading-tight'>
                  {student.student_name}
                </h2>
                <span className='inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-400 text-amber-950'>
                  {student.total_alpa > 1 ? 'Perlu Perhatian' : 'Normal'}
                </span>
              </div>
              <p className='text-xs text-slate-300 mt-1 flex items-center gap-2'>
                <span>
                  ID Siswa: <strong className='text-white font-medium'>{student.student_id}</strong>
                </span>
                <span>•</span>
                <span>Kelas {student.class_name}</span>
                <span>•</span>
                <span className='bg-[#245248] text-white px-2 py-0.5 rounded text-[11px] font-medium'>
                  Bulan {props.month} • {props.year}
                </span>
              </p>
            </div>
          </div>
          <div className='flex items-center gap-2 flex-wrap sm:flex-nowrap'>
            <div className='flex items-center gap-1.5 bg-[#102d27] p-1.5 rounded-lg border border-[#23584c]'>
              <span className='px-2 py-1 bg-white text-slate-800 text-xs font-semibold rounded shadow-sm'>
                Hadir: {student.total_hadir}
              </span>
              <span className='px-2 py-1 bg-sky-200 text-sky-900 text-xs font-semibold rounded shadow-sm'>
                Izin: {student.total_izin}
              </span>
              <span className='px-2 py-1 bg-yellow-200 text-yellow-900 text-xs font-semibold rounded shadow-sm'>
                Sakit: {student.total_sakit}
              </span>
              <span className='px-2 py-1 bg-rose-300 text-rose-950 text-xs font-semibold rounded shadow-sm'>
                Alpa: {student.total_alpa}
              </span>
            </div>
            <button
              onClick={props.onClose}
              aria-label='Tutup Dialog'
              className='w-9 h-9 rounded-lg bg-[#245248] hover:bg-[#2c6357] text-slate-200 hover:text-white flex items-center justify-center transition-colors ml-1'
              type='button'
            >
              <span className='material-symbols-outlined text-[20px]'>close</span>
            </button>
          </div>
        </header>

        <main className='p-6 bg-slate-50/50 max-h-[60vh] overflow-y-auto relative'>
          {props.isLoadingDaily ? (
            <div className='py-12 text-center text-slate-500 text-sm'>
              Memuat kalender harian siswa...
            </div>
          ) : props.dailyError ? (
            <p className='p-8 text-center text-sm text-error' role='alert'>{t('history_load_failed')}</p>
          ) : (
            <div>
              <div className='mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-900'>
                <span>{props.dailyData.length === 0 ? t('detail_no_daily') : t('history_correction_scope')}</span>
              </div>

              <div className='grid grid-cols-7 gap-2 mb-2 text-center'>
                {DAY_LABELS.map((label) => (
                  <div key={label} className='text-[11px] font-bold text-slate-600 uppercase py-1'>
                    {label}
                  </div>
                ))}
              </div>

              <div className='grid grid-cols-7 gap-2.5'>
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

        <footer className='px-6 py-4 bg-white border-t border-slate-200 flex items-center justify-between gap-4'>
          <div className='flex items-center gap-3 text-xs text-slate-600'>
            <span className='font-semibold text-slate-800'>Status Rekap:</span>
            <span className='px-2 py-1 bg-slate-100 rounded-md font-mono font-medium'>
              {student.status_kunci}
            </span>
          </div>
          <div className='flex items-center gap-2'>
            {props.canVerify && student.status_kunci !== 'dikunci' && student.id > 0 && student.source_revision && (
              <button
                disabled={props.verifying || props.isLoadingDaily || props.dailyError || props.dailyData.some((record) => !record.is_locked)}
                onClick={props.onVerify}
                className='px-4 py-2 text-xs font-semibold text-white bg-[#173F36] hover:bg-[#12322b] rounded-lg transition shadow-sm'
                type='button'
              >
                Verifikasi &amp; Kunci Rekap
              </button>
            )}
            <button
              onClick={props.onClose}
              className='px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition shadow-sm'
              type='button'
            >
              Tutup
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
