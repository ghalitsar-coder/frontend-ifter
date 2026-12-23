'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import { MasterPageHeader, MasterTableError } from '@/components/master-data/MasterStitchPrimitives';
import {
  assignSubject,
  loadMasterData,
  MASTER_DATA_QUERY_KEY,
  setHomeroomTeacher,
} from '@/services/masterDataApi';
import type { MasterClass, MasterData, MasterStaff, MasterSubject } from '@/services/masterDataApi';

type StaffTab = 'direktori' | 'penugasan';
type AssignmentView = 'guru' | 'rombel' | 'mapel';
type PersonnelFilter = 'all' | 'guru' | 'staff';
type AssignModal =
  | { type: 'assign'; staffId: number }
  | { type: 'homeroom'; classId: number }
  | null;

const PER_PAGE = 6;

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/u)
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}

function isGuru(staff: MasterStaff) {
  return staff.roles.includes('guru');
}

function roleLabel(staff: MasterStaff) {
  return isGuru(staff) ? 'Guru' : 'Staff & TU';
}

function activeStaff(data: MasterData) {
  return data.staff.filter((staff) => staff.is_active);
}

function staffHours(data: MasterData, staffId: number) {
  return data.assignments.filter((item) => item.teacher_id === staffId).length * 6;
}

function staffSummary(data: MasterData, staff: MasterStaff) {
  const classes = data.classes.filter((klass) => klass.wali_kelas_id === staff.id);
  if (classes.length > 0) {
    return `Wali Kelas ${classes[0]?.nama_kelas} • `;
  }
  if (staff.roles.includes('tu')) {
    return 'Unit Tata Usaha • ';
  }
  return '';
}

function Pagination(props: {
  page: number;
  totalPages: number;
  shown: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 border-t border-border-subtle bg-canvas-base/40 px-6 py-4 sm:flex-row sm:items-center">
      <span className="font-caption text-caption text-text-muted">
        Menampilkan {props.shown} dari {props.total} data
      </span>
      <div className="flex items-center gap-1.5">
        <button
          className="h-8 rounded-lg border border-border-control bg-surface-card px-3 font-caption text-caption text-text-primary hover:bg-canvas-base disabled:opacity-50"
          disabled={props.page <= 1}
          onClick={() => {
            props.onPage(Math.max(1, props.page - 1));
          }}
          type="button"
        >
          Sebelumnya
        </button>
        {Array.from({ length: props.totalPages }, (_, index) => index + 1).map((pageNumber) => (
          <button
            className={`h-8 w-8 rounded-lg font-caption text-caption ${
              pageNumber === props.page
                ? 'bg-pine-deep text-on-primary'
                : 'border border-border-control bg-surface-card text-text-primary hover:bg-canvas-base'
            }`}
            key={pageNumber}
            onClick={() => {
              props.onPage(pageNumber);
            }}
            type="button"
          >
            {pageNumber}
          </button>
        ))}
        <button
          className="h-8 rounded-lg border border-border-control bg-surface-card px-3 font-caption text-caption text-text-primary hover:bg-canvas-base disabled:opacity-50"
          disabled={props.page >= props.totalPages}
          onClick={() => {
            props.onPage(Math.min(props.totalPages, props.page + 1));
          }}
          type="button"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}

function StaffDrawer(props: {
  data: MasterData;
  staff: MasterStaff;
  onClose: () => void;
  onAssign: () => void;
}) {
  const { data, staff } = props;
  const classes = data.classes.filter((klass) => klass.wali_kelas_id === staff.id);
  const assignments = data.assignments.filter((item) => item.teacher_id === staff.id);
  const subjects = new Set(
    assignments
      .map((item) => data.subjects.find((subject) => subject.id === item.subject_id)?.nama)
      .filter(Boolean),
  );
  return (
    <dialog
      aria-label={`Detail profil ${staff.nama}`}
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
              DETAIL PROFIL PERSONEL
            </p>
            <h2 className="font-headline-sm text-headline-sm text-text-primary mt-1">
              {staff.nama}
            </h2>
          </div>
          <button
            aria-label="Tutup panel"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-control bg-surface-card text-text-muted hover:bg-canvas-base"
            onClick={props.onClose}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-pine-deep font-label-md text-label-md font-bold text-amber-gold">
              {initialsOf(staff.nama)}
            </div>
            <div>
              <p className="font-label-md text-label-md font-semibold text-text-primary">
                {roleLabel(staff)}
              </p>
              <p className="font-caption text-caption text-text-muted">
                {staff.jabatan ?? staff.username}
              </p>
            </div>
          </div>
          <dl className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">NIP</dt>
              <dd className="font-label-md text-label-md text-text-primary tabular-nums">
                {staff.nip ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">Username</dt>
              <dd className="font-label-md text-label-md text-text-primary">{staff.username}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">Nomor Telepon</dt>
              <dd className="font-label-md text-label-md text-text-primary tabular-nums">
                {staff.no_hp ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">Status</dt>
              <dd className="font-label-md text-label-md font-semibold text-pine-deep">
                {staff.is_active ? 'Aktif' : 'Nonaktif'}
              </dd>
            </div>
          </dl>
          <div className="rounded-xl border border-border-subtle bg-canvas-base p-4">
            <p className="font-eyebrow text-eyebrow text-text-muted uppercase">
              PENUGASAN AKADEMIK
            </p>
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="font-caption text-caption text-text-muted">Status Wali Kelas</span>
                <span className="font-label-md text-label-md text-text-primary">
                  {classes.length > 0
                    ? `Wali Kelas ${classes.map((klass) => klass.nama_kelas).join(', ')}`
                    : 'Bukan Wali Kelas'}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="font-caption text-caption text-text-muted">Mata Pelajaran</span>
                <span className="text-right font-label-md text-label-md text-text-primary">
                  {subjects.size > 0 ? [...subjects].join(', ') : 'Belum ditentukan'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-caption text-caption text-text-muted">Jumlah Penugasan</span>
                <span className="font-label-md text-label-md text-text-primary">
                  {assignments.length} Penugasan
                </span>
              </div>
            </div>
          </div>
          <button
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-pine-deep px-4 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
            onClick={props.onAssign}
            type="button"
          >
            <MasterIcon className="text-[18px]" name="assignment_ind" />
            Kelola Penugasan
          </button>
        </div>
      </div>
    </dialog>
  );
}

function DirectorView(props: {
  data: MasterData;
  onDetail: (staff: MasterStaff) => void;
  onAssign: (staff: MasterStaff) => void;
}) {
  const [filter, setFilter] = useState<PersonnelFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = search.trim().toLowerCase();
  const staffRows = props.data.staff
    .filter((staff) => {
      if (filter === 'all') {
        return true;
      }
      return filter === 'guru' ? isGuru(staff) : !isGuru(staff);
    })
    .filter(
      (staff) =>
        query.length === 0 ||
        `${staff.nama} ${staff.nip ?? ''} ${staff.username}`.toLowerCase().includes(query),
    );
  const totalPages = Math.max(1, Math.ceil(staffRows.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageRows = staffRows.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);
  const guruCount = props.data.staff.filter((staff) => isGuru(staff)).length;
  const staffCount = props.data.staff.length - guruCount;
  const activeCount = activeStaff(props.data).length;
  return (
    <div className="space-y-8">
      <MasterPageHeader
        eyebrow="Guru & Pegawai"
        eyebrowTone="pine"
        subtitle="Kelola identitas personel sekolah, status kepegawaian, dan penugasan akademik secara terpadu."
        title="Master Data Guru & Pegawai"
      />

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] bg-pine-deep p-6 text-on-primary lg:col-span-3">
          <div>
            <p className="font-eyebrow text-eyebrow text-on-primary-container">
              TOTAL PERSONEL
            </p>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-headline-xl text-headline-xl leading-none text-amber-gold tabular-nums">
                {props.data.staff.length}
              </span>
              <span className="font-label-md text-label-md text-on-primary-container">Personel</span>
            </div>
          </div>
          <div className="mt-6 flex items-center gap-2 border-t border-pine-hover pt-4">
            <span className="h-2 w-2 rounded-full bg-amber-gold" />
            <p className="font-caption text-caption text-on-primary">
              {activeCount} Aktif • {props.data.staff.length - activeCount} Nonaktif
            </p>
          </div>
        </div>
        <div className="rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] border border-border-subtle bg-surface-card p-6 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-eyebrow text-eyebrow text-text-muted">JENIS PERSONEL</p>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-label-md text-label-md text-text-primary">Guru</span>
              <span className="font-headline-sm text-headline-sm text-pine-deep tabular-nums">
                {guruCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label-md text-label-md text-text-primary">
                Staff &amp; TU
              </span>
              <span className="font-headline-sm text-headline-sm text-pine-deep tabular-nums">
                {staffCount}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] border border-amber-gold bg-amber-surface p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-amber-dark">
            <MasterIcon className="text-[18px]" name="verified" />
            <span className="font-eyebrow text-eyebrow uppercase">STATUS KEPEGAWAIAN</span>
          </div>
          <p className="font-headline-sm text-headline-sm text-text-primary">
            {activeCount} Aktif • {props.data.staff.length - activeCount} Nonaktif
          </p>
          <p className="font-caption text-caption text-amber-dark">
            Data personel terhubung dengan akun sistem sekolah.
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] border border-border-subtle bg-surface-card">
        <div className="flex flex-col justify-between gap-4 border-b border-border-subtle p-5 lg:flex-row lg:items-center">
          <fieldset
            aria-label="Filter jenis personel"
            className="inline-flex rounded-xl border border-border-subtle bg-canvas-base p-1"
          >
            {(
              [
                ['all', `Semua Personel (${props.data.staff.length})`],
                ['guru', `Guru (${guruCount})`],
                ['staff', `Staff & TU (${staffCount})`],
              ] as const
            ).map(([value, label]) => (
              <button
                className={`rounded-lg px-3.5 py-1.5 font-caption text-caption transition-all ${
                  filter === value
                    ? 'bg-pine-deep font-semibold text-on-primary'
                    : 'font-medium text-text-muted hover:text-text-primary'
                }`}
                key={value}
                onClick={() => {
                  setFilter(value);
                  setPage(1);
                }}
                type="button"
              >
                {label}
              </button>
            ))}
          </fieldset>
          <div className="relative w-full lg:w-72">
            <MasterIcon
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-text-muted"
              name="search"
            />
            <input
              className="h-10 w-full rounded-xl border border-border-control bg-surface-card pr-3 pl-10 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:outline-none"
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
              placeholder="Cari nama atau NIP..."
              type="text"
              value={search}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-canvas-base/50">
                {['Nama & NIP', 'Jenis Personel', 'Ringkasan Penugasan', 'Status', 'Aksi'].map(
                  (label) => (
                    <th
                      className="px-6 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase"
                      key={label}
                    >
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {pageRows.length === 0 ? (
                <tr>
                  <td className="px-6 py-8 text-center text-sm text-text-muted" colSpan={5}>
                    Tidak ada personel yang sesuai.
                  </td>
                </tr>
              ) : null}
              {pageRows.map((staff) => {
                const assignments = props.data.assignments.filter(
                  (item) => item.teacher_id === staff.id,
                );
                return (
                  <tr className="transition-colors hover:bg-canvas-base" key={staff.id}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          aria-label={`Avatar ${staff.nama}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pine-deep font-caption text-caption font-bold text-amber-gold"
                        >
                          {initialsOf(staff.nama)}
                        </div>
                        <div>
                          <p className="font-label-md text-label-md font-semibold text-text-primary">
                            {staff.nama}
                          </p>
                          <p className="font-caption text-caption text-text-muted tabular-nums">
                            {staff.nip ? `NIP. ${staff.nip}` : staff.username}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-label-md text-label-md text-text-primary">
                      {roleLabel(staff)}
                    </td>
                    <td className="px-6 py-4 font-caption text-caption text-text-muted">
                      {staffSummary(props.data, staff)}
                      {assignments.length} Penugasan • {staffHours(props.data, staff.id)} JP
                    </td>
                    <td className="px-6 py-4 font-caption text-caption font-medium text-pine-deep">
                      {staff.is_active ? 'Aktif' : 'Nonaktif'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        className="rounded-lg border border-border-control bg-surface-card px-3 py-1.5 font-caption text-caption font-semibold text-pine-deep hover:bg-canvas-base"
                        onClick={() => {
                          props.onDetail(staff);
                        }}
                        type="button"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination
          onPage={setPage}
          page={safePage}
          shown={pageRows.length}
          total={staffRows.length}
          totalPages={totalPages}
        />
      </section>
    </div>
  );
}

function ClassAssignments(props: {
  data: MasterData;
  klass: MasterClass;
  onAssignHomeroom: () => void;
}) {
  const items = props.data.assignments.filter((item) => item.class_id === props.klass.id);
  return (
    <div className="space-y-6">
      {props.klass.wali_kelas_id === null ? (
        <section className="flex flex-col justify-between gap-4 rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] border border-amber-gold bg-amber-surface p-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-eyebrow text-eyebrow text-amber-dark uppercase">PERLU TINDAKAN</p>
            <h2 className="font-label-md text-label-md font-semibold text-text-primary">
              Kelas {props.klass.nama_kelas} — Wali Kelas Belum Ditetapkan
            </h2>
            <p className="font-caption text-caption text-amber-dark">
              Rombel ini belum memiliki Wali Kelas aktif. Segera tetapkan untuk kelengkapan presensi
              dan rapor.
            </p>
          </div>
          <button
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-pine-deep px-4 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
            onClick={props.onAssignHomeroom}
            type="button"
          >
            <MasterIcon className="text-[18px]" name="person_add" />
            Tetapkan Wali Kelas
          </button>
        </section>
      ) : null}
      <section className="rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] border border-border-subtle bg-surface-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-label-md text-label-md font-semibold text-text-primary">
              Guru Pengampu &amp; Mata Pelajaran
            </h2>
            <p className="font-caption text-caption text-text-muted">
              {items.length} Mapel — daftar penugasan guru pengajar aktif pada rombongan belajar
              terpilih.
            </p>
          </div>
        </div>
        <div className="divide-y divide-border-subtle">
          {items.length === 0 ? (
            <p className="py-3 font-caption text-caption text-text-muted">
              Belum ada penugasan mata pelajaran untuk rombel ini.
            </p>
          ) : null}
          {items.map((item) => {
            const subject = props.data.subjects.find((subj) => subj.id === item.subject_id);
            const teacher = props.data.staff.find((staff) => staff.id === item.teacher_id);
            return (
              <div className="flex items-center justify-between gap-3 py-3" key={item.id}>
                <div className="flex items-center gap-3">
                  <MasterIcon className="text-[20px] text-pine-deep" name="menu_book" />
                  <div>
                    <p className="font-label-md text-label-md font-semibold text-text-primary">
                      {subject?.nama ?? `Mapel #${item.subject_id}`}
                    </p>
                    <p className="font-caption text-caption text-text-muted">
                      {teacher?.nama ?? `Guru #${item.teacher_id}`}
                    </p>
                  </div>
                </div>
                <span className="font-caption text-caption text-text-muted">6 JP / Minggu</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SubjectAssignments(props: { data: MasterData; subject: MasterSubject }) {
  const items = props.data.assignments.filter((item) => item.subject_id === props.subject.id);
  const teachers = new Map(props.data.staff.map((staff) => [staff.id, staff.nama]));
  const classes = new Map(props.data.classes.map((klass) => [klass.id, klass.nama_kelas]));
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-caption text-caption text-text-muted">
            {props.subject.kode} • Kurikulum Merdeka
          </p>
          <h2 className="font-headline-sm text-headline-sm text-text-primary">
            {props.subject.nama}
          </h2>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-border-subtle bg-canvas-base p-3">
          <p className="font-caption text-caption text-text-muted">Guru Pengampu</p>
          <p className="font-label-md text-label-md font-semibold text-text-primary">
            {new Set(items.map((item) => item.teacher_id)).size} Guru
          </p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-canvas-base p-3">
          <p className="font-caption text-caption text-text-muted">Rombel Tercover</p>
          <p className="font-label-md text-label-md font-semibold text-text-primary">
            {new Set(items.map((item) => item.class_id)).size} / {props.data.classes.length}
          </p>
        </div>
        <div className="rounded-xl border border-border-subtle bg-canvas-base p-3">
          <p className="font-caption text-caption text-text-muted">Total Beban</p>
          <p className="font-label-md text-label-md font-semibold text-text-primary">
            {items.length * 6} JP
          </p>
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-label-md text-label-md font-semibold text-text-primary">
          Daftar Rombel &amp; Guru Pengampu
        </h3>
        <div className="divide-y divide-border-subtle">
          {items.length === 0 ? (
            <p className="py-3 font-caption text-caption text-text-muted">
              Belum ada penugasan untuk mata pelajaran ini.
            </p>
          ) : null}
          {items.map((item) => (
            <div className="flex items-center justify-between gap-3 py-2.5" key={item.id}>
              <span className="font-label-md text-label-md text-text-primary">
                {classes.get(item.class_id) ?? `Kelas #${item.class_id}`}
              </span>
              <span className="font-caption text-caption text-text-muted">
                {teachers.get(item.teacher_id) ?? `Guru #${item.teacher_id}`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AssignByView(props: {
  data: MasterData;
  onModal: (modal: AssignModal) => void;
}) {
  const [view, setView] = useState<AssignmentView>('guru');
  const [selectedClassId, setSelectedClassId] = useState<number>(
    () => props.data.classes[0]?.id ?? 0,
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(
    () => props.data.subjects[0]?.id ?? 0,
  );
  const selectedClass = props.data.classes.find((klass) => klass.id === selectedClassId);
  const selectedSubject = props.data.subjects.find((subject) => subject.id === selectedSubjectId);
  const teachers = activeStaff(props.data).filter(isGuru);
  const activeClasses = props.data.classes.length;
  const classesWithoutHomeroom = props.data.classes.filter(
    (klass) => klass.wali_kelas_id === null,
  );

  return (
    <div className="space-y-6">
      <MasterPageHeader
        eyebrow="Guru & Pegawai"
        eyebrowTone="pine"
        subtitle="Kelola direktori pendidik, distribusi wali kelas, serta penugasan mata pelajaran per rombongan belajar."
        title="Master Data Guru & Pegawai"
      />

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] border border-border-subtle bg-surface-card p-6">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-text-muted">KESIAPAN PENGAJAR</span>
            <MasterIcon className="text-[20px] text-pine-deep" name="school" />
          </div>
          <p className="mt-3 font-headline-sm text-headline-sm text-text-primary">
            {teachers.length} Guru
          </p>
          <p className="font-caption text-caption text-text-muted">
            Pendidik aktif terdaftar di direktori
          </p>
        </div>
        <div className="rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] border border-border-subtle bg-surface-card p-6">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-text-muted">WALI KELAS</span>
            <MasterIcon className="text-[20px] text-pine-deep" name="meeting_room" />
          </div>
          <p className="mt-3 font-headline-sm text-headline-sm text-text-primary">
            {activeClasses - classesWithoutHomeroom.length} / {activeClasses} Rombel
          </p>
          <p className="font-caption text-caption text-text-muted">
            Sudah memiliki wali kelas definitif
          </p>
        </div>
        <div className="rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] border border-amber-gold bg-amber-surface p-6">
          <div className="flex items-center gap-2 text-amber-dark">
            <MasterIcon className="text-[18px]" name="warning" />
            <span className="font-eyebrow text-eyebrow uppercase">PERLU PERHATIAN</span>
          </div>
          <p className="mt-3 font-headline-sm text-headline-sm text-text-primary">
            {classesWithoutHomeroom.length} Rombel
          </p>
          <p className="font-caption text-caption text-amber-dark">
            {classesWithoutHomeroom.length > 0
              ? `Tanpa Wali Kelas: ${classesWithoutHomeroom.map((klass) => klass.nama_kelas).join(', ')}`
              : 'Semua rombel memiliki wali kelas'}
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-[20px] shadow-[0_8px_24px_rgba(23,63,54,0.05)] border border-border-subtle bg-surface-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-6 pt-5">
          <div className="flex items-center gap-2">
            {(
              [
                ['guru', 'Berdasarkan Guru'],
                ['rombel', 'Berdasarkan Rombel'],
                ['mapel', 'Berdasarkan Mata Pelajaran'],
              ] as const
            ).map(([key, label]) => (
              <button
                className={`rounded-t-xl border-b-2 px-4 py-2.5 font-label-md text-label-md whitespace-nowrap transition-colors ${
                  view === key
                    ? 'border-pine-deep font-semibold text-pine-deep'
                    : 'border-transparent text-text-muted hover:text-text-primary'
                }`}
                key={key}
                onClick={() => {
                  setView(key);
                }}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-pine-deep px-4 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
            onClick={() => {
              props.onModal({ staffId: teachers[0]?.id ?? 0, type: 'assign' });
            }}
            type="button"
          >
            <MasterIcon className="text-[18px]" name="add" />
            Tambah Penugasan
          </button>
        </div>

        {view === 'guru' ? (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-canvas-base/50">
                {['Nama Guru', 'Mata Pelajaran', 'Rombel Diajar', 'Wali Kelas', 'Penugasan'].map(
                  (label) => (
                    <th
                      className="px-6 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase"
                      key={label}
                    >
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {teachers.map((staff) => {
                const items = props.data.assignments.filter((item) => item.teacher_id === staff.id);
                const subjectNames = [
                  ...new Set(
                    items
                      .map(
                        (item) =>
                          props.data.subjects.find((subject) => subject.id === item.subject_id)
                            ?.nama,
                      )
                      .filter((name): name is string => name !== undefined),
                  ),
                ];
                const classNames = items
                  .map(
                    (item) =>
                      props.data.classes.find((klass) => klass.id === item.class_id)?.nama_kelas ??
                      '',
                  )
                  .filter(Boolean);
                const homeroom = props.data.classes.find(
                  (klass) => klass.wali_kelas_id === staff.id,
                );
                return (
                  <tr className="hover:bg-canvas-base" key={staff.id}>
                    <td className="px-6 py-4">
                      <p className="font-label-md text-label-md font-semibold text-text-primary">
                        {staff.nama}
                      </p>
                      <p className="font-caption text-caption text-text-muted">
                        {staff.nip ?? staff.username}
                      </p>
                    </td>
                    <td className="px-6 py-4 font-caption text-caption text-text-primary">
                      {subjectNames.length > 0 ? subjectNames.join(', ') : 'Belum ditentukan'}
                    </td>
                    <td className="px-6 py-4 font-caption text-caption text-text-muted">
                      {classNames.length > 0 ? classNames.join(' ') : '—'}
                    </td>
                    <td className="px-6 py-4 font-caption text-caption text-pine-deep">
                      {homeroom ? `Wali Kelas ${homeroom.nama_kelas}` : 'Bukan Wali Kelas'}
                    </td>
                    <td className="px-6 py-4 font-caption text-caption text-text-muted">
                      {items.length} Rombel ({staffHours(props.data, staff.id)} JP)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}

        {view === 'rombel' ? (
          <div className="grid grid-cols-1 gap-0 lg:grid-cols-12">
            <div className="divide-y divide-border-subtle lg:col-span-5 lg:border-r lg:border-border-subtle">
              {props.data.classes.map((klass) => {
                const homeroom = props.data.staff.find((staff) => staff.id === klass.wali_kelas_id);
                return (
                  <button
                    className={`flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition-colors ${
                      klass.id === selectedClassId ? 'bg-pine-light/50' : 'hover:bg-canvas-base'
                    }`}
                    key={klass.id}
                    onClick={() => {
                      setSelectedClassId(klass.id);
                    }}
                    type="button"
                  >
                    <div>
                      <p className="font-label-md text-label-md font-semibold text-text-primary">
                        Kelas {klass.nama_kelas}
                      </p>
                      <p className="font-caption text-caption text-text-muted">
                        {homeroom ? `Wali: ${homeroom.nama}` : 'Belum ada Wali Kelas'}
                      </p>
                    </div>
                    <MasterIcon className="text-[16px] text-text-muted" name="chevron_right" />
                  </button>
                );
              })}
            </div>
            <div className="lg:col-span-7">
              {selectedClass ? (
                <ClassAssignments
                  data={props.data}
                  klass={selectedClass}
                  onAssignHomeroom={() => {
                    props.onModal({ classId: selectedClass.id, type: 'homeroom' });
                  }}
                />
              ) : null}
            </div>
          </div>
        ) : null}

        {view === 'mapel' ? (
          <div className="grid grid-cols-1 gap-0 lg:grid-cols-12">
            <div className="divide-y divide-border-subtle lg:col-span-5 lg:border-r lg:border-border-subtle">
              {props.data.subjects.map((subject) => {
                const items = props.data.assignments.filter(
                  (item) => item.subject_id === subject.id,
                );
                const teacherCount = new Set(items.map((item) => item.teacher_id)).size;
                const classCount = new Set(items.map((item) => item.class_id)).size;
                return (
                  <button
                    className={`flex w-full items-start justify-between gap-3 px-6 py-4 text-left transition-colors ${
                      subject.id === selectedSubjectId ? 'bg-pine-light/50' : 'hover:bg-canvas-base'
                    }`}
                    key={subject.id}
                    onClick={() => {
                      setSelectedSubjectId(subject.id);
                    }}
                    type="button"
                  >
                    <div>
                      <p className="font-caption text-caption text-text-muted">{subject.kode}</p>
                      <p className="font-label-md text-label-md font-semibold text-text-primary">
                        {subject.nama}
                      </p>
                      <p className="font-caption text-caption text-text-muted">
                        {teacherCount} Guru Pengampu • {classCount} Rombel
                      </p>
                    </div>
                    <MasterIcon className="text-[16px] text-text-muted" name="chevron_right" />
                  </button>
                );
              })}
            </div>
            <div className="p-6 lg:col-span-7">
              {selectedSubject ? (
                <SubjectAssignments data={props.data} subject={selectedSubject} />
              ) : null}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function AssignModalView(props: {
  data: MasterData;
  modal: Exclude<AssignModal, null>;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onAssign: (input: { staffId: number; subjectId: number; classId: number }) => void;
  onHomeroom: (input: { classId: number; staffId: number | null }) => void;
}) {
  const teachers = activeStaff(props.data).filter(isGuru);
  const [staffId, setStaffId] = useState(
    props.modal.type === 'assign' ? props.modal.staffId : (teachers[0]?.id ?? 0),
  );
  const [subjectId, setSubjectId] = useState(props.data.subjects[0]?.id ?? 0);
  const { modal } = props;
  const initialClassId =
    modal.type === 'homeroom' ? modal.classId : (props.data.classes[0]?.id ?? 0);
  const [classId, setClassId] = useState(initialClassId);
  const homeroomClass =
    modal.type === 'homeroom'
      ? props.data.classes.find((klass) => klass.id === modal.classId)
      : undefined;
  return (
    <dialog
      aria-label="Kelola Penugasan Akademik"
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
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-[20px] border border-border-control bg-surface-card shadow-[0_16px_40px_rgba(17,24,22,0.12)]"
        onSubmit={(event) => {
          event.preventDefault();
          if (props.modal.type === 'homeroom') {
            props.onHomeroom({ classId, staffId: staffId > 0 ? staffId : null });
          } else {
            props.onAssign({ classId, staffId, subjectId });
          }
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
          <div>
            <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
              PENUGASAN AKADEMIK
            </p>
            <h2 className="font-headline-sm text-headline-sm text-text-primary mt-1">
              {props.modal.type === 'homeroom'
                ? `Tetapkan Wali Kelas ${homeroomClass?.nama_kelas ?? ''}`
                : 'Kelola Penugasan Akademik Guru'}
            </h2>
          </div>
          <button
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-text-muted hover:bg-pine-light"
            onClick={props.onClose}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>
        <div className="space-y-4 px-6 py-5">
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Pilih Guru
            </span>
            <select
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              onChange={(event) => {
                setStaffId(Number(event.currentTarget.value));
              }}
              value={staffId}
            >
              {props.modal.type === 'homeroom' ? <option value={0}>— Lepas wali kelas —</option> : null}
              {teachers.map((staff) => (
                <option key={staff.id} value={staff.id}>
                  {staff.nama}
                </option>
              ))}
            </select>
          </label>
          {props.modal.type === 'assign' ? (
            <>
              <label className="block">
                <span className="font-label-md text-label-md font-semibold text-text-primary">
                  Pilih Mata Pelajaran
                </span>
                <select
                  className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
                  onChange={(event) => {
                    setSubjectId(Number(event.currentTarget.value));
                  }}
                  value={subjectId}
                >
                  {props.data.subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.nama}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-label-md text-label-md font-semibold text-text-primary">
                  Pilih Rombongan Belajar
                </span>
                <select
                  className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
                  onChange={(event) => {
                    setClassId(Number(event.currentTarget.value));
                  }}
                  value={classId}
                >
                  {props.data.classes.map((klass) => (
                    <option key={klass.id} value={klass.id}>
                      {klass.nama_kelas}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-start gap-3 rounded-xl border border-amber-gold bg-amber-surface p-3.5">
                <MasterIcon className="shrink-0 text-[18px] text-amber-dark" name="info" />
                <p className="font-caption text-caption text-amber-dark">
                  Penugasan yang sudah ada pada guru, mata pelajaran, dan rombel yang sama akan
                  ditolak oleh backend. Periksa daftar sebelum menyimpan.
                </p>
              </div>
            </>
          ) : null}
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
            className="h-11 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover disabled:opacity-50"
            disabled={props.saving}
            type="submit"
          >
            {props.saving ? 'Menyimpan…' : 'Simpan Penugasan'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

/**
 * Stitch screens "Master Data Guru & Pegawai" (#06), "Direktori Staff & Tenaga Kependidikan"
 * (#07), "Penugasan Akademik" overview/rombel/mapel (#08/#11/#12), "Detail Profil Personel"
 * (#10), and "Modal Kelola Penugasan Akademik" (#13). Wired to the master-data staff, class,
 * subject, and assignment APIs.
 *
 * @returns The staff and assignment workspace.
 */
export function MasterStaffWorkspace() {
  const [tab, setTab] = useState<StaffTab>('direktori');
  const [detail, setDetail] = useState<MasterStaff | null>(null);
  const [modal, setModal] = useState<AssignModal>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inventory = useQuery({
    queryKey: [...MASTER_DATA_QUERY_KEY],
    queryFn: async () => await loadMasterData(),
    gcTime: 0,
    retry: false,
  });
  const { data } = inventory;
  const closeModal = () => {
    setModal(null);
    setError(null);
  };
  const submitAssign = async (input: { staffId: number; subjectId: number; classId: number }) => {
    setSaving(true);
    setError(null);
    try {
      await assignSubject({
        classId: input.classId,
        subjectId: input.subjectId,
        teacherId: input.staffId,
      });
      await inventory.refetch();
      closeModal();
    } catch {
      setError('Penugasan gagal disimpan. Periksa guru, mapel, dan rombel.');
    } finally {
      setSaving(false);
    }
  };
  const submitHomeroom = async (input: { classId: number; staffId: number | null }) => {
    setSaving(true);
    setError(null);
    try {
      await setHomeroomTeacher(input.classId, input.staffId);
      await inventory.refetch();
      closeModal();
    } catch {
      setError('Wali kelas gagal disimpan. Guru mungkin sudah menjadi wali kelas lain.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle">
          <div className="flex items-center gap-2">
            {(
              [
                ['direktori', 'Direktori Personel'],
                ['penugasan', 'Penugasan Akademik'],
              ] as const
            ).map(([key, label]) => (
              <button
                className={`border-b-2 px-4 py-3 font-label-md text-label-md transition-colors ${
                  tab === key
                    ? 'border-pine-deep font-semibold text-pine-deep'
                    : 'border-transparent text-text-muted hover:text-text-primary'
                }`}
                key={key}
                onClick={() => {
                  setTab(key);
                }}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {inventory.isError ? (
          <MasterTableError
            columns={1}
            message="Data guru dan pegawai gagal dimuat."
            onRetry={() => {
              void inventory.refetch();
            }}
          />
        ) : null}
        {data && tab === 'direktori' ? (
          <DirectorView
            data={data}
            onAssign={(staff) => {
              setDetail(null);
              setTab('penugasan');
              setModal({ staffId: staff.id, type: 'assign' });
            }}
            onDetail={setDetail}
          />
        ) : null}
        {data && tab === 'penugasan' ? (
          <AssignByView
            data={data}
            onModal={(next) => {
              if (next) {
                setError(null);
              }
              setModal(next);
            }}
          />
        ) : null}
        {!data && inventory.isPending ? (
          <p className="text-sm text-text-muted">Memuat data…</p>
        ) : null}
        {data && detail ? (
          <StaffDrawer
            data={data}
            onAssign={() => {
              setDetail(null);
              setModal({ staffId: detail.id, type: 'assign' });
            }}
            onClose={() => {
              setDetail(null);
            }}
            staff={detail}
          />
        ) : null}
        {data && modal ? (
          <AssignModalView
            data={data}
            error={error}
            modal={modal}
            onAssign={(input) => {
              void submitAssign(input);
            }}
            onClose={closeModal}
            onHomeroom={(input) => {
              void submitHomeroom(input);
            }}
            saving={saving}
          />
        ) : null}
      </div>
    </div>
  );
}
