'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import {
  MasterButton,
  MasterPageHeader,
  MasterSecondaryButton,
  MasterTableEmpty,
  MasterTableError,
  MasterTableLoading,
} from '@/components/master-data/MasterStitchPrimitives';
import {
  activateAcademicYear,
  createAcademicYear,
  deleteAcademicYear,
  loadMasterData,
  MASTER_DATA_QUERY_KEY,
  updateAcademicYear,
} from '@/services/masterDataApi';
import type { AcademicYearRecord, MasterData } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

type PeriodStatus = 'Aktif' | 'Mendatang' | 'Historis';
type StatusFilter = 'Semua' | PeriodStatus;

function isStatusFilter(value: string): value is StatusFilter {
  return value === 'Semua' || value === 'Aktif' || value === 'Mendatang' || value === 'Historis';
}

type PeriodRow = AcademicYearRecord & {
  status: PeriodStatus;
  classCount: number;
  studentCount: number;
  holidayCount: number;
};

function formatDate(iso: string) {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function periodStatus(record: AcademicYearRecord): PeriodStatus {
  if (record.is_active) {
    return 'Aktif';
  }
  const today = new Date().toISOString().slice(0, 10);
  if (record.tgl_selesai < today) {
    return 'Historis';
  }
  if (record.tgl_mulai > today) {
    return 'Mendatang';
  }
  return 'Historis';
}

function buildPeriods(data: MasterData | undefined): PeriodRow[] {
  if (!data) {
    return [];
  }
  return data.academic_years
    .map((record) => {
      const classes = data.classes.filter((item) => item.academic_year_id === record.id);
      const classIds = new Set(classes.map((item) => item.id));
      return {
        ...record,
        classCount: classes.length,
        studentCount: data.students.filter(
          (student) => student.is_active && classIds.has(student.class_id ?? 0),
        ).length,
        holidayCount: data.holidays.filter((holiday) => holiday.academic_year_id === record.id)
          .length,
        status: periodStatus(record),
      };
    })
    .toSorted((a, b) => b.tgl_mulai.localeCompare(a.tgl_mulai));
}

function semesterLabel(semester: string) {
  return semester === 'ganjil' ? 'Ganjil' : 'Genap';
}

function StatusPill(props: { status: PeriodStatus }) {
  if (props.status === 'Aktif') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-present px-3 py-1 font-caption text-caption font-semibold text-text-primary">
        <span className="h-1.5 w-1.5 rounded-full bg-pine-deep" />
        Aktif
      </span>
    );
  }
  if (props.status === 'Mendatang') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-permission px-3 py-1 font-caption text-caption text-text-primary">
        <MasterIcon className="text-[14px]" name="schedule" />
        Mendatang
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-3 py-1 font-caption text-caption text-on-surface-variant">
      <MasterIcon className="text-[14px]" name="history" />
      Historis
    </span>
  );
}

function periodTitle(record: AcademicYearRecord) {
  return `${record.nama} ${semesterLabel(record.semester)}`;
}

function PeriodCard(props: { row: PeriodRow }) {
  const { row } = props;
  if (row.status === 'Aktif') {
    return (
      <div className="flex flex-col justify-between gap-4 rounded-[20px] border-2 border-pine-deep bg-surface-card p-5 shadow-[0_8px_24px_rgba(23,63,54,0.05)] ring-2 ring-amber-gold/40">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-status-present px-2.5 py-1 font-caption text-caption font-semibold text-text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-pine-deep" />
              Aktif
            </span>
            <MasterIcon className="text-[18px] text-pine-deep" filled name="verified" />
          </div>
          <div className="pt-1 font-label-md text-label-md font-bold text-pine-deep">
            {periodTitle(row)}
          </div>
          <div className="font-caption text-caption text-text-muted">
            {formatDate(row.tgl_mulai)} — {formatDate(row.tgl_selesai)}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-border-subtle pt-3">
          <span className="font-caption text-caption font-semibold text-pine-deep">
            Sedang Berjalan
          </span>
          <span className="font-caption text-caption font-semibold text-amber-dark">
            {row.studentCount} Siswa
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-5 shadow-[0_8px_24px_rgba(23,63,54,0.05)] transition-colors hover:border-pine-deep/40">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 font-caption text-caption ${
              row.status === 'Mendatang'
                ? 'bg-status-permission text-text-primary'
                : 'bg-surface-container text-on-surface-variant'
            }`}
          >
            {row.status}
          </span>
          <MasterIcon
            className="text-[18px] text-text-muted"
            name={row.status === 'Mendatang' ? 'upcoming' : 'history'}
          />
        </div>
        <div className="pt-1 font-label-md text-label-md font-bold text-text-primary">
          {periodTitle(row)}
        </div>
        <div className="font-caption text-caption text-text-muted">
          {formatDate(row.tgl_mulai)} — {formatDate(row.tgl_selesai)}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-border-subtle pt-3">
        <span className="font-caption text-caption text-text-muted">
          {row.status === 'Mendatang' ? 'Siap Dikonfigurasi' : 'Arsip Terkunci'}
        </span>
        {row.status === 'Mendatang' ? (
          <span className="font-caption text-caption text-pine-deep">—</span>
        ) : (
          <MasterIcon className="text-[16px] text-text-muted" name="lock" />
        )}
      </div>
    </div>
  );
}

function ActivateDialog(props: {
  current: PeriodRow | undefined;
  target: PeriodRow;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <dialog
      aria-label="Aktifkan Tahun Ajaran"
      className="fixed inset-0 z-50 m-auto flex h-full w-full max-w-none items-center justify-center bg-transparent p-4"
      open
    >
      <button
        aria-label="Tutup dialog"
        className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
        onClick={props.onCancel}
        type="button"
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-[20px] border border-border-control bg-surface-card shadow-[0_16px_40px_rgba(17,24,22,0.12)]">
        <div className="flex items-start gap-4 px-6 pt-6 pb-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-gold bg-amber-surface text-amber-dark">
            <MasterIcon className="text-[26px]" filled name="warning" />
          </div>
          <div className="flex-1">
            <span className="font-eyebrow text-eyebrow tracking-wider text-amber-dark uppercase">
              KONFIRMASI PERUBAHAN PERIODE
            </span>
            <h2 className="font-headline-sm text-headline-sm text-text-primary">
              Aktifkan Tahun Ajaran?
            </h2>
          </div>
          <button
            aria-label="Tutup dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-text-muted hover:bg-surface-container hover:text-text-primary"
            onClick={props.onCancel}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>
        <div className="flex flex-col gap-4 px-6 pb-6">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Anda akan mengaktifkan periode{' '}
            <span className="font-semibold text-text-primary">
              {periodTitle(props.target)} ({formatDate(props.target.tgl_mulai)} —{' '}
              {formatDate(props.target.tgl_selesai)})
            </span>
            .{' '}
            {props.current
              ? `Periode aktif saat ini (${periodTitle(props.current)}) akan dinonaktifkan secara otomatis.`
              : 'Belum ada periode aktif yang akan dinonaktifkan.'}
          </p>
          <div className="overflow-hidden rounded-xl border border-border-subtle bg-canvas-base">
            <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-text-muted" />
              <span className="font-caption text-caption text-text-muted">
                Periode aktif saat ini
              </span>
            </div>
            <div className="px-4 py-3 font-label-md text-label-md font-semibold text-text-primary">
              {props.current
                ? `${periodTitle(props.current)} (${formatDate(props.current.tgl_mulai)} — ${formatDate(props.current.tgl_selesai)})`
                : 'Belum ada periode aktif'}
            </div>
            <div className="flex items-center gap-2 border-y border-border-subtle px-4 py-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-pine-deep" />
              <span className="font-caption text-caption text-text-muted">
                Periode yang akan diaktifkan
              </span>
            </div>
            <div className="px-4 py-3 font-label-md text-label-md font-semibold text-pine-deep">
              {periodTitle(props.target)} ({formatDate(props.target.tgl_mulai)} —{' '}
              {formatDate(props.target.tgl_selesai)})
            </div>
          </div>
          {props.error ? (
            <p className="font-caption text-caption text-error" role="alert">
              {props.error}
            </p>
          ) : null}
          <div className="flex justify-end gap-3">
            <button
              className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              onClick={props.onCancel}
              type="button"
            >
              Batal
            </button>
            <button
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-amber-gold px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-amber-hover disabled:opacity-50"
              disabled={props.saving}
              onClick={props.onConfirm}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="bolt" />
              {props.saving ? 'Mengaktifkan…' : 'Aktifkan Periode'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function YearDialog(props: {
  year?: AcademicYearRecord | null;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (input: {
    nama: string;
    semester: 'ganjil' | 'genap';
    tgl_mulai: string;
    tgl_selesai: string;
  }) => void;
}) {
  const editing = props.year !== null && props.year !== undefined;
  const [nama, setNama] = useState(props.year?.nama ?? '');
  const [semester, setSemester] = useState<'ganjil' | 'genap'>(
    props.year?.semester === 'genap' ? 'genap' : 'ganjil',
  );
  const [mulai, setMulai] = useState(props.year?.tgl_mulai ?? '');
  const [selesai, setSelesai] = useState(props.year?.tgl_selesai ?? '');
  const submitLabel = editing ? 'Simpan Perubahan' : 'Simpan Tahun Ajaran';
  return (
    <dialog
      aria-label={editing ? 'Edit Tahun Ajaran' : 'Tambah Tahun Ajaran'}
      className="fixed inset-0 z-50 m-auto flex h-full w-full max-w-none items-center justify-center bg-transparent p-4"
      open
    >
      <button
        aria-label="Tutup modal"
        className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
        onClick={props.onCancel}
        type="button"
      />
      <form
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-[20px] border border-border-control bg-surface-card shadow-[0_16px_40px_rgba(17,24,22,0.12)]"
        onSubmit={(event) => {
          event.preventDefault();
          props.onSubmit({
            nama: nama.trim(),
            semester,
            tgl_mulai: mulai,
            tgl_selesai: selesai,
          });
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
          <div>
            <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
              KONFIGURASI PERIODE
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
              {editing ? 'Edit Tahun Ajaran' : 'Tambah Tahun Ajaran'}
            </h2>
          </div>
          <button
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-text-muted hover:bg-pine-light hover:text-pine-deep"
            onClick={props.onCancel}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>
        <div className="space-y-4 px-6 py-5">
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Nama Tahun Ajaran
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setNama(event.currentTarget.value);
              }}
              placeholder="Contoh: 2025/2026"
              required
              value={nama}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-label-md text-label-md font-semibold text-text-primary">
                Semester
              </span>
              <select
                className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
                onChange={(event) => {
                  setSemester(event.currentTarget.value === 'genap' ? 'genap' : 'ganjil');
                }}
                value={semester}
              >
                <option value="ganjil">Ganjil</option>
                <option value="genap">Genap</option>
              </select>
            </label>
            <label className="block">
              <span className="font-label-md text-label-md font-semibold text-text-primary">
                Tanggal Mulai
              </span>
              <input
                className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
                onChange={(event) => {
                  setMulai(event.currentTarget.value);
                }}
                required
                type="date"
                value={mulai}
              />
            </label>
            <label className="block">
              <span className="font-label-md text-label-md font-semibold text-text-primary">
                Tanggal Selesai
              </span>
              <input
                className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
                onChange={(event) => {
                  setSelesai(event.currentTarget.value);
                }}
                required
                type="date"
                value={selesai}
              />
            </label>
          </div>
          {props.error ? (
            <p className="font-caption text-caption text-error" role="alert">
              {props.error}
            </p>
          ) : null}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-border-subtle px-6 py-4">
          <button
            className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
            onClick={props.onCancel}
            type="button"
          >
            Batal
          </button>
          <button
            className="h-11 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover disabled:opacity-50"
            disabled={props.saving}
            type="submit"
          >
            {props.saving ? 'Menyimpan…' : submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function PeriodArchiveTable(props: {
  rows: PeriodRow[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onDetail: (row: PeriodRow) => void;
  onActivate: (row: PeriodRow) => void;
  onEdit: (row: PeriodRow) => void;
  onDelete: (row: PeriodRow) => void;
}) {
  const [search, setSearch] = useState('');
  const [semester, setSemester] = useState<'Semua' | 'Ganjil' | 'Genap'>('Semua');
  const [status, setStatus] = useState<StatusFilter>('Semua');
  const query = search.trim().toLowerCase();
  const filtered = props.rows
    .filter(
      (row) =>
        query.length === 0 ||
        `${row.nama} ${semesterLabel(row.semester)}`.toLowerCase().includes(query),
    )
    .filter((row) => semester === 'Semua' || semesterLabel(row.semester) === semester)
    .filter((row) => status === 'Semua' || row.status === status);

  return (
    <section className="space-y-5 rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="relative w-full lg:w-72">
          <MasterIcon
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[20px] text-text-muted"
            name="search"
          />
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card pr-4 pl-10 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
            onChange={(event) => {
              setSearch(event.currentTarget.value);
            }}
            placeholder="Cari tahun ajaran..."
            type="text"
            value={search}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <fieldset
            aria-label="Filter Semester"
            className="flex items-center gap-1.5 rounded-full border border-border-subtle bg-canvas-base p-1"
          >
            {(['Semua', 'Ganjil', 'Genap'] as const).map((option) => (
              <button
                className={`rounded-full px-3.5 py-1.5 font-caption text-caption transition-all ${
                  semester === option
                    ? 'bg-pine-deep text-on-primary'
                    : 'text-text-muted hover:text-text-primary'
                }`}
                key={option}
                onClick={() => {
                  setSemester(option);
                }}
                type="button"
              >
                {option}
              </button>
            ))}
          </fieldset>
          <select
            aria-label="Filter Status"
            className="h-11 cursor-pointer rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            onChange={(event) => {
              const { value } = event.currentTarget;
              if (isStatusFilter(value)) {
                setStatus(value);
              }
            }}
            value={status}
          >
            <option value="Semua">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Historis">Historis</option>
            <option value="Mendatang">Mendatang</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border-subtle">
              {[
                'Tahun Ajaran',
                'Semester',
                'Rentang Tanggal',
                'Status',
                'Data Terkait',
                'Aksi',
              ].map((label) => (
                <th
                  className={`px-4 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase ${
                    label === 'Aksi' ? 'text-right' : ''
                  }`}
                  key={label}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle font-label-md text-label-md">
            {props.loading ? <MasterTableLoading columns={6} /> : null}
            {props.error ? (
              <MasterTableError
                columns={6}
                message="Data tahun ajaran gagal dimuat."
                onRetry={props.onRetry}
              />
            ) : null}
            {!props.loading && !props.error && filtered.length === 0 ? (
              <MasterTableEmpty columns={6} message="Belum ada tahun ajaran yang cocok." />
            ) : null}
            {!props.loading &&
              !props.error &&
              filtered.map((row) => (
                <tr className="transition-colors duration-150 hover:bg-canvas-base" key={row.id}>
                  <td className="px-4 py-4 font-semibold text-text-primary">{row.nama}</td>
                  <td className="px-4 py-4 text-text-primary">{semesterLabel(row.semester)}</td>
                  <td className="px-4 py-4 text-text-muted">
                    {formatDate(row.tgl_mulai)} — {formatDate(row.tgl_selesai)}
                  </td>
                  <td className="px-4 py-4">
                    <StatusPill status={row.status} />
                  </td>
                  <td className="px-4 py-4 text-text-muted">
                    {row.classCount > 0
                      ? `${row.classCount} Kelas • ${row.studentCount} Siswa`
                      : 'Belum ada rombel'}
                  </td>
                  <td className="space-x-2 px-4 py-4 text-right whitespace-nowrap">
                    <button
                      className="rounded-lg px-3 py-1.5 font-caption text-caption font-semibold text-pine-deep transition-colors hover:bg-pine-light"
                      onClick={() => {
                        props.onDetail(row);
                      }}
                      type="button"
                    >
                      Detail
                    </button>
                    <button
                      className="rounded-lg px-3 py-1.5 font-caption text-caption font-semibold text-pine-deep transition-colors hover:bg-pine-light"
                      onClick={() => {
                        props.onEdit(row);
                      }}
                      type="button"
                    >
                      Edit
                    </button>
                    {row.status === 'Aktif' ? null : (
                      <button
                        className="rounded-lg px-3 py-1.5 font-caption text-caption font-semibold text-error transition-colors hover:bg-error-container"
                        onClick={() => {
                          props.onDelete(row);
                        }}
                        type="button"
                      >
                        Hapus
                      </button>
                    )}
                    {row.status === 'Mendatang' ? (
                      <button
                        className="rounded-lg bg-amber-gold px-3 py-1.5 font-caption text-caption font-semibold text-pine-deep transition-colors hover:bg-amber-hover"
                        onClick={() => {
                          props.onActivate(row);
                        }}
                        type="button"
                      >
                        Aktifkan
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Stitch screens "Master Data Tahun Ajaran — Timeline & Arsip" (#19) and "Konfirmasi Aktivasi
 * Periode" (#15): active-period hero, chronological timeline, archive table, and confirmation.
 *
 * @returns The academic year workspace.
 */
export function MasterAcademicYearsWorkspace() {
  const [addOpen, setAddOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<AcademicYearRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PeriodRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [activating, setActivating] = useState<PeriodRow | null>(null);
  const [activateSaving, setActivateSaving] = useState(false);
  const [activateError, setActivateError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const inventory = useQuery({
    queryKey: [...MASTER_DATA_QUERY_KEY],
    queryFn: async () => await loadMasterData(),
    gcTime: 0,
    retry: false,
  });

  const periods = buildPeriods(inventory.data);
  const active = periods.find((row) => row.status === 'Aktif');
  const timeline = periods.toSorted((a, b) => a.tgl_mulai.localeCompare(b.tgl_mulai));

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 2800);
  };

  const closeYearDialog = () => {
    setAddOpen(false);
    setEditingYear(null);
    setFormError(null);
  };

  const submitYear = async (input: {
    nama: string;
    semester: 'ganjil' | 'genap';
    tgl_mulai: string;
    tgl_selesai: string;
  }) => {
    setSaving(true);
    setFormError(null);
    try {
      await (editingYear ? updateAcademicYear(editingYear.id, input) : createAcademicYear(input));
      await inventory.refetch();
      const message = editingYear
        ? 'Tahun ajaran berhasil diperbarui.'
        : 'Tahun ajaran baru berhasil ditambahkan.';
      closeYearDialog();
      notify(message);
    } catch (error) {
      if (error instanceof PresensiApiError && error.status === 409) {
        setFormError(
          'Tahun ajaran dengan nama dan semester tersebut sudah ada, atau rentang tanggal bertumpang tindih.',
        );
      } else {
        setFormError('Periksa isian, pilihan, dan tanggal.');
      }
    } finally {
      setSaving(false);
    }
  };

  const removeYear = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAcademicYear(deleteTarget.id);
      await inventory.refetch();
      setDeleteTarget(null);
      notify(`Tahun ajaran ${periodTitle(deleteTarget)} berhasil dihapus.`);
    } catch (error) {
      setDeleteError(
        error instanceof PresensiApiError && error.status === 409
          ? 'Tahun ajaran masih memiliki kelas atau sedang aktif sehingga tidak dapat dihapus.'
          : 'Tahun ajaran gagal dihapus.',
      );
    } finally {
      setDeleting(false);
    }
  };

  const confirmActivate = async () => {
    if (!activating) {
      return;
    }
    setActivateSaving(true);
    setActivateError(null);
    try {
      await activateAcademicYear(activating.id);
      await inventory.refetch();
      notify(`Periode ${periodTitle(activating)} berhasil diaktifkan.`);
      setActivating(null);
    } catch {
      setActivateError('Periode gagal diaktifkan. Periksa hak akses lalu coba lagi.');
    } finally {
      setActivateSaving(false);
    }
  };

  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-8">
        <MasterPageHeader
          actions={
            <MasterButton
              icon="add"
              onClick={() => {
                setAddOpen(true);
              }}
            >
              Tambah Tahun Ajaran
            </MasterButton>
          }
          eyebrow="MODUL AKADEMIK A-03 • KONFIGURASI PERIODE"
          subtitle="Kelola periode akademik, semester aktif, dan riwayat tahun ajaran sekolah."
          title="Tahun Ajaran & Semester"
        />

        {inventory.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-error/20 bg-error-container p-3">
            <p className="text-sm text-error" role="alert">
              Data tahun ajaran gagal dimuat.
            </p>
            <MasterSecondaryButton
              className="h-9 px-3"
              onClick={() => {
                void inventory.refetch();
              }}
            >
              Muat ulang
            </MasterSecondaryButton>
          </div>
        ) : null}

        {active ? (
          <section className="relative overflow-hidden rounded-[20px] bg-pine-deep p-6 text-on-primary shadow-[0_8px_24px_rgba(23,63,54,0.05)] md:p-8">
            <div className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-pine-hover/60" />
            <div className="pointer-events-none absolute right-12 -bottom-24 h-48 w-48 rounded-full border border-amber-gold/20" />
            <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full bg-amber-gold px-3 py-1 font-eyebrow text-eyebrow text-pine-deep">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-pine-deep" />
                  TAHUN AJARAN AKTIF
                </div>
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <h2 className="text-[32px] leading-[1.15] font-bold tracking-tight text-on-primary md:text-headline-xl">
                    {active.nama}
                  </h2>
                  <span className="font-headline-sm text-headline-sm text-amber-gold">
                    SEMESTER {semesterLabel(active.semester).toUpperCase()}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 font-body-md text-body-md text-on-primary/85">
                  <MasterIcon className="text-[20px] text-amber-gold" name="date_range" />
                  <span>
                    {formatDate(active.tgl_mulai)} — {formatDate(active.tgl_selesai)}
                  </span>
                </div>
              </div>
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-on-primary/10 bg-pine-hover/60 p-5 lg:col-span-5">
                <div className="font-eyebrow text-eyebrow text-on-primary-container">
                  RINGKASAN OPERASIONAL PERIODE
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-label-md text-label-md text-on-primary">
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-headline-sm text-amber-gold">
                      {active.classCount}
                    </span>
                    <span className="text-on-primary/80">Kelas Aktif</span>
                  </div>
                  <span className="text-on-primary-container">•</span>
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-headline-sm text-amber-gold">
                      {active.studentCount}
                    </span>
                    <span className="text-on-primary/80">Siswa Terdaftar</span>
                  </div>
                  <span className="text-on-primary-container">•</span>
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-headline-sm text-amber-gold">
                      {active.holidayCount}
                    </span>
                    <span className="text-on-primary/80">Hari Libur</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="rounded-[20px] border border-amber-gold bg-amber-surface p-6 font-body-md text-body-md text-amber-dark shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
            Belum ada tahun ajaran aktif. Tambahkan tahun ajaran lalu aktifkan salah satu periode.
          </section>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-headline-sm text-headline-sm text-text-primary">
              Linimasa Periode Akademik
            </h3>
            <span className="font-caption text-caption text-text-muted">Progresi Kronologis</span>
          </div>
          {timeline.length === 0 && !inventory.isPending ? (
            <p className="rounded-xl bg-canvas-base px-3 py-2.5 text-sm text-text-muted">
              Belum ada periode akademik.
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {timeline.map((row) => (
              <PeriodCard key={row.id} row={row} />
            ))}
          </div>
        </section>

        <PeriodArchiveTable
          error={inventory.isError}
          loading={inventory.isPending}
          onActivate={(row) => {
            setActivateError(null);
            setActivating(row);
          }}
          onDelete={(row) => {
            setDeleteError(null);
            setDeleteTarget(row);
          }}
          onDetail={(row) => {
            notify(`Membuka detail ${periodTitle(row)}`);
          }}
          onEdit={(row) => {
            setFormError(null);
            setEditingYear(row);
          }}
          onRetry={() => {
            void inventory.refetch();
          }}
          rows={periods}
        />
      </div>

      {addOpen || editingYear ? (
        <YearDialog
          error={formError}
          onCancel={closeYearDialog}
          onSubmit={(input) => {
            void submitYear(input);
          }}
          saving={saving}
          year={editingYear}
        />
      ) : null}

      {deleteTarget ? (
        <dialog
          aria-label={`Hapus ${periodTitle(deleteTarget)}`}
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
              Hapus Tahun Ajaran?
            </h2>
            <p className="mt-2 font-body-md text-body-md text-text-muted">
              {periodTitle(deleteTarget)} akan dihapus permanen dari daftar periode akademik.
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
                  void removeYear();
                }}
                type="button"
              >
                {deleting ? 'Menghapus…' : 'Hapus Tahun Ajaran'}
              </button>
            </div>
          </div>
        </dialog>
      ) : null}

      {activating ? (
        <ActivateDialog
          current={active}
          error={activateError}
          onCancel={() => {
            setActivating(null);
          }}
          onConfirm={() => {
            void confirmActivate();
          }}
          saving={activateSaving}
          target={activating}
        />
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
