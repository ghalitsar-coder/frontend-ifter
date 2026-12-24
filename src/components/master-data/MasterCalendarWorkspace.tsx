'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import {
  MasterPageHeader,
  MasterTableError,
} from '@/components/master-data/MasterStitchPrimitives';
import { Link } from '@/libs/I18nNavigation';
import {
  createHoliday,
  deleteHoliday,
  loadMasterData,
  MASTER_DATA_QUERY_KEY,
  updateHoliday,
} from '@/services/masterDataApi';
import type { AcademicYearRecord, MasterHoliday } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';

type HolidayKind = 'nasional' | 'cuti_bersama' | 'sekolah';
type KindFilter = 'all' | HolidayKind;

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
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
];
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const KIND_LABEL: Record<HolidayKind, string> = {
  nasional: 'Nasional',
  cuti_bersama: 'Cuti Bersama',
  sekolah: 'Sekolah',
};

const KIND_BADGE: Record<HolidayKind, string> = {
  nasional: 'bg-status-permission text-text-primary',
  cuti_bersama: 'bg-status-sick text-text-primary',
  sekolah: 'bg-status-permission text-text-primary',
};

function isHolidayKind(value: string): value is HolidayKind {
  return value === 'nasional' || value === 'cuti_bersama' || value === 'sekolah';
}

function kindOf(holiday: MasterHoliday): HolidayKind {
  return isHolidayKind(holiday.jenis) ? holiday.jenis : 'sekolah';
}

function submitLabel(saving: boolean, editing: boolean) {
  if (saving) {
    return 'Menyimpan…';
  }
  return editing ? 'Simpan Perubahan' : 'Simpan Hari Libur';
}

function kindDescription(kind: HolidayKind) {
  if (kind === 'nasional') {
    return 'Hari libur resmi nasional';
  }
  if (kind === 'cuti_bersama') {
    return 'Cuti bersama ketetapan pemerintah';
  }
  return 'Libur khusus kebijakan sekolah';
}

function kindCellClass(kind: HolidayKind) {
  if (kind === 'cuti_bersama') {
    return 'bg-status-sick/70 border-amber-gold/40';
  }
  if (kind === 'sekolah') {
    return 'bg-status-permission/70 border-status-permission';
  }
  return 'bg-status-present/60 border-pine-deep/20';
}

function kindTextClass(kind: HolidayKind) {
  return kind === 'nasional' ? 'text-pine-deep' : 'text-text-muted';
}

function kindDateClass(kind: HolidayKind) {
  if (kind === 'nasional') {
    return 'bg-pine-light text-pine-deep';
  }
  if (kind === 'cuti_bersama') {
    return 'bg-status-sick/70 text-text-primary';
  }
  return 'bg-status-permission/60 text-text-primary';
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function isoDate(year: number, month: number, day: number) {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function parseIso(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  return { year: year ?? 1970, month: (month ?? 1) - 1, day: day ?? 1 };
}

function formatLong(iso: string) {
  const { year, month, day } = parseIso(iso);
  const weekday = new Date(Date.UTC(year, month, day)).getUTCDay();
  const names = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return `${day} ${MONTHS[month]} ${year} • ${names[weekday]}`;
}

function formatRange(record: AcademicYearRecord | undefined) {
  if (!record) {
    return '—';
  }
  const start = parseIso(record.tgl_mulai);
  const end = parseIso(record.tgl_selesai);
  return `${start.day} ${MONTHS_SHORT[start.month]} ${start.year} — ${end.day} ${MONTHS_SHORT[end.month]} ${end.year}`;
}

function monthCells(year: number, month: number) {
  const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const leading = (firstDay + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const prevDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: { iso: string; day: number; inMonth: boolean }[] = [];
  for (let index = 0; index < leading; index += 1) {
    const day = prevDays - leading + index + 1;
    const prevMonth = month === 0 ? 11 : month - 1;
    const prevYear = month === 0 ? year - 1 : year;
    cells.push({ iso: isoDate(prevYear, prevMonth, day), day, inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ iso: isoDate(year, month, day), day, inMonth: true });
  }
  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    const nextMonth = month === 11 ? 0 : month + 1;
    const nextYear = month === 11 ? year + 1 : year;
    cells.push({ iso: isoDate(nextYear, nextMonth, nextDay), day: nextDay, inMonth: false });
    nextDay += 1;
  }
  return cells;
}

function HolidayModal(props: {
  year: AcademicYearRecord | undefined;
  holiday: MasterHoliday | null;
  defaultDate: string | null;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: {
    academic_year_id: number;
    tanggal: string;
    keterangan: string;
    jenis: HolidayKind;
  }) => void;
}) {
  const editing = props.holiday;
  const [tanggal, setTanggal] = useState(editing?.tanggal ?? props.defaultDate ?? '');
  const [jenis, setJenis] = useState<HolidayKind>(editing ? kindOf(editing) : 'nasional');
  const [keterangan, setKeterangan] = useState(editing?.keterangan ?? '');
  return (
    <dialog
      aria-label={editing ? 'Edit Hari Libur' : 'Tambah Hari Libur'}
      className="fixed inset-0 z-50 m-auto flex h-full w-full max-w-none items-center justify-center bg-transparent p-4"
      open
    >
      <button
        aria-label="Tutup modal"
        className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
        onClick={props.onClose}
        type="button"
      />
      <form
        className="relative z-10 w-full max-w-xl overflow-hidden rounded-[20px] border border-border-control bg-surface-card shadow-[0_16px_40px_rgba(17,24,22,0.12)]"
        onSubmit={(event) => {
          event.preventDefault();
          if (props.year) {
            props.onSubmit({
              academic_year_id: props.year.id,
              tanggal,
              keterangan: keterangan.trim(),
              jenis,
            });
          }
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
          <div>
            <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
              KALENDER AKADEMIK •{' '}
              {props.year
                ? `${props.year.nama} ${props.year.semester.toUpperCase()}`
                : 'BELUM ADA PERIODE'}
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
              {editing ? 'Edit Hari Libur' : 'Tambah Hari Libur'}
            </h2>
          </div>
          <button
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-text-muted hover:bg-pine-light hover:text-pine-deep"
            onClick={props.onClose}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>
        <div className="flex flex-col gap-5 px-6 py-5">
          {props.year ? (
            <div className="flex items-center gap-3 rounded-xl border border-amber-gold bg-amber-surface px-4 py-3 text-amber-dark">
              <MasterIcon className="shrink-0 text-[20px]" name="event_note" />
              <p className="font-label-md text-label-md">
                Periode Aktif: {props.year.nama} — Semester{' '}
                {props.year.semester === 'ganjil' ? 'Ganjil' : 'Genap'} ({formatRange(props.year)})
              </p>
            </div>
          ) : null}
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Tanggal <span className="text-error">*</span>
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
              onChange={(event) => {
                setTanggal(event.currentTarget.value);
              }}
              required
              type="date"
              value={tanggal}
            />
            <span className="mt-1.5 block font-caption text-caption text-text-muted">
              Setiap tanggal hanya dapat memiliki satu catatan hari libur dalam satu tahun ajaran.
            </span>
          </label>
          <fieldset>
            <legend className="mb-2 font-label-md text-label-md font-semibold text-text-primary">
              Jenis Hari Libur <span className="text-error">*</span>
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {(['nasional', 'cuti_bersama', 'sekolah'] as const).map((option) => {
                const selected = jenis === option;
                return (
                  <button
                    className={`flex flex-col gap-1 rounded-xl p-3 text-left transition-all ${
                      selected
                        ? 'border-[1.5px] border-pine-deep bg-pine-light/60'
                        : 'border border-border-control bg-surface-card hover:bg-canvas-base'
                    }`}
                    key={option}
                    onClick={() => {
                      setJenis(option);
                    }}
                    type="button"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-label-md text-label-md font-semibold ${
                          selected ? 'text-pine-deep' : 'text-text-primary'
                        }`}
                      >
                        {KIND_LABEL[option]}
                      </span>
                      <span
                        className={`h-4 w-4 rounded-full ${
                          selected
                            ? 'border-[5px] border-pine-deep bg-surface-card'
                            : 'border-[1.5px] border-border-control bg-surface-card'
                        }`}
                      />
                    </div>
                    <span
                      className={`font-caption text-caption leading-snug ${
                        selected ? 'text-on-surface-variant' : 'text-text-muted'
                      }`}
                    >
                      {kindDescription(option)}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="block">
            <span className="flex items-center justify-between font-label-md text-label-md font-semibold text-text-primary">
              Keterangan <span className="text-error">*</span>
              <span className="font-caption text-caption font-normal text-text-muted">
                {keterangan.length} / 150 karakter
              </span>
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
              maxLength={150}
              onChange={(event) => {
                setKeterangan(event.currentTarget.value);
              }}
              placeholder="Contoh: Hari Raya Natal"
              required
              value={keterangan}
            />
          </label>
          {props.error ? (
            <p className="font-caption text-caption text-error" role="alert">
              {props.error}
            </p>
          ) : null}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-border-subtle bg-canvas-base px-6 py-4">
          <button
            className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
            onClick={props.onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover disabled:opacity-50"
            disabled={props.saving || !props.year}
            type="submit"
          >
            {submitLabel(props.saving, editing !== null)}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function cellDayClass(options: { holiday: boolean; inMonth: boolean; weekend: boolean }) {
  if (!options.inMonth) {
    return 'text-text-muted/50';
  }
  if (options.weekend) {
    return 'text-text-muted';
  }
  if (options.holiday) {
    return 'font-semibold text-text-primary';
  }
  return 'text-text-primary';
}

function CalendarGrid(props: {
  year: number;
  month: number;
  holidays: MasterHoliday[];
  selectedDate: string;
  onSelect: (iso: string) => void;
}) {
  const cells = monthCells(props.year, props.month);
  const holidayByDate = new Map(props.holidays.map((holiday) => [holiday.tanggal, holiday]));
  return (
    <div className="overflow-hidden rounded-xl border border-border-subtle">
      <div className="grid grid-cols-7 border-b border-border-subtle bg-canvas-base">
        {WEEKDAYS.map((day) => (
          <div
            className="py-2.5 text-center font-caption text-caption font-semibold text-text-muted"
            key={day}
          >
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 divide-x divide-y divide-border-subtle bg-surface-card">
        {cells.map((cell) => {
          const holiday = holidayByDate.get(cell.iso);
          const kind = holiday ? kindOf(holiday) : null;
          const dow = new Date(`${cell.iso}T00:00:00Z`).getUTCDay();
          const weekend = dow === 0 || dow === 6;
          const selected = props.selectedDate === cell.iso;
          return (
            <button
              className={`flex min-h-[92px] flex-col justify-between p-2 text-left transition-colors ${
                cell.inMonth ? 'hover:bg-canvas-base' : 'bg-surface-container-low/50'
              } ${selected ? 'ring-2 ring-pine-deep ring-inset' : ''}`}
              key={cell.iso}
              onClick={() => {
                props.onSelect(cell.iso);
              }}
              type="button"
            >
              <span
                className={`font-label-md text-label-md ${cellDayClass({ holiday: holiday !== undefined, inMonth: cell.inMonth, weekend })}`}
              >
                {cell.day}
              </span>
              {holiday && kind ? (
                <div
                  className={`mt-1 rounded-lg border px-2 py-1 ${kindCellClass(kind)}`}
                  title={holiday.keterangan}
                >
                  <p className="truncate font-caption text-caption font-medium text-pine-deep">
                    {holiday.keterangan}
                  </p>
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function HolidayListPanel(props: {
  year: AcademicYearRecord | undefined;
  holidays: MasterHoliday[];
  selectedDate: string;
  onSelect: (iso: string) => void;
  onAdd: (date: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<KindFilter>('all');
  const query = search.trim().toLowerCase();
  const visible = props.holidays
    .filter((holiday) => filter === 'all' || kindOf(holiday) === filter)
    .filter((holiday) => query.length === 0 || holiday.keterangan.toLowerCase().includes(query))
    .toSorted((a, b) => a.tanggal.localeCompare(b.tanggal));
  const counts = { nasional: 0, cuti_bersama: 0, sekolah: 0 };
  for (const holiday of props.holidays) {
    counts[kindOf(holiday)] += 1;
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-[20px] bg-pine-deep p-6 text-on-primary shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
        <span className="font-eyebrow text-eyebrow text-on-primary-container uppercase">
          {props.year
            ? `${props.year.nama} • SEMESTER ${props.year.semester.toUpperCase()}`
            : 'BELUM ADA PERIODE'}
        </span>
        <div className="flex items-baseline gap-2">
          <span className="font-headline-lg text-headline-lg font-extrabold text-amber-gold">
            {props.holidays.length}
          </span>
          <span className="font-body-md text-body-md font-semibold text-on-primary">
            Hari Libur Terdaftar
          </span>
        </div>
        <p className="pt-1 font-caption text-caption text-on-primary-container">
          {counts.nasional} Nasional • {counts.cuti_bersama} Cuti Bersama • {counts.sekolah} Sekolah
        </p>
      </div>

      <div className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
        <h3 className="font-label-md text-label-md font-bold text-text-primary">
          Daftar Hari Libur
        </h3>
        <div className="relative">
          <MasterIcon
            className="absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-text-muted"
            name="search"
          />
          <input
            className="h-10 w-full rounded-xl border border-border-control bg-surface-card pr-3 pl-9 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
            onChange={(event) => {
              setSearch(event.currentTarget.value);
            }}
            placeholder="Cari keterangan libur..."
            type="text"
            value={search}
          />
        </div>
        <fieldset className="flex flex-wrap items-center gap-1.5">
          {(['all', 'nasional', 'cuti_bersama', 'sekolah'] as const).map((option) => (
            <button
              className={`rounded-full px-3 py-1.5 font-caption text-caption font-medium transition-colors ${
                filter === option
                  ? 'bg-pine-deep text-on-primary'
                  : 'border border-border-subtle bg-canvas-base text-text-muted hover:bg-pine-light hover:text-pine-deep'
              }`}
              key={option}
              onClick={() => {
                setFilter(option);
              }}
              type="button"
            >
              {option === 'all' ? 'Semua' : KIND_LABEL[option]}
            </button>
          ))}
        </fieldset>
        <div className="flex flex-col divide-y divide-border-subtle">
          {visible.length === 0 ? (
            <p className="py-3 font-caption text-caption text-text-muted">
              Belum ada hari libur yang cocok.
            </p>
          ) : null}
          {visible.map((holiday) => {
            const { day, month } = parseIso(holiday.tanggal);
            const kind = kindOf(holiday);
            const selected = props.selectedDate === holiday.tanggal;
            return (
              <button
                aria-label={`Lihat detail ${holiday.keterangan}`}
                className={`flex items-center justify-between gap-3 py-3 text-left ${
                  selected ? 'rounded-lg bg-pine-light/60 px-2' : ''
                }`}
                key={holiday.id}
                onClick={() => {
                  props.onSelect(holiday.tanggal);
                }}
                type="button"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl ${kindDateClass(kind)}`}
                  >
                    <span className="font-caption text-caption leading-none font-bold">
                      {pad(day)}
                    </span>
                    <span className="font-caption text-[10px] uppercase">
                      {MONTHS_SHORT[month]}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-label-md text-label-md font-semibold text-text-primary">
                      {holiday.keterangan}
                    </p>
                    <span className={`font-caption text-caption ${kindTextClass(kind)}`}>
                      {KIND_LABEL[kind]}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Stitch screens "Kalender Akademik" (#25) and "Modal Tambah & Edit Hari Libur" (#22): academic
 * year selector, monthly holiday calendar, selected-date detail, summary card, and holiday list.
 * Holidays can be created, edited, and deleted for the selected academic year.
 *
 * @returns The academic calendar workspace.
 */
export function MasterCalendarWorkspace() {
  const [selectedYearId, setSelectedYearId] = useState<number | null>(null);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState<string | null>(null);
  const [editingHoliday, setEditingHoliday] = useState<MasterHoliday | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MasterHoliday | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const inventory = useQuery({
    queryKey: [...MASTER_DATA_QUERY_KEY],
    queryFn: async () => await loadMasterData(),
    gcTime: 0,
    retry: false,
  });
  const { data } = inventory;
  const years = data?.academic_years ?? [];
  const activeYear = years.find((year) => year.is_active) ?? years[0];
  const year = years.find((item) => item.id === selectedYearId) ?? activeYear;
  const holidays = (data?.holidays ?? []).filter(
    (holiday) => holiday.academic_year_id === year?.id,
  );
  const selectedHoliday = holidays.find((holiday) => holiday.tanggal === selectedDate);
  const selectedKind = selectedHoliday ? kindOf(selectedHoliday) : null;

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 2800);
  };

  const shiftMonth = (delta: number) => {
    setMonth((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  };

  const submitHoliday = async (input: {
    academic_year_id: number;
    tanggal: string;
    keterangan: string;
    jenis: HolidayKind;
  }) => {
    setSaving(true);
    setModalError(null);
    try {
      await (editingHoliday ? updateHoliday(editingHoliday.id, input) : createHoliday(input));
      await inventory.refetch();
      setModalOpen(false);
      setEditingHoliday(null);
      notify(editingHoliday ? 'Hari libur berhasil diperbarui.' : 'Hari libur berhasil disimpan.');
    } catch (error) {
      if (error instanceof PresensiApiError && error.code === 'period_locked') {
        setModalError('Periode presensi pada bulan ini sudah dikunci.');
      } else if (error instanceof PresensiApiError && error.status === 409) {
        setModalError('Tanggal tersebut sudah memiliki catatan hari libur.');
      } else {
        setModalError('Periksa tanggal, jenis, dan keterangan hari libur.');
      }
    } finally {
      setSaving(false);
    }
  };

  const removeHoliday = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteHoliday(deleteTarget.id);
      await inventory.refetch();
      setDeleteTarget(null);
      notify('Hari libur berhasil dihapus.');
    } catch (error) {
      if (error instanceof PresensiApiError && error.code === 'period_locked') {
        setDeleteError('Periode presensi pada bulan ini sudah dikunci.');
      } else {
        setDeleteError('Hari libur gagal dihapus. Coba muat ulang data.');
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-6">
        <MasterPageHeader
          actions={
            <>
              <div className="flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-3">
                <MasterIcon className="text-[18px] text-pine-deep" name="calendar_month" />
                <select
                  aria-label="Pilih Tahun Ajaran"
                  className="cursor-pointer border-none bg-transparent p-0 pr-6 font-label-md text-label-md font-semibold text-text-primary focus:outline-none"
                  onChange={(event) => {
                    setSelectedYearId(Number(event.currentTarget.value));
                  }}
                  value={year?.id ?? ''}
                >
                  {years.length === 0 ? <option value="">Belum ada tahun ajaran</option> : null}
                  {years.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nama} • Semester {item.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
                      {item.is_active ? ' (Aktif)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <span className="inline-flex h-11 items-center rounded-xl border border-border-subtle bg-pine-light/70 px-3.5 font-caption text-caption font-medium text-pine-deep">
                {formatRange(year)}
              </span>
              <button
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary transition-all duration-150 hover:-translate-y-[1px] hover:bg-pine-hover active:scale-[0.98] disabled:opacity-50"
                disabled={!year}
                onClick={() => {
                  setModalDate(null);
                  setEditingHoliday(null);
                  setModalError(null);
                  setModalOpen(true);
                }}
                type="button"
              >
                <MasterIcon className="text-[18px]" name="add" />
                <span>Tambah Hari Libur</span>
              </button>
              <Link
                className="inline-flex h-11 items-center gap-1 rounded-xl px-2 font-caption text-caption font-semibold text-pine-deep hover:underline"
                href="/dashboard/master-data/tahun-ajaran"
              >
                Kelola Tahun Ajaran →
              </Link>
            </>
          }
          eyebrow="MODUL AKADEMIK A-04 • MANAJEMEN HARI LIBUR"
          subtitle="Kelola hari libur nasional, cuti bersama, dan hari libur khusus sekolah dalam satu kalender akademik."
          title="Kalender Akademik"
        />

        {inventory.isError ? (
          <MasterTableError
            columns={1}
            message="Data kalender akademik gagal dimuat."
            onRetry={() => {
              void inventory.refetch();
            }}
          />
        ) : null}

        <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-5 rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <h2 className="font-headline-sm text-headline-sm font-bold text-text-primary">
                  {MONTHS[month.month]} {month.year}
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-border-control bg-surface-card px-3 font-caption text-caption text-text-primary hover:bg-canvas-base"
                    onClick={() => {
                      shiftMonth(-1);
                    }}
                    type="button"
                  >
                    <MasterIcon className="text-[16px]" name="chevron_left" />
                    <span>Sebelumnya</span>
                  </button>
                  <button
                    className="inline-flex h-9 items-center rounded-xl border border-border-control bg-pine-light/60 px-3 font-caption text-caption font-semibold text-pine-deep hover:bg-pine-light"
                    onClick={() => {
                      const now = new Date();
                      setMonth({ month: now.getMonth(), year: now.getFullYear() });
                    }}
                    type="button"
                  >
                    Hari Ini
                  </button>
                  <button
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-border-control bg-surface-card px-3 font-caption text-caption text-text-primary hover:bg-canvas-base"
                    onClick={() => {
                      shiftMonth(1);
                    }}
                    type="button"
                  >
                    <span>Berikutnya</span>
                    <MasterIcon className="text-[16px]" name="chevron_right" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-pine-deep" />
                  <span className="font-caption text-caption text-text-muted">Nasional</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-gold" />
                  <span className="font-caption text-caption text-text-muted">Cuti Bersama</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full border border-outline-variant bg-status-permission" />
                  <span className="font-caption text-caption text-text-muted">Sekolah</span>
                </div>
              </div>
            </div>

            <CalendarGrid
              holidays={holidays}
              month={month.month}
              onSelect={setSelectedDate}
              selectedDate={selectedDate}
              year={month.year}
            />
          </div>

          <div className="flex flex-col gap-5 lg:col-span-4">
            <div className="flex flex-col gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
              <div className="flex items-center justify-between">
                <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
                  DETAIL TANGGAL TERPILIH
                </span>
                <MasterIcon className="text-[18px] text-pine-deep" name="event_available" />
              </div>
              <h3 className="font-headline-sm text-headline-sm font-bold text-text-primary">
                {formatLong(selectedDate)}
              </h3>
              {selectedHoliday && selectedKind ? (
                <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-canvas-base p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-body-md text-body-md font-semibold text-text-primary">
                      {selectedHoliday.keterangan}
                    </p>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 font-caption text-caption font-medium ${KIND_BADGE[selectedKind]}`}
                    >
                      Libur {KIND_LABEL[selectedKind]}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-control bg-surface-card px-3.5 font-caption text-caption font-semibold text-pine-deep hover:bg-canvas-base"
                      onClick={() => {
                        setModalDate(selectedHoliday.tanggal);
                        setEditingHoliday(selectedHoliday);
                        setModalError(null);
                        setModalOpen(true);
                      }}
                      type="button"
                    >
                      <MasterIcon className="text-[15px]" name="edit" />
                      <span>Edit</span>
                    </button>
                    <button
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-error/30 bg-surface-card px-3.5 font-caption text-caption font-semibold text-error hover:bg-error-container"
                      onClick={() => {
                        setDeleteTarget(selectedHoliday);
                        setDeleteError(null);
                      }}
                      type="button"
                    >
                      <MasterIcon className="text-[15px]" name="delete" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-canvas-base p-4">
                  <p className="font-caption text-caption text-text-muted">
                    Tidak ada hari libur pada tanggal ini.
                  </p>
                  <button
                    className="inline-flex h-9 w-fit items-center gap-1.5 rounded-xl border border-border-control bg-surface-card px-3.5 font-caption text-caption font-semibold text-pine-deep hover:bg-canvas-base disabled:opacity-50"
                    disabled={!year}
                    onClick={() => {
                      setModalDate(selectedDate);
                      setEditingHoliday(null);
                      setModalError(null);
                      setModalOpen(true);
                    }}
                    type="button"
                  >
                    <MasterIcon className="text-[15px]" name="add" />
                    <span>Tandai Hari Libur</span>
                  </button>
                </div>
              )}
            </div>

            <HolidayListPanel
              holidays={holidays}
              onAdd={(date) => {
                setModalDate(date);
                setEditingHoliday(null);
                setModalError(null);
                setModalOpen(true);
              }}
              onSelect={(iso) => {
                setSelectedDate(iso);
                const parsed = parseIso(iso);
                setMonth({ month: parsed.month, year: parsed.year });
              }}
              selectedDate={selectedDate}
              year={year}
            />
          </div>
        </section>
      </div>

      {modalOpen ? (
        <HolidayModal
          defaultDate={modalDate}
          error={modalError}
          holiday={editingHoliday}
          onClose={() => {
            setModalOpen(false);
            setEditingHoliday(null);
          }}
          onSubmit={(input) => {
            void submitHoliday(input);
          }}
          saving={saving}
          year={year}
        />
      ) : null}

      {deleteTarget ? (
        <dialog
          aria-label={`Hapus ${deleteTarget.keterangan}`}
          className="fixed inset-0 z-50 m-auto flex h-full w-full max-w-none items-center justify-center bg-transparent p-4"
          open
        >
          <button
            aria-label="Tutup dialog"
            className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
            onClick={() => {
              setDeleteTarget(null);
            }}
            type="button"
          />
          <div className="relative z-10 w-full max-w-md rounded-[20px] border border-border-control bg-surface-card p-6 shadow-[0_16px_40px_rgba(17,24,22,0.12)]">
            <h2 className="font-headline-sm text-headline-sm font-bold text-text-primary">
              Hapus Hari Libur?
            </h2>
            <p className="mt-2 font-body-md text-body-md text-text-muted">
              {deleteTarget.keterangan} pada {formatLong(deleteTarget.tanggal)} akan dihapus dari
              kalender akademik.
            </p>
            {deleteError ? (
              <p className="mt-3 font-caption text-caption text-error" role="alert">
                {deleteError}
              </p>
            ) : null}
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
                onClick={() => {
                  setDeleteTarget(null);
                }}
                type="button"
              >
                Batal
              </button>
              <button
                className="h-11 rounded-xl bg-error px-5 font-label-md text-label-md font-semibold text-on-error hover:opacity-90 disabled:opacity-50"
                disabled={deleting}
                onClick={() => {
                  void removeHoliday();
                }}
                type="button"
              >
                {deleting ? 'Menghapus…' : 'Hapus Hari Libur'}
              </button>
            </div>
          </div>
        </dialog>
      ) : null}

      {toast ? (
        <output className="fixed right-6 bottom-6 z-50 flex items-center gap-3 rounded-xl bg-pine-deep px-4 py-3 font-label-md text-label-md text-on-primary shadow-lg">
          <MasterIcon className="text-[20px] text-amber-gold" name="info" />
          <span>{toast}</span>
        </output>
      ) : null}
    </div>
  );
}
