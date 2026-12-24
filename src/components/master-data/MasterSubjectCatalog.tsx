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
import { Link } from '@/libs/I18nNavigation';
import {
  createSubject,
  loadMasterData,
  MASTER_DATA_QUERY_KEY,
  updateSubject,
} from '@/services/masterDataApi';
import type { MasterData, MasterSubject } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';
import { buildCsv, downloadCsv } from '@/utils/csv';

type StatusFilter = 'all' | 'Aktif' | 'Nonaktif';
type SortOrder = 'name' | 'code' | 'coverage';

function isSortOrder(value: string): value is SortOrder {
  return value === 'name' || value === 'code' || value === 'coverage';
}

const PAGE_SIZE = 7;

/**
 * Count how many classes and teachers a subject is assigned to.
 *
 * @param data - Master-data inventory.
 * @param subject - Subject to inspect.
 * @returns Class count and distinct teacher count for the subject.
 */
function subjectCoverage(data: MasterData | undefined, subject: MasterSubject) {
  const classIds = new Set<number>();
  const teacherIds = new Set<number>();
  for (const item of data?.assignments ?? []) {
    if (item.subject_id === subject.id) {
      classIds.add(item.class_id);
      teacherIds.add(item.teacher_id);
    }
  }
  return { classCount: classIds.size, teacherCount: teacherIds.size };
}

function subjectCsv(data: MasterData) {
  const header = ['KODE', 'NAMA MATA PELAJARAN', 'STATUS', 'CAKUPAN KELAS', 'GURU PENGAMPU'];
  const rows = data.subjects.map((subject) => {
    const coverage = subjectCoverage(data, subject);
    return [
      subject.kode,
      subject.nama,
      subject.is_active ? 'Aktif' : 'Nonaktif',
      `${coverage.classCount} Kelas`,
      `${coverage.teacherCount} Guru`,
    ];
  });
  return buildCsv([header, ...rows]);
}

function StatusPill(props: { status: 'Aktif' | 'Nonaktif' }) {
  if (props.status === 'Aktif') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-present px-3 py-1 font-caption text-caption font-medium text-text-primary">
        <span className="h-1.5 w-1.5 rounded-full bg-pine-deep" />
        Aktif
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-3 py-1 font-caption text-caption font-medium text-text-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-outline" />
      Nonaktif
    </span>
  );
}

function SubjectRow(props: {
  data: MasterData;
  subject: MasterSubject;
  onDetail: (subject: MasterSubject) => void;
}) {
  const coverage = subjectCoverage(props.data, props.subject);
  return (
    <tr className="transition-colors duration-150 hover:bg-canvas-base">
      <td className="px-6 py-4">
        <span className="inline-block rounded-lg bg-surface-container px-2.5 py-1 font-caption font-mono text-caption font-semibold text-pine-deep">
          {props.subject.kode}
        </span>
      </td>
      <td className="px-6 py-4 font-label-md text-label-md font-semibold text-text-primary">
        {props.subject.nama}
      </td>
      <td className="px-6 py-4">
        <StatusPill status={props.subject.is_active ? 'Aktif' : 'Nonaktif'} />
      </td>
      <td
        className={`px-6 py-4 font-label-md text-label-md tabular-nums ${
          coverage.classCount > 0 ? 'text-text-primary' : 'font-medium text-amber-dark'
        }`}
      >
        {coverage.classCount > 0 ? `${coverage.classCount} Kelas` : 'Belum Ada Kelas'}
      </td>
      <td className="px-6 py-4 font-label-md text-label-md text-text-muted tabular-nums">
        {coverage.teacherCount} Guru
      </td>
      <td className="px-6 py-4 text-right">
        <div className="inline-flex items-center gap-2">
          <button
            aria-label={`Detail dan penugasan ${props.subject.nama}`}
            className="rounded-lg border border-border-control bg-surface-card px-3 py-1.5 font-caption text-caption font-semibold text-pine-deep transition-colors hover:bg-pine-light"
            onClick={() => {
              props.onDetail(props.subject);
            }}
            type="button"
          >
            Detail &amp; Penugasan
          </button>
        </div>
      </td>
    </tr>
  );
}

function SubjectFormModal(props: {
  open: boolean;
  subject?: MasterSubject | null;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: { kode: string; nama: string; is_active: boolean }) => void;
}) {
  const [kode, setKode] = useState(props.subject?.kode ?? '');
  const [nama, setNama] = useState(props.subject?.nama ?? '');
  const [isActive, setIsActive] = useState(props.subject?.is_active ?? true);
  if (!props.open) {
    return null;
  }
  const editing = props.subject !== null && props.subject !== undefined;
  const submitLabel = editing ? 'Simpan Perubahan' : 'Simpan';
  return (
    <dialog
      aria-label={editing ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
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
        className="relative z-10 w-full max-w-md overflow-hidden rounded-[20px] border border-border-control bg-surface-card shadow-[0_16px_40px_rgba(17,24,22,0.12)]"
        onSubmit={(event) => {
          event.preventDefault();
          props.onSubmit({ kode: kode.trim(), nama: nama.trim(), is_active: isActive });
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
          <div>
            <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
              KATALOG MATA PELAJARAN
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
              {editing ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
            </h2>
          </div>
          <button
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-pine-light hover:text-pine-deep"
            onClick={props.onClose}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>
        <div className="space-y-4 px-6 py-5">
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Kode Mata Pelajaran
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setKode(event.currentTarget.value);
              }}
              placeholder="Contoh: MTK-01"
              required
              value={kode}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Nama Mata Pelajaran
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
              maxLength={100}
              onChange={(event) => {
                setNama(event.currentTarget.value);
              }}
              placeholder="Contoh: Matematika"
              required
              value={nama}
            />
          </label>
          {editing ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas-base px-4 py-3">
              <span>
                <span className="block font-label-md text-label-md font-semibold text-text-primary">
                  Status Mata Pelajaran
                </span>
                <span className="font-caption text-caption text-text-muted">
                  Nonaktifkan agar tidak dipilih pada penugasan baru.
                </span>
              </span>
              <input
                aria-label="Status mata pelajaran aktif"
                checked={isActive}
                className="h-4 w-4 cursor-pointer rounded border-border-control accent-pine-deep"
                onChange={(event) => {
                  setIsActive(event.currentTarget.checked);
                }}
                type="checkbox"
              />
            </div>
          ) : null}
          {props.error ? (
            <p className="font-caption text-caption text-error" role="alert">
              {props.error}
            </p>
          ) : null}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-border-subtle px-6 py-4">
          <button
            className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
            onClick={props.onClose}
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

function matchesStatus(subject: MasterSubject, filter: StatusFilter) {
  if (filter === 'Aktif') {
    return subject.is_active;
  }
  if (filter === 'Nonaktif') {
    return !subject.is_active;
  }
  return true;
}

function isSessionError(error: unknown) {
  return error instanceof PresensiApiError && (error.status === 401 || error.status === 403);
}

function subjectErrorMessage(error: unknown) {
  if (error instanceof PresensiApiError && error.status === 409) {
    return 'Kode mata pelajaran sudah digunakan.';
  }
  if (error instanceof PresensiApiError && error.status === 401) {
    return 'Sesi atau hak akses tidak berlaku. Masuk kembali sebagai admin.';
  }
  return 'Periksa isian kode dan nama mata pelajaran.';
}

function filterSubjects(options: {
  data: MasterData | undefined;
  subjects: MasterSubject[];
  query: string;
  filter: StatusFilter;
  sort: SortOrder;
}) {
  const normalized = options.query.trim().toLowerCase();
  return options.subjects
    .filter((subject) => matchesStatus(subject, options.filter))
    .filter(
      (subject) =>
        normalized.length === 0 ||
        `${subject.kode} ${subject.nama}`.toLowerCase().includes(normalized),
    )
    .toSorted((a, b) => {
      if (options.sort === 'code') {
        return a.kode.localeCompare(b.kode);
      }
      if (options.sort === 'coverage') {
        return (
          subjectCoverage(options.data, b).classCount - subjectCoverage(options.data, a).classCount
        );
      }
      return a.nama.localeCompare(b.nama);
    });
}

function SubjectDetailDrawer(props: {
  data: MasterData | undefined;
  detail: MasterSubject;
  updating: boolean;
  actionError: string | null;
  onClose: () => void;
  onEdit: () => void;
  onToggleActive: () => void;
}) {
  const assignments = (props.data?.assignments ?? []).filter(
    (item) => item.subject_id === props.detail.id,
  );
  return (
    <dialog
      aria-label={`Detail ${props.detail.nama}`}
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none justify-end bg-transparent p-0"
      open
    >
      <button
        aria-label="Tutup panel"
        className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
        onClick={props.onClose}
        type="button"
      />
      <div className="relative z-10 flex h-full w-full max-w-md flex-col overflow-hidden border-l border-border-subtle bg-surface-card shadow-[-8px_0_24px_rgba(23,63,54,0.08)]">
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
          <div>
            <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
              DETAIL MATA PELAJARAN
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
              {props.detail.nama}
            </h2>
            <p className="mt-1 flex items-center gap-2 font-caption text-caption text-text-muted">
              <span>{props.detail.kode}</span>
              <StatusPill status={props.detail.is_active ? 'Aktif' : 'Nonaktif'} />
              {props.detail.is_shared ? (
                <span className="rounded bg-surface-container px-1.5 py-0.5">Mapel bersama</span>
              ) : null}
            </p>
          </div>
          <button
            aria-label="Tutup panel"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-control bg-surface-card text-text-muted hover:bg-canvas-base hover:text-text-primary"
            onClick={props.onClose}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="space-y-3">
            {assignments.map((item) => {
              const className =
                props.data?.classes.find((klass) => klass.id === item.class_id)?.nama_kelas ??
                `Kelas #${item.class_id}`;
              const teacherName =
                props.data?.staff.find((staff) => staff.id === item.teacher_id)?.nama ??
                `Guru #${item.teacher_id}`;
              return (
                <div
                  className="rounded-xl border border-border-subtle bg-canvas-base px-4 py-3"
                  key={item.id}
                >
                  <p className="font-label-md text-label-md font-semibold text-text-primary">
                    {className}
                  </p>
                  <p className="font-caption text-caption text-text-muted">{teacherName}</p>
                </div>
              );
            })}
            {assignments.length === 0 ? (
              <p className="font-caption text-caption text-text-muted">
                Belum ada penugasan kelas untuk mata pelajaran ini.
              </p>
            ) : null}
          </div>
          {props.actionError ? (
            <p className="mt-3 font-caption text-caption text-error" role="alert">
              {props.actionError}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-3 border-t border-border-subtle px-6 py-4">
          {props.detail.is_shared ? (
            <p className="font-caption text-caption text-text-muted">
              Mata pelajaran bersama hanya dapat diubah oleh pengelola sistem.
            </p>
          ) : (
            <div className="flex items-center gap-3">
              <button
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base disabled:opacity-50"
                disabled={props.updating}
                onClick={props.onEdit}
                type="button"
              >
                <MasterIcon className="text-[18px]" name="edit" />
                Edit
              </button>
              <button
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-error/30 bg-surface-card px-4 font-label-md text-label-md font-semibold text-error hover:bg-error-container disabled:opacity-50"
                disabled={props.updating}
                onClick={props.onToggleActive}
                type="button"
              >
                <MasterIcon
                  className="text-[18px]"
                  name={props.detail.is_active ? 'block' : 'check_circle'}
                />
                {props.detail.is_active ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <Link
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              href="/dashboard/master-data/guru-pegawai"
            >
              Kelola Penugasan Guru
              <MasterIcon className="text-[16px]" name="arrow_forward" />
            </Link>
            <button
              className="h-11 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
              onClick={props.onClose}
              type="button"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

/**
 * Stitch screen "Attendly — Master Data Mata Pelajaran (Katalog)": editorial header, three
 * asymmetric stat cards, and a searchable/filterable subject table wired to master-data.
 *
 * @returns The subject catalog workspace.
 */
export function MasterSubjectCatalog() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortOrder>('name');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<MasterSubject | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editSubject, setEditSubject] = useState<MasterSubject | null>(null);
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const inventory = useQuery({
    queryKey: [...MASTER_DATA_QUERY_KEY],
    queryFn: async () => await loadMasterData(),
    gcTime: 0,
    retry: false,
  });

  const { data } = inventory;
  const subjects = data?.subjects ?? [];
  const activeCount = subjects.filter((subject) => subject.is_active).length;
  const inactiveCount = subjects.length - activeCount;
  const assignedSubjects = subjects.filter(
    (subject) => subjectCoverage(data, subject).classCount > 0,
  ).length;
  const coveragePercent =
    subjects.length === 0 ? 0 : Math.round((assignedSubjects / subjects.length) * 100);
  const unassigned = subjects.filter((subject) => subjectCoverage(data, subject).classCount === 0);

  const filtered = filterSubjects({ data, filter, query: search, sort, subjects });
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const sessionError = isSessionError(inventory.error);

  const closeSubjectModal = () => {
    setAddOpen(false);
    setEditSubject(null);
    setAddError(null);
  };
  const submitSubject = async (input: { kode: string; nama: string; is_active: boolean }) => {
    setSaving(true);
    setAddError(null);
    try {
      if (editSubject) {
        const updated = await updateSubject(editSubject.id, input);
        await inventory.refetch();
        setDetail((current) => (current?.id === updated.id ? updated : current));
      } else {
        await createSubject({ kode: input.kode, nama: input.nama });
        await inventory.refetch();
      }
      closeSubjectModal();
    } catch (error) {
      setAddError(subjectErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };
  const toggleSubject = async (subject: MasterSubject) => {
    setUpdating(true);
    setActionError(null);
    try {
      const updated = await updateSubject(subject.id, {
        kode: subject.kode,
        nama: subject.nama,
        is_active: !subject.is_active,
      });
      await inventory.refetch();
      setDetail(updated);
    } catch {
      setActionError('Status mata pelajaran gagal diperbarui.');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-8">
        <MasterPageHeader
          actions={
            <>
              <MasterSecondaryButton
                icon="download"
                onClick={() => {
                  if (data) {
                    downloadCsv(subjectCsv(data), 'Katalog_Mata_Pelajaran.csv');
                  }
                }}
              >
                Export Katalog (.xlsx)
              </MasterSecondaryButton>
              <MasterButton
                icon="add"
                onClick={() => {
                  setAddOpen(true);
                }}
              >
                Tambah Mata Pelajaran
              </MasterButton>
            </>
          }
          eyebrow="Akademik"
          eyebrowTone="pine"
          subtitle="Kelola katalog mata pelajaran sekolah, status keaktifan, serta pantau cakupan penugasan guru pada setiap rombongan belajar."
          title="Master Data Mata Pelajaran"
        />

        {inventory.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-error/20 bg-error-container p-3">
            <p className="text-sm text-error" role="alert">
              {sessionError
                ? 'Sesi atau hak akses tidak berlaku. Masuk kembali sebagai admin.'
                : 'Data mata pelajaran gagal dimuat.'}
            </p>
            <button
              className="rounded-lg border border-border-control px-2.5 py-1 text-caption font-semibold text-pine-deep hover:bg-pine-light"
              onClick={() => {
                void inventory.refetch();
              }}
              type="button"
            >
              Muat ulang
            </button>
          </div>
        ) : null}

        <section className="grid grid-cols-12 items-stretch gap-5">
          <div className="col-span-12 flex flex-col justify-between rounded-[20px] bg-pine-deep p-6 text-on-primary shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-4">
            <div className="flex items-center justify-between">
              <span className="font-eyebrow text-eyebrow tracking-wider text-on-primary-container uppercase">
                TOTAL MATA PELAJARAN
              </span>
              <MasterIcon className="text-[20px] text-amber-gold" name="menu_book" />
            </div>
            <div className="my-4">
              <span className="font-display-hero text-display-hero leading-none text-on-primary tabular-nums">
                {inventory.isPending ? '…' : subjects.length}
              </span>
            </div>
            <div className="flex items-center gap-2 border-t border-on-primary-fixed-variant pt-3">
              <span className="h-2 w-2 rounded-full bg-amber-gold" />
              <span className="font-label-md text-label-md text-primary-fixed">
                {activeCount} Aktif • {inactiveCount} Nonaktif
              </span>
            </div>
          </div>

          <div className="col-span-12 flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
                CAKUPAN PENUGASAN ROMBEL
              </span>
              <span className="rounded-full bg-pine-light px-2.5 py-0.5 font-caption text-caption font-semibold text-pine-deep">
                {coveragePercent}%
              </span>
            </div>
            <div className="my-4 flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <span className="font-headline-sm text-headline-sm text-text-primary tabular-nums">
                  {assignedSubjects} / {subjects.length} Mapel Terhubung
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className="h-full rounded-full bg-pine-deep"
                  style={{ width: `${coveragePercent}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-text-muted">
              <MasterIcon className="text-[16px]" name="hub" />
              <span className="font-caption text-caption">
                Berdasarkan relasi class_subjects aktif
              </span>
            </div>
          </div>

          <div className="col-span-12 flex flex-col justify-between rounded-[20px] border border-amber-gold bg-amber-surface p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-3">
            <div className="flex items-center gap-2 text-amber-dark">
              <MasterIcon className="text-[18px]" filled name="warning" />
              <span className="font-eyebrow text-eyebrow tracking-wider uppercase">
                PERLU PERHATIAN
              </span>
            </div>
            <div className="my-3 flex flex-col gap-1">
              <span className="font-headline-sm text-headline-sm text-text-primary">
                {unassigned.length} Mapel Belum Ditugaskan
              </span>
              {unassigned[0] ? (
                <span className="font-caption text-caption font-medium text-amber-dark">
                  {unassigned[0].nama} • {unassigned[0].kode}
                </span>
              ) : null}
            </div>
            <button
              className="inline-flex items-center gap-1 self-start font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:text-pine-hover"
              onClick={() => {
                if (unassigned[0]) {
                  setDetail(unassigned[0]);
                }
              }}
              type="button"
            >
              Tugaskan Sekarang →
            </button>
          </div>
        </section>

        <section
          className="flex flex-col overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card shadow-[0_8px_24px_rgba(23,63,54,0.05)]"
          id="subject-catalog"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-border-subtle p-5 md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-72">
                <MasterIcon
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-text-muted"
                  name="search"
                />
                <input
                  className="h-11 w-full rounded-xl border border-border-control bg-surface-card pr-3 pl-10 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
                  onChange={(event) => {
                    setSearch(event.currentTarget.value);
                    setPage(1);
                  }}
                  placeholder="Cari kode atau nama mata pelajaran..."
                  type="text"
                  value={search}
                />
              </div>
              <fieldset
                aria-label="Filter Status"
                className="inline-flex rounded-xl border border-border-subtle bg-canvas-base p-1"
              >
                {(['all', 'Aktif', 'Nonaktif'] as const).map((option) => (
                  <button
                    className={`rounded-lg px-3.5 py-1.5 font-caption text-caption transition-all ${
                      filter === option
                        ? 'bg-pine-deep font-semibold text-on-primary'
                        : 'font-medium text-text-muted hover:text-text-primary'
                    }`}
                    key={option}
                    onClick={() => {
                      setFilter(option);
                      setPage(1);
                    }}
                    type="button"
                  >
                    {option === 'all' ? 'Semua' : option}
                  </button>
                ))}
              </fieldset>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Urutkan"
                className="h-11 rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
                onChange={(event) => {
                  const { value } = event.currentTarget;
                  if (isSortOrder(value)) {
                    setSort(value);
                  }
                  setPage(1);
                }}
                value={sort}
              >
                <option value="name">Urutkan: Nama A–Z</option>
                <option value="code">Urutkan: Kode Mapel</option>
                <option value="coverage">Urutkan: Cakupan Kelas</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-canvas-base/60">
                  <th className="px-6 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
                    KODE
                  </th>
                  <th className="px-6 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
                    NAMA MATA PELAJARAN
                  </th>
                  <th className="px-6 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
                    STATUS
                  </th>
                  <th className="px-6 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
                    CAKUPAN KELAS
                  </th>
                  <th className="px-6 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
                    GURU PENGAMPU
                  </th>
                  <th className="px-6 py-3.5 text-right font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
                    AKSI
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {inventory.isPending ? <MasterTableLoading columns={6} /> : null}
                {inventory.isError && data === undefined ? (
                  <MasterTableError
                    columns={6}
                    message="Data mata pelajaran gagal dimuat."
                    onRetry={() => {
                      void inventory.refetch();
                    }}
                  />
                ) : null}
                {data && pageRows.length === 0 ? (
                  <MasterTableEmpty columns={6} message="Belum ada mata pelajaran yang cocok." />
                ) : null}
                {data && pageRows.length > 0
                  ? pageRows.map((subject) => (
                      <SubjectRow
                        data={data}
                        key={subject.id}
                        onDetail={setDetail}
                        subject={subject}
                      />
                    ))
                  : null}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-border-subtle bg-surface-card px-6 py-4">
            <span className="font-caption text-caption text-text-muted">
              Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} mata
              pelajaran
            </span>
            <div className="flex items-center gap-1.5">
              <button
                aria-label="Sebelumnya"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-control text-text-muted hover:bg-canvas-base disabled:opacity-50"
                disabled={safePage <= 1}
                onClick={() => {
                  setPage(Math.max(1, safePage - 1));
                }}
                type="button"
              >
                <MasterIcon className="text-[18px]" name="chevron_left" />
              </button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                <button
                  className={`h-8 w-8 rounded-lg font-caption text-caption ${
                    pageNumber === safePage
                      ? 'bg-pine-deep font-semibold text-on-primary'
                      : 'border border-border-control font-medium text-text-primary hover:bg-canvas-base'
                  }`}
                  key={pageNumber}
                  onClick={() => {
                    setPage(pageNumber);
                  }}
                  type="button"
                >
                  {pageNumber}
                </button>
              ))}
              <button
                aria-label="Berikutnya"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-control text-text-primary hover:bg-canvas-base disabled:opacity-50"
                disabled={safePage >= totalPages}
                onClick={() => {
                  setPage(Math.min(totalPages, safePage + 1));
                }}
                type="button"
              >
                <MasterIcon className="text-[18px]" name="chevron_right" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {addOpen || editSubject !== null ? (
        <SubjectFormModal
          error={addError}
          onClose={closeSubjectModal}
          onSubmit={(input) => {
            void submitSubject(input);
          }}
          open
          saving={saving}
          subject={editSubject}
        />
      ) : null}

      {detail ? (
        <SubjectDetailDrawer
          actionError={actionError}
          data={data}
          detail={detail}
          onClose={() => {
            setDetail(null);
            setActionError(null);
          }}
          onEdit={() => {
            setEditSubject(detail);
            setDetail(null);
            setActionError(null);
            setAddError(null);
          }}
          onToggleActive={() => {
            void toggleSubject(detail);
          }}
          updating={updating}
        />
      ) : null}
    </div>
  );
}
