'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import {
  MasterButton,
  MasterPageHeader,
  MasterSecondaryButton,
  MasterTableError,
} from '@/components/master-data/MasterStitchPrimitives';
import {
  assignSubject,
  createStaff,
  loadMasterData,
  MASTER_DATA_QUERY_KEY,
  setHomeroomTeacher,
  unassignSubject,
  updateStaffProfile,
} from '@/services/masterDataApi';
import type {
  MasterClass,
  MasterData,
  MasterStaff,
  SchoolStaffRole,
} from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';
import { neutralizeFormula } from '@/utils/excelCell';

type StaffTab = 'direktori' | 'penugasan';
type AssignmentView = 'guru' | 'rombel' | 'mapel';
type TeacherFilter = 'all' | 'unassigned';
type PersonnelFilter = 'all' | 'guru' | 'staff';
type AssignmentModal = Exclude<AssignModal, null>;
type RombelFilter = 'all' | 'missing_wali';
type AssignModal =
  | { type: 'assign'; staffId?: number; classId?: number; subjectId?: number }
  | { type: 'homeroom'; classId: number; staffId?: number }
  | null;

const PER_PAGE = 6;
// ponytail: JP per week is not stored in master-data yet; use the existing 6 JP convention.
const JP_PER_WEEK = 6;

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
  return data.assignments.filter((item) => item.teacher_id === staffId).length * JP_PER_WEEK;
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
  onEdit: () => void;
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
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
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
          <div className="grid grid-cols-2 gap-3">
            <button
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              onClick={props.onEdit}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="edit" />
              Edit Data
            </button>
            <button
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-pine-deep px-4 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
              onClick={props.onAssign}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="assignment_ind" />
              Penugasan
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function EditStaffDialog(props: {
  staff: MasterStaff;
  onClose: () => void;
  onSaved: (staff: MasterStaff) => Promise<void>;
}) {
  const [nama, setNama] = useState(props.staff.nama);
  const [nip, setNip] = useState(props.staff.nip ?? '');
  const [jabatan, setJabatan] = useState(props.staff.jabatan ?? '');
  const [noHp, setNoHp] = useState(props.staff.no_hp ?? '');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submit = async () => {
    setSaving(true);
    setErrorMessage(null);
    try {
      const updated = await updateStaffProfile(props.staff.id, {
        nama: nama.trim(),
        nip: nip.trim() || undefined,
        jabatan: jabatan.trim() || undefined,
        no_hp: noHp.trim() || undefined,
      });
      await props.onSaved(updated);
      props.onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof PresensiApiError && error.status === 409
          ? 'NIP sudah digunakan personel lain.'
          : 'Periksa kembali data personel.',
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <dialog
      aria-label={`Edit ${props.staff.nama}`}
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
          void submit();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
          <div>
            <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
              MASTER DATA PERSONEL
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
              Edit Data Personel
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
        <div className="grid grid-cols-2 gap-4 px-6 py-5">
          <label className="col-span-2 block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Nama
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={100}
              onChange={(event) => {
                setNama(event.currentTarget.value);
              }}
              required
              value={nama}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              NIP (opsional)
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={30}
              onChange={(event) => {
                setNip(event.currentTarget.value);
              }}
              value={nip}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              No. HP (opsional)
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setNoHp(event.currentTarget.value);
              }}
              type="tel"
              value={noHp}
            />
          </label>
          <label className="col-span-2 block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Jabatan (opsional)
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={50}
              onChange={(event) => {
                setJabatan(event.currentTarget.value);
              }}
              value={jabatan}
            />
          </label>
          {errorMessage ? (
            <p className="col-span-2 font-caption text-caption text-error" role="alert">
              {errorMessage}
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
            disabled={saving}
            type="submit"
          >
            {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function AddStaffDialog(props: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nip, setNip] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [noHp, setNoHp] = useState('');
  const [roles, setRoles] = useState<SchoolStaffRole[]>(['guru']);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const roleOptions: { value: SchoolStaffRole; label: string }[] = [
    { label: 'Guru', value: 'guru' },
    { label: 'Tata Usaha', value: 'tu' },
    { label: 'Kepala Sekolah', value: 'kepala_sekolah' },
    { label: 'Kesiswaan', value: 'kesiswaan' },
  ];
  const toggleRole = (role: SchoolStaffRole) => {
    setRoles((current) =>
      current.includes(role) ? current.filter((item) => item !== role) : [...current, role],
    );
  };
  const submit = async () => {
    if (roles.length === 0) {
      setErrorMessage('Pilih minimal satu peran untuk akun ini.');
      return;
    }
    setSaving(true);
    setErrorMessage(null);
    try {
      await createStaff({
        nama: nama.trim(),
        username: username.trim(),
        password,
        roles,
        nip: nip.trim() || undefined,
        jabatan: jabatan.trim() || undefined,
        no_hp: noHp.trim() || undefined,
      });
      await props.onSaved();
      props.onClose();
    } catch (error) {
      if (error instanceof PresensiApiError && error.status === 409) {
        setErrorMessage('Username atau NIP sudah digunakan personel lain.');
      } else if (error instanceof PresensiApiError && error.status === 422) {
        setErrorMessage('Periksa kembali isian. Password minimal 12 karakter.');
      } else {
        setErrorMessage('Periksa kembali data personel.');
      }
    } finally {
      setSaving(false);
    }
  };
  return (
    <dialog
      aria-label="Tambah Guru atau Pegawai"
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
          void submit();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
          <div>
            <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
              MASTER DATA PERSONEL
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
              Tambah Guru atau Pegawai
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
        <div className="grid grid-cols-2 gap-4 px-6 py-5">
          <label className="col-span-2 block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Nama
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={100}
              onChange={(event) => {
                setNama(event.currentTarget.value);
              }}
              required
              value={nama}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Username
            </span>
            <input
              autoComplete="off"
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={254}
              onChange={(event) => {
                setUsername(event.currentTarget.value);
              }}
              required
              value={username}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Password awal
            </span>
            <input
              autoComplete="new-password"
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={72}
              minLength={12}
              onChange={(event) => {
                setPassword(event.currentTarget.value);
              }}
              required
              type="password"
              value={password}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              NIP (opsional)
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={30}
              onChange={(event) => {
                setNip(event.currentTarget.value);
              }}
              value={nip}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              No. HP (opsional)
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setNoHp(event.currentTarget.value);
              }}
              type="tel"
              value={noHp}
            />
          </label>
          <label className="col-span-2 block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Jabatan (opsional)
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={50}
              onChange={(event) => {
                setJabatan(event.currentTarget.value);
              }}
              value={jabatan}
            />
          </label>
          <fieldset className="col-span-2">
            <legend className="font-label-md text-label-md font-semibold text-text-primary">
              Peran
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {roleOptions.map((option) => (
                <label
                  className="flex items-center gap-2 font-label-md text-label-md text-text-primary"
                  key={option.value}
                >
                  <input
                    checked={roles.includes(option.value)}
                    className="size-4 accent-pine-deep"
                    onChange={() => {
                      toggleRole(option.value);
                    }}
                    type="checkbox"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
          {errorMessage ? (
            <p className="col-span-2 font-caption text-caption text-error" role="alert">
              {errorMessage}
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
            disabled={saving}
            type="submit"
          >
            {saving ? 'Menyimpan…' : 'Simpan Personel'}
          </button>
        </div>
      </form>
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
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-[20px] bg-pine-deep p-6 text-on-primary shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-3">
          <div>
            <p className="font-eyebrow text-eyebrow text-on-primary-container">TOTAL PERSONEL</p>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-headline-xl text-headline-xl leading-none text-amber-gold tabular-nums">
                {props.data.staff.length}
              </span>
              <span className="font-label-md text-label-md text-on-primary-container">
                Personel
              </span>
            </div>
          </div>
          <div className="mt-6 flex items-center gap-2 border-t border-pine-hover pt-4">
            <span className="h-2 w-2 rounded-full bg-amber-gold" />
            <p className="font-caption text-caption text-on-primary">
              {activeCount} Aktif • {props.data.staff.length - activeCount} Nonaktif
            </p>
          </div>
        </div>
        <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-4">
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
              <span className="font-label-md text-label-md text-text-primary">Staff &amp; TU</span>
              <span className="font-headline-sm text-headline-sm text-pine-deep tabular-nums">
                {staffCount}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-amber-gold bg-amber-surface p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-5">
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

      <section className="overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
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

type TeacherAssignmentRow = {
  staff: MasterStaff;
  assignments: MasterData['assignments'];
  subjectNames: string[];
  classNames: string[];
  homeroom: MasterClass | undefined;
};

function buildTeacherAssignmentRows(data: MasterData, teachers: MasterStaff[]) {
  const subjects = new Map(data.subjects.map((subject) => [subject.id, subject.nama]));
  const classes = new Map(data.classes.map((klass) => [klass.id, klass]));
  return teachers.map<TeacherAssignmentRow>((staff) => {
    const items = data.assignments.filter((item) => item.teacher_id === staff.id);
    const subjectNames = [
      ...new Set(
        items
          .map((item) => subjects.get(item.subject_id))
          .filter((name): name is string => name !== undefined),
      ),
    ];
    const classNames = [
      ...new Set(
        items
          .map((item) => classes.get(item.class_id)?.nama_kelas)
          .filter((name): name is string => name !== undefined),
      ),
    ];
    return {
      staff,
      assignments: items,
      subjectNames,
      classNames,
      homeroom: data.classes.find((klass) => klass.wali_kelas_id === staff.id),
    };
  });
}

function buildSubjectDistribution(data: MasterData) {
  const teacherSets = new Map<number, Set<number>>();
  for (const item of data.assignments) {
    const teachers = teacherSets.get(item.subject_id) ?? new Set<number>();
    teachers.add(item.teacher_id);
    teacherSets.set(item.subject_id, teachers);
  }
  return data.subjects
    .map((subject) => ({ subject, count: teacherSets.get(subject.id)?.size ?? 0 }))
    .filter((item) => item.count > 0)
    .toSorted(
      (left, right) =>
        right.count - left.count || left.subject.nama.localeCompare(right.subject.nama, 'id'),
    )
    .slice(0, 5);
}

function csvCell(value: string) {
  return `"${neutralizeFormula(value).replaceAll('"', '""')}"`;
}

function exportTeacherAssignmentMatrix(rows: TeacherAssignmentRow[]) {
  const header = [
    'Nama Guru',
    'NIP',
    'Mata Pelajaran',
    'Rombel Diajar',
    'Wali Kelas',
    'Jumlah Penugasan',
    'JTM',
  ];
  const lines = rows.map((row) =>
    [
      row.staff.nama,
      row.staff.nip ?? '',
      row.subjectNames.join('; ') || 'Belum ditentukan',
      row.classNames.join(' ') || '—',
      row.homeroom ? `Wali Kelas ${row.homeroom.nama_kelas}` : 'Bukan Wali Kelas',
      `${row.classNames.length} Rombel`,
      `${row.assignments.length * JP_PER_WEEK} JTM`,
    ]
      .map(csvCell)
      .join(','),
  );
  const csv = `${[header.map(csvCell).join(','), ...lines].join('\n')}\n`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'matriks-penugasan-guru.csv';
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Fixed top-level tab strip for the staff workspace. Rendered once by the workspace chrome so the
 * tab geometry never depends on which view is painted underneath.
 *
 * @param props - Active tab, attention badge count, and tab change handler.
 * @returns The underline tab strip.
 */
function StaffTabBar(props: {
  attentionCount: number;
  tab: StaffTab;
  onTabChange: (tab: StaffTab) => void;
}) {
  const tabs: { key: StaffTab; label: string }[] = [
    { key: 'direktori', label: 'Direktori Personel' },
    { key: 'penugasan', label: 'Penugasan Akademik' },
  ];
  return (
    <div
      aria-label="Bagian Master Data Guru & Pegawai"
      className="flex items-center gap-2 border-b border-border-subtle"
      role="tablist"
    >
      {tabs.map((item) => {
        const active = props.tab === item.key;
        return (
          <button
            aria-selected={active}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 font-label-md text-label-md transition-colors ${
              active
                ? 'border-pine-deep font-semibold text-pine-deep'
                : 'border-transparent text-text-muted hover:text-text-primary'
            }`}
            key={item.key}
            onClick={() => {
              props.onTabChange(item.key);
            }}
            role="tab"
            type="button"
          >
            <span>{item.label}</span>
            {item.key === 'penugasan' && props.attentionCount > 0 ? (
              <span className="rounded-full border border-amber-gold bg-amber-surface px-2 py-0.5 font-caption text-caption text-amber-dark">
                {props.attentionCount} Perlu Perhatian
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Fixed perspective switcher for the academic assignment views. Always rendered in the same
 * position and order so switching perspective never moves the control itself.
 *
 * @param props - Active perspective and change handler.
 * @returns The segmented perspective control.
 */
function AssignmentPerspectiveSwitcher(props: {
  view: AssignmentView;
  onChange: (view: AssignmentView) => void;
}) {
  const options: { key: AssignmentView; label: string }[] = [
    { key: 'guru', label: 'Berdasarkan Guru' },
    { key: 'rombel', label: 'Berdasarkan Rombel' },
    { key: 'mapel', label: 'Berdasarkan Mata Pelajaran' },
  ];
  return (
    <div
      aria-label="Perspektif Penugasan"
      className="inline-flex shrink-0 rounded-xl border border-border-subtle bg-surface-container p-1"
      role="tablist"
    >
      {options.map((item) => {
        const active = props.view === item.key;
        return (
          <button
            aria-selected={active}
            className={`rounded-lg px-3 py-2 font-label-md text-label-md whitespace-nowrap transition-all min-[1400px]:px-4 ${
              active
                ? 'bg-surface-card font-semibold text-pine-deep shadow-sm'
                : 'font-medium text-text-muted hover:text-text-primary'
            }`}
            key={item.key}
            onClick={() => {
              props.onChange(item.key);
            }}
            role="tab"
            type="button"
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function AssignmentOverviewCards(props: {
  data: MasterData;
  teacherRows: TeacherAssignmentRow[];
  onFilterUnassigned: () => void;
  onHomeroom: (classId: number) => void;
}) {
  const totalTeachers = props.teacherRows.length;
  const unassignedCount = props.teacherRows.filter((row) => row.assignments.length === 0).length;
  const readyCount = totalTeachers - unassignedCount;
  const missingHomeroom = props.data.classes.filter((klass) => klass.wali_kelas_id === null);
  const homeroomReady = props.data.classes.length - missingHomeroom.length;
  const [firstMissing] = missingHomeroom;
  const missingText =
    missingHomeroom.length === 1
      ? `1 Rombel Tanpa Wali Kelas: ${firstMissing?.nama_kelas ?? ''}`
      : `${missingHomeroom.length} Rombel Tanpa Wali Kelas: ${missingHomeroom
          .map((klass) => klass.nama_kelas)
          .join(', ')}`;
  const distribution = buildSubjectDistribution(props.data);
  const maxCount = distribution[0]?.count ?? 1;
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="ambient-card flex flex-col justify-between rounded-[20px] bg-pine-deep p-6 text-on-primary shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-4">
        <div>
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-on-primary-container uppercase">
              Kesiapan Pengajar
            </span>
            <MasterIcon className="text-[22px] text-amber-gold" name="school" />
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-headline-lg text-headline-lg text-on-primary tabular-nums">
              {readyCount} / {totalTeachers}
            </span>
            <span className="font-body-md text-body-md text-on-primary-container">Guru</span>
          </div>
          <p className="mt-1 font-caption text-caption text-on-primary-container">
            Telah memiliki penugasan mengajar aktif
          </p>
        </div>
        <div className="mt-5 flex items-center justify-between gap-2 border-t border-pine-hover pt-4">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                unassignedCount > 0 ? 'bg-amber-gold' : 'bg-status-present'
              }`}
            />
            <span
              className={`font-label-md text-label-md font-semibold ${
                unassignedCount > 0 ? 'text-amber-gold' : 'text-on-primary-container'
              }`}
            >
              {unassignedCount > 0
                ? `${unassignedCount} Guru Belum Ada Penugasan`
                : 'Semua guru memiliki penugasan'}
            </span>
          </div>
          <button
            className="rounded-lg bg-pine-hover px-2.5 py-1 font-caption text-caption text-on-primary transition-colors hover:bg-amber-gold hover:text-pine-deep"
            onClick={props.onFilterUnassigned}
            type="button"
          >
            Lihat
          </button>
        </div>
      </div>
      <div className="ambient-card flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-4">
        <div>
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
              Wali Kelas Rombel
            </span>
            <MasterIcon className="text-[22px] text-pine-deep" name="meeting_room" />
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-headline-lg text-headline-lg text-text-primary tabular-nums">
              {homeroomReady} / {props.data.classes.length}
            </span>
            <span className="font-body-md text-body-md text-text-muted">Rombel</span>
          </div>
          <p className="mt-1 font-caption text-caption text-text-muted">
            Sudah memiliki wali kelas definitif
          </p>
        </div>
        {missingHomeroom.length > 0 ? (
          <div className="mt-5 flex items-center justify-between gap-2 rounded-xl border border-amber-gold bg-amber-surface px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <MasterIcon className="shrink-0 text-[18px] text-amber-dark" name="warning" />
              <span
                className="truncate font-caption text-caption font-semibold text-amber-dark"
                title={missingText}
              >
                {missingText}
              </span>
            </div>
            <button
              className="shrink-0 font-caption text-caption font-semibold text-pine-deep underline hover:text-pine-hover"
              onClick={() => {
                if (firstMissing) {
                  props.onHomeroom(firstMissing.id);
                }
              }}
              type="button"
            >
              Atur
            </button>
          </div>
        ) : (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-border-subtle bg-pine-light px-3.5 py-2.5">
            <MasterIcon className="text-[18px] text-pine-deep" name="check_circle" />
            <span className="font-caption text-caption font-semibold text-pine-deep">
              Semua rombel memiliki wali kelas
            </span>
          </div>
        )}
      </div>
      <div className="ambient-card flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
            Distribusi Guru per Mapel
          </span>
          <span className="font-caption text-caption text-text-muted">Top 5 Mapel</span>
        </div>
        <div className="space-y-2.5">
          {distribution.length === 0 ? (
            <p className="font-caption text-caption text-text-muted">
              Belum ada penugasan mata pelajaran.
            </p>
          ) : null}
          {distribution.map((item, index) => (
            <div key={item.subject.id}>
              <div className="mb-1 flex justify-between gap-2 font-caption text-caption">
                <span className="truncate font-medium text-text-primary" title={item.subject.nama}>
                  {item.subject.nama}
                </span>
                <span className="shrink-0 text-text-muted">{item.count} Guru</span>
              </div>
              <div className="h-2 w-full rounded-full bg-surface-container">
                <div
                  className={`h-2 rounded-full ${index < 3 ? 'bg-pine-deep' : 'bg-surface-tint'}`}
                  style={{
                    width: `${Math.max(12, Math.round((item.count / maxCount) * 85))}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AssignmentErrorNotice(props: { message: string | null }) {
  if (!props.message) {
    return null;
  }
  return (
    <p
      className="rounded-xl border border-border-subtle bg-amber-surface px-4 py-3 font-caption text-caption text-error"
      role="alert"
    >
      {props.message}
    </p>
  );
}

function homeroomOf(data: MasterData, klass: MasterClass) {
  return data.staff.find((staff) => staff.id === klass.wali_kelas_id);
}

function RombelClassItem(props: {
  data: MasterData;
  klass: MasterClass;
  selected: boolean;
  onSelect: () => void;
}) {
  const subjectCount = props.data.assignments.filter(
    (item) => item.class_id === props.klass.id,
  ).length;
  const homeroom = homeroomOf(props.data, props.klass);
  const missing = homeroom === undefined;
  let tone = 'border-border-subtle bg-canvas-base text-text-primary hover:bg-pine-light/60';
  if (props.selected) {
    tone = 'border-pine-deep bg-pine-deep text-on-primary shadow-sm hover:bg-pine-deep';
  } else if (missing) {
    tone = 'border-amber-gold bg-amber-surface text-text-primary hover:bg-amber-gold/20';
  }
  let subtitleTone = 'text-text-muted';
  if (props.selected) {
    subtitleTone = 'text-on-primary-container';
  } else if (missing) {
    subtitleTone = 'text-amber-dark';
  }
  const badgeTone = props.selected
    ? 'bg-pine-hover text-amber-gold'
    : 'border border-border-subtle bg-surface-card text-text-muted';
  return (
    <button
      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 ${tone}`}
      onClick={props.onSelect}
      type="button"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate font-label-md text-label-md font-bold">
            Kelas {props.klass.nama_kelas}
          </span>
          {missing ? (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-amber-gold"
              title="Belum Ada Wali Kelas"
            />
          ) : null}
        </div>
        <p className={`mt-0.5 truncate font-caption text-caption ${subtitleTone}`}>
          {homeroom ? `Wali: ${homeroom.nama}` : 'Belum ada Wali Kelas'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 font-caption text-caption ${badgeTone}`}>
          {subjectCount} Mapel
        </span>
        <MasterIcon
          className={`text-[18px] ${props.selected ? 'text-amber-gold' : 'text-text-muted'}`}
          name="chevron_right"
        />
      </div>
    </button>
  );
}

function RombelHomeroomCard(props: {
  klass: MasterClass;
  homeroom: MasterStaff | undefined;
  studentCount: number;
  onHomeroom: () => void;
}) {
  if (!props.homeroom) {
    return (
      <section className="ambient-card rounded-[20px] border border-amber-gold bg-amber-surface p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-amber-gold px-2.5 py-0.5 font-caption text-caption font-semibold text-pine-deep">
                Perlu Tindakan
              </span>
              <span className="font-caption text-caption text-amber-dark">
                {props.studentCount} Siswa Terdaftar
              </span>
            </div>
            <h3 className="font-headline-sm text-headline-sm text-text-primary">
              Kelas {props.klass.nama_kelas} — Wali Kelas Belum Ditetapkan
            </h3>
            <p className="font-label-md text-label-md text-amber-dark">
              Rombel ini belum memiliki Wali Kelas aktif. Segera tetapkan untuk kelengkapan presensi
              dan rapor.
            </p>
          </div>
          <button
            className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary transition-all hover:bg-pine-hover active:scale-[0.98]"
            onClick={props.onHomeroom}
            type="button"
          >
            <MasterIcon className="text-[18px]" name="person_add" />
            <span>+ Tetapkan Wali Kelas</span>
          </button>
        </div>
      </section>
    );
  }
  return (
    <section className="ambient-card rounded-[20px] bg-pine-deep p-6 text-on-primary">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-on-primary-fixed-variant bg-pine-hover">
            <MasterIcon className="text-[26px] text-amber-gold" filled name="account_circle" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-eyebrow text-eyebrow text-amber-gold uppercase">
                Kelas {props.klass.nama_kelas}
              </span>
              <span className="text-on-primary-container">•</span>
              <span className="font-caption text-caption text-on-primary-container">
                {props.studentCount} Siswa
              </span>
            </div>
            <h3 className="mt-0.5 font-headline-sm text-headline-sm text-on-primary">
              {props.homeroom.nama}
            </h3>
            <p className="font-caption text-caption text-on-primary-container">
              {props.homeroom.nip ? `Wali Kelas • NIP. ${props.homeroom.nip}` : 'Wali Kelas'}
            </p>
          </div>
        </div>
        <button
          className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-on-primary-fixed-variant bg-pine-hover px-4 font-label-md text-label-md font-medium text-on-primary transition-all hover:bg-on-primary-fixed-variant"
          onClick={props.onHomeroom}
          type="button"
        >
          <MasterIcon className="text-[17px]" name="edit" />
          <span>Ganti Wali Kelas</span>
        </button>
      </div>
    </section>
  );
}

function TeacherHomeroomStatus(props: { homeroom: MasterClass | undefined; unassigned: boolean }) {
  if (props.homeroom) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-present px-3 py-1 font-caption text-caption font-medium whitespace-nowrap text-text-primary">
        <MasterIcon className="text-[14px]" name="check" />
        <span>Wali Kelas {props.homeroom.nama_kelas}</span>
      </span>
    );
  }
  if (props.unassigned) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-status-sick px-3 py-1 font-caption text-caption font-medium whitespace-nowrap text-text-primary">
        <span>Bukan Wali Kelas</span>
      </span>
    );
  }
  return <span className="font-caption text-caption text-text-muted">Bukan Wali Kelas</span>;
}

function TeacherAssignmentRow(props: {
  row: TeacherAssignmentRow;
  onAssign: (staffId: number) => void;
}) {
  const { row } = props;
  const unassigned = row.assignments.length === 0;
  const shownSubjects = row.subjectNames.slice(0, 1);
  const hiddenSubjectCount = row.subjectNames.length - shownSubjects.length;
  const shownClasses = row.classNames.slice(0, 3);
  const hiddenClassCount = row.classNames.length - shownClasses.length;
  return (
    <tr
      className={`transition-colors duration-150 ${
        unassigned ? 'bg-amber-surface/40 hover:bg-amber-surface/70' : 'hover:bg-canvas-base'
      }`}
    >
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- Table cell text is nested in the identity block. */}
      <td className="px-4 py-4 min-[1400px]:px-6">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-label-md text-label-md font-bold ${
              unassigned
                ? 'border border-amber-gold bg-amber-surface text-amber-dark'
                : 'bg-pine-light text-pine-deep'
            }`}
          >
            {initialsOf(row.staff.nama)}
          </div>
          <div className="min-w-0">
            <p className="font-label-md text-label-md font-semibold text-text-primary">
              {row.staff.nama}
            </p>
            <p className="font-caption text-caption text-text-muted">
              {row.staff.nip ? `NIP. ${row.staff.nip}` : row.staff.username}
            </p>
          </div>
        </div>
      </td>
      <td className="px-3 py-4 min-[1400px]:px-4">
        {shownSubjects.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {shownSubjects.map((name) => (
              <span
                className="rounded-full bg-pine-light px-3 py-1 font-caption text-caption font-medium whitespace-nowrap text-pine-deep"
                key={name}
              >
                {name}
              </span>
            ))}
            {hiddenSubjectCount > 0 ? (
              <span
                className="rounded-full bg-surface-container px-3 py-1 font-caption text-caption font-medium whitespace-nowrap text-text-muted"
                title={row.subjectNames.join(', ')}
              >
                +{hiddenSubjectCount}
              </span>
            ) : null}
          </div>
        ) : (
          <span className="font-caption text-caption text-text-muted italic">Belum ditentukan</span>
        )}
      </td>
      <td className="px-3 py-4 min-[1400px]:px-4">
        {shownClasses.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {shownClasses.map((name) => (
              <span
                className="rounded-md bg-surface-container px-2.5 py-0.5 font-caption text-caption whitespace-nowrap text-text-primary"
                key={name}
              >
                {name}
              </span>
            ))}
            {hiddenClassCount > 0 ? (
              <span
                className="rounded-md bg-surface-container px-2.5 py-0.5 font-caption text-caption whitespace-nowrap text-text-muted"
                title={row.classNames.slice(shownClasses.length).join(', ')}
              >
                +{hiddenClassCount}
              </span>
            ) : null}
          </div>
        ) : (
          <span className="font-caption text-caption text-text-muted">—</span>
        )}
      </td>
      <td className="px-3 py-4 min-[1400px]:px-4">
        <TeacherHomeroomStatus homeroom={row.homeroom} unassigned={unassigned} />
      </td>
      <td className="px-3 py-4 min-[1400px]:px-4">
        {unassigned ? (
          <span className="rounded-full border border-amber-gold bg-amber-surface px-2.5 py-1 font-caption text-caption font-semibold text-amber-dark">
            0 Penugasan
          </span>
        ) : (
          <span className="font-label-md text-label-md font-semibold whitespace-nowrap text-text-primary">
            {row.classNames.length} Rombel ({row.assignments.length * JP_PER_WEEK} JTM)
          </span>
        )}
      </td>
      <td className="px-4 py-4 text-right min-[1400px]:px-6">
        <button
          className={`rounded-xl px-3 py-2 font-caption text-caption font-semibold whitespace-nowrap transition-all min-[1400px]:px-3.5 ${
            unassigned
              ? 'bg-amber-gold text-pine-deep hover:bg-amber-hover'
              : 'border border-border-control bg-surface-card text-pine-deep hover:bg-pine-light'
          }`}
          onClick={() => {
            props.onAssign(row.staff.id);
          }}
          type="button"
        >
          + Tambah / Edit Penugasan
        </button>
      </td>
    </tr>
  );
}

function GuruAssignmentsPanel(props: {
  rows: TeacherAssignmentRow[];
  totalTeachers: number;
  unassignedCount: number;
  filter: TeacherFilter;
  search: string;
  onFilter: (filter: TeacherFilter) => void;
  onSearch: (value: string) => void;
  onAssign: (staffId: number) => void;
}) {
  const query = props.search.trim().toLowerCase();
  const visibleRows = props.rows.filter((row) => {
    if (props.filter === 'unassigned' && row.assignments.length > 0) {
      return false;
    }
    if (query.length === 0) {
      return true;
    }
    return `${row.staff.nama} ${row.staff.nip ?? ''} ${row.staff.username} ${row.subjectNames.join(' ')}`
      .toLowerCase()
      .includes(query);
  });
  const allActive = props.filter === 'all';
  const unassignedActive = props.filter === 'unassigned';
  return (
    <section className="ambient-card overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle p-6 md:flex-row md:items-center">
        <div className="relative w-full md:w-80">
          <MasterIcon
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[20px] text-text-muted"
            name="search"
          />
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card pr-4 pl-10 font-label-md text-label-md text-text-primary transition-all placeholder:text-text-muted focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
            onChange={(event) => {
              props.onSearch(event.currentTarget.value);
            }}
            placeholder="Cari nama guru atau mata pelajaran..."
            type="text"
            value={props.search}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className={`rounded-full px-4 py-2 font-caption text-caption transition-all ${
              allActive
                ? 'bg-pine-deep font-semibold text-on-primary'
                : 'border border-border-control bg-surface-card font-medium text-text-primary hover:bg-pine-light'
            }`}
            onClick={() => {
              props.onFilter('all');
            }}
            type="button"
          >
            Semua ({props.totalTeachers})
          </button>
          <button
            className={`flex items-center gap-1.5 rounded-full px-4 py-2 font-caption text-caption transition-all ${
              unassignedActive
                ? 'bg-pine-deep font-semibold text-on-primary'
                : 'border border-border-control bg-surface-card font-medium text-text-primary hover:bg-pine-light'
            }`}
            onClick={() => {
              props.onFilter('unassigned');
            }}
            type="button"
          >
            <span className="h-2 w-2 rounded-full bg-amber-gold" />
            <span>Belum Ada Penugasan ({props.unassignedCount})</span>
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border-subtle bg-canvas-base">
              <th className="px-3 py-3.5 font-eyebrow text-eyebrow text-text-muted uppercase min-[1400px]:px-5">
                Nama Guru
              </th>
              <th className="px-3 py-3.5 font-eyebrow text-eyebrow text-text-muted uppercase min-[1400px]:px-4">
                Mata Pelajaran Diampu
              </th>
              <th className="px-3 py-3.5 font-eyebrow text-eyebrow text-text-muted uppercase min-[1400px]:px-4">
                Rombel Diajar
              </th>
              <th className="px-3 py-3.5 font-eyebrow text-eyebrow text-text-muted uppercase min-[1400px]:px-4">
                Status Wali Kelas
              </th>
              <th className="px-3 py-3.5 font-eyebrow text-eyebrow text-text-muted uppercase min-[1400px]:px-4">
                Jumlah Penugasan
              </th>
              <th className="px-3 py-3.5 text-right font-eyebrow text-eyebrow text-text-muted uppercase min-[1400px]:px-5">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  className="px-6 py-8 text-center font-caption text-caption text-text-muted"
                  colSpan={6}
                >
                  Tidak ada guru yang sesuai.
                </td>
              </tr>
            ) : null}
            {visibleRows.map((row) => (
              <TeacherAssignmentRow key={row.staff.id} onAssign={props.onAssign} row={row} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function GuruAssignmentsView(props: {
  data: MasterData;
  teacherRows: TeacherAssignmentRow[];
  teachers: MasterStaff[];
  unassignedCount: number;
  filter: TeacherFilter;
  search: string;
  removeError: string | null;
  view: AssignmentView;
  onChangeView: (view: AssignmentView) => void;
  onFilter: (filter: TeacherFilter) => void;
  onSearch: (value: string) => void;
  onFilterUnassigned: () => void;
  onModal: (modal: AssignModal) => void;
  onHomeroom: (classId: number) => void;
  onAssign: (staffId: number) => void;
  onExport: () => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AssignmentPerspectiveSwitcher onChange={props.onChangeView} view={props.view} />
        <div className="flex flex-wrap items-center gap-2">
          <MasterSecondaryButton icon="download" onClick={props.onExport}>
            Ekspor Matriks
          </MasterSecondaryButton>
          <MasterButton
            icon="add"
            onClick={() => {
              props.onModal({ staffId: props.teachers[0]?.id ?? 0, type: 'assign' });
            }}
          >
            Tambah Penugasan
          </MasterButton>
        </div>
      </div>

      <section aria-label="Ringkasan Penugasan Akademik">
        <AssignmentOverviewCards
          data={props.data}
          onFilterUnassigned={props.onFilterUnassigned}
          onHomeroom={props.onHomeroom}
          teacherRows={props.teacherRows}
        />
      </section>

      <AssignmentErrorNotice message={props.removeError} />

      <GuruAssignmentsPanel
        filter={props.filter}
        onAssign={props.onAssign}
        onFilter={props.onFilter}
        onSearch={props.onSearch}
        rows={props.teacherRows}
        search={props.search}
        totalTeachers={props.teachers.length}
        unassignedCount={props.unassignedCount}
      />
    </div>
  );
}

function RombelAssignmentsView(props: {
  data: MasterData;
  view: AssignmentView;
  removeError: string | null;
  removingId: number | null;
  onChangeView: (view: AssignmentView) => void;
  onModal: (modal: AssignModal) => void;
  onUnassign: (item: MasterData['assignments'][number]) => void;
}) {
  const gradeOptions = [...new Set(props.data.classes.map((klass) => klass.tingkat))].toSorted(
    (left, right) => left - right,
  );
  const [gradeFilter, setGradeFilter] = useState<number | 'all'>('all');
  const [completenessFilter, setCompletenessFilter] = useState<RombelFilter>('all');
  const [selectedClassId, setSelectedClassId] = useState<number>(
    () =>
      (props.data.classes.find((klass) => klass.wali_kelas_id === null) ?? props.data.classes[0])
        ?.id ?? 0,
  );
  const missingCount = props.data.classes.filter((klass) => klass.wali_kelas_id === null).length;
  const filteredClasses = props.data.classes.filter((klass) => {
    if (gradeFilter !== 'all' && klass.tingkat !== gradeFilter) {
      return false;
    }
    if (completenessFilter === 'missing_wali' && klass.wali_kelas_id !== null) {
      return false;
    }
    return true;
  });
  const selectedClass = props.data.classes.find((klass) => klass.id === selectedClassId);
  const homeroom = selectedClass ? homeroomOf(props.data, selectedClass) : undefined;
  const studentCount = selectedClass
    ? props.data.students.filter(
        (student) => student.class_id === selectedClass.id && student.is_active,
      ).length
    : 0;
  const selectedItems = selectedClass
    ? props.data.assignments.filter((item) => item.class_id === selectedClass.id)
    : [];
  return (
    <div className="space-y-6">
      {missingCount > 0 ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-gold bg-amber-surface px-4 py-2.5">
          <MasterIcon className="text-[18px] text-amber-dark" filled name="warning" />
          <span className="font-label-md text-label-md text-amber-dark">
            <strong>{missingCount} Rombel</strong> belum memiliki Wali Kelas
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-pine-light px-4 py-2.5">
          <MasterIcon className="text-[18px] text-pine-deep" name="check_circle" />
          <span className="font-label-md text-label-md text-pine-deep">
            Semua {props.data.classes.length} Rombel memiliki Wali Kelas
          </span>
        </div>
      )}

      <AssignmentPerspectiveSwitcher onChange={props.onChangeView} view={props.view} />

      <section className="ambient-card flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-4 md:flex-row md:items-center md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-caption text-caption text-text-muted">Tingkat Kelas:</span>
          <button
            className={`rounded-full px-3.5 py-1.5 font-label-md text-label-md transition-all ${
              gradeFilter === 'all'
                ? 'bg-pine-deep text-on-primary'
                : 'border border-border-control bg-canvas-base text-text-primary hover:bg-pine-light'
            }`}
            onClick={() => {
              setGradeFilter('all');
            }}
            type="button"
          >
            Semua
          </button>
          {gradeOptions.map((level) => (
            <button
              className={`rounded-full px-3.5 py-1.5 font-label-md text-label-md transition-all ${
                gradeFilter === level
                  ? 'bg-pine-deep text-on-primary'
                  : 'border border-border-control bg-canvas-base text-text-primary hover:bg-pine-light'
              }`}
              key={level}
              onClick={() => {
                setGradeFilter(level);
              }}
              type="button"
            >
              Kelas {level}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-caption text-caption text-text-muted">Kelengkapan:</span>
          <button
            className={`rounded-full px-3.5 py-1.5 font-label-md text-label-md transition-all ${
              completenessFilter === 'all'
                ? 'bg-pine-deep text-on-primary'
                : 'border border-border-control bg-canvas-base text-text-primary hover:bg-pine-light'
            }`}
            onClick={() => {
              setCompletenessFilter('all');
            }}
            type="button"
          >
            Semua Rombel
          </button>
          <button
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label-md text-label-md transition-all ${
              completenessFilter === 'missing_wali'
                ? 'bg-pine-deep text-on-primary'
                : 'border border-amber-gold bg-amber-surface text-amber-dark hover:bg-amber-gold/20'
            }`}
            onClick={() => {
              setCompletenessFilter('missing_wali');
            }}
            type="button"
          >
            <span className="h-2 w-2 rounded-full bg-amber-gold" />
            <span>Belum Ada Wali Kelas</span>
          </button>
        </div>
      </section>

      <AssignmentErrorNotice message={props.removeError} />

      <section className="grid grid-cols-1 items-start gap-gutter lg:grid-cols-12">
        <div className="ambient-card space-y-3 rounded-[20px] border border-border-subtle bg-surface-card p-4 md:p-5 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-border-subtle px-1 pb-2">
            <h3 className="font-label-md text-label-md font-semibold text-text-primary">
              Daftar Rombongan Belajar
            </h3>
            <span className="font-caption text-caption text-text-muted">
              {filteredClasses.length} Rombel
            </span>
          </div>
          <div className="max-h-[620px] space-y-2 overflow-y-auto pr-1">
            {filteredClasses.length === 0 ? (
              <div className="space-y-2 py-10 text-center">
                <MasterIcon className="text-[32px] text-text-muted" name="search_off" />
                <p className="font-label-md text-label-md text-text-muted">
                  Tidak ada rombel yang sesuai filter.
                </p>
              </div>
            ) : null}
            {filteredClasses.map((klass) => (
              <RombelClassItem
                data={props.data}
                key={klass.id}
                klass={klass}
                onSelect={() => {
                  setSelectedClassId(klass.id);
                }}
                selected={klass.id === selectedClassId}
              />
            ))}
          </div>
        </div>
        <div className="space-y-6 lg:col-span-8">
          {selectedClass ? (
            <RombelHomeroomCard
              homeroom={homeroom}
              klass={selectedClass}
              onHomeroom={() => {
                props.onModal({
                  classId: selectedClass.id,
                  staffId: homeroom?.id,
                  type: 'homeroom',
                });
              }}
              studentCount={studentCount}
            />
          ) : null}
          <section className="ambient-card space-y-5 rounded-[20px] border border-border-subtle bg-surface-card p-6">
            <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-headline-sm text-headline-sm text-text-primary">
                    Guru Pengampu &amp; Mata Pelajaran
                  </h3>
                  <span className="rounded-full bg-pine-light px-2.5 py-0.5 font-caption text-caption font-semibold text-pine-deep">
                    {selectedItems.length} Mapel
                  </span>
                </div>
                <p className="mt-0.5 font-label-md text-label-md text-text-muted">
                  Daftar penugasan guru pengajar aktif pada rombongan belajar terpilih.
                </p>
              </div>
              <button
                className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-gold px-5 font-label-md text-label-md font-semibold text-pine-deep transition-all hover:bg-amber-hover active:scale-[0.98]"
                disabled={!selectedClass}
                onClick={() => {
                  if (selectedClass) {
                    props.onModal({ classId: selectedClass.id, type: 'assign' });
                  }
                }}
                type="button"
              >
                <MasterIcon className="text-[18px]" name="add" />
                <span>Tambah Penugasan Mapel</span>
              </button>
            </div>
            <div className="divide-y divide-border-subtle">
              {selectedItems.length === 0 ? (
                <div className="space-y-2 py-10 text-center">
                  <MasterIcon className="text-[32px] text-text-muted" name="menu_book" />
                  <p className="font-label-md text-label-md text-text-muted">
                    Belum ada guru pengampu yang ditugaskan pada rombel ini.
                  </p>
                </div>
              ) : null}
              {selectedItems.map((item) => {
                const subject = props.data.subjects.find((subj) => subj.id === item.subject_id);
                const teacher = props.data.staff.find((staff) => staff.id === item.teacher_id);
                return (
                  <div
                    className="-mx-2 flex min-h-[64px] flex-col justify-between gap-3 rounded-xl px-2 py-3.5 transition-colors hover:bg-canvas-base sm:flex-row sm:items-center"
                    key={item.id}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pine-light text-pine-deep">
                        <MasterIcon className="text-[18px]" name="menu_book" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-label-md text-label-md font-semibold text-text-primary">
                          {subject?.nama ?? `Mapel #${item.subject_id}`}
                        </div>
                        <div className="truncate font-caption text-caption text-text-muted">
                          {teacher?.nama ?? `Guru #${item.teacher_id}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                      <span className="rounded-full bg-status-present px-3 py-1 font-caption text-caption font-medium text-text-primary">
                        {JP_PER_WEEK} JP / Minggu
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          className="flex h-9 items-center gap-1 rounded-lg border border-border-control bg-surface-card px-3 font-caption text-caption font-medium text-pine-deep transition-all hover:bg-pine-light"
                          onClick={() => {
                            props.onModal({
                              classId: item.class_id,
                              staffId: item.teacher_id,
                              subjectId: item.subject_id,
                              type: 'assign',
                            });
                          }}
                          title="Edit Penugasan"
                          type="button"
                        >
                          <MasterIcon className="text-[15px]" name="edit" />
                          <span>Edit</span>
                        </button>
                        <button
                          className="flex h-9 items-center gap-1 rounded-lg border border-border-control bg-surface-card px-3 font-caption text-caption font-medium text-error transition-all hover:bg-error-container disabled:opacity-50"
                          disabled={props.removingId === item.id}
                          onClick={() => {
                            props.onUnassign(item);
                          }}
                          title="Hapus Penugasan"
                          type="button"
                        >
                          <MasterIcon className="text-[15px]" name="delete" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}

function compactClassNames(classNames: string[]) {
  if (classNames.length <= 3) {
    return classNames.join(', ');
  }
  return `${classNames.slice(0, 3).join(', ')} +${classNames.length - 3}`;
}

function MapelAssignmentsView(props: {
  data: MasterData;
  view: AssignmentView;
  onChangeView: (view: AssignmentView) => void;
  onModal: (modal: AssignModal) => void;
  onExport: () => void;
}) {
  const activeSubjects = props.data.subjects.filter((subject) => subject.is_active);
  const subjectOptions = activeSubjects.length > 0 ? activeSubjects : props.data.subjects;
  const gradeOptions = [...new Set(props.data.classes.map((klass) => klass.tingkat))].toSorted(
    (left, right) => left - right,
  );
  const [subjectSearch, setSubjectSearch] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(
    () => subjectOptions[0]?.id ?? 0,
  );
  const [rombelGradeFilter, setRombelGradeFilter] = useState<number | 'all'>('all');
  const query = subjectSearch.trim().toLowerCase();
  const visibleSubjects = subjectOptions.filter((subject) =>
    `${subject.kode} ${subject.nama}`.toLowerCase().includes(query),
  );
  const selectedSubject =
    subjectOptions.find((subject) => subject.id === selectedSubjectId) ?? subjectOptions[0];
  const classMap = new Map(props.data.classes.map((klass) => [klass.id, klass]));
  const staffMap = new Map(props.data.staff.map((staff) => [staff.id, staff]));
  const items = selectedSubject
    ? props.data.assignments.filter((item) => item.subject_id === selectedSubject.id)
    : [];
  const teacherGroups = new Map<number, MasterData['assignments']>();
  for (const item of items) {
    const group = teacherGroups.get(item.teacher_id) ?? [];
    group.push(item);
    teacherGroups.set(item.teacher_id, group);
  }
  const teacherCards = [...teacherGroups.entries()]
    .map(([teacherId, group]) => {
      const staff = staffMap.get(teacherId);
      const classNames = [
        ...new Set(
          group
            .map((item) => classMap.get(item.class_id)?.nama_kelas)
            .filter((name): name is string => name !== undefined),
        ),
      ];
      return { staff, teacherId, group, classNames };
    })
    .toSorted(
      (left, right) =>
        right.group.length - left.group.length ||
        (left.staff?.nama ?? '').localeCompare(right.staff?.nama ?? '', 'id'),
    );
  const coveredClassCount = new Set(items.map((item) => item.class_id)).size;
  const totalJp = items.length * JP_PER_WEEK;
  const tableRows = items
    .map((item) => ({
      item,
      klass: classMap.get(item.class_id),
      teacher: staffMap.get(item.teacher_id),
    }))
    .filter((row) => rombelGradeFilter === 'all' || row.klass?.tingkat === rombelGradeFilter)
    .toSorted((left, right) =>
      (left.klass?.nama_kelas ?? '').localeCompare(right.klass?.nama_kelas ?? '', 'id'),
    );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AssignmentPerspectiveSwitcher onChange={props.onChangeView} view={props.view} />
        <div className="flex flex-wrap items-center gap-2">
          <MasterSecondaryButton icon="download" onClick={props.onExport}>
            Ekspor Matriks
          </MasterSecondaryButton>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-gutter lg:grid-cols-12">
        <section
          aria-label="Daftar Mata Pelajaran"
          className="ambient-card rounded-[20px] border border-border-subtle bg-surface-card p-6 lg:col-span-4"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-headline-sm text-headline-sm text-text-primary">Mata Pelajaran</h3>
            <span className="rounded-full bg-pine-light px-2.5 py-1 font-caption text-caption text-pine-deep">
              {subjectOptions.length} Mapel
            </span>
          </div>
          <div className="relative mb-4">
            <MasterIcon
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-text-muted"
              name="search"
            />
            <input
              className="h-11 w-full rounded-xl border border-border-control bg-canvas-base pr-3 pl-9 font-label-md text-label-md text-text-primary transition-all placeholder:text-text-muted focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
              onChange={(event) => {
                setSubjectSearch(event.currentTarget.value);
              }}
              placeholder="Filter mata pelajaran..."
              type="text"
              value={subjectSearch}
            />
          </div>
          <div className="flex max-h-[620px] flex-col gap-2 overflow-y-auto pr-1">
            {visibleSubjects.length === 0 ? (
              <p className="py-6 text-center font-label-md text-label-md text-text-muted">
                Mata pelajaran tidak ditemukan.
              </p>
            ) : null}
            {visibleSubjects.map((subject) => {
              const subjectItems = props.data.assignments.filter(
                (item) => item.subject_id === subject.id,
              );
              const teacherCount = new Set(subjectItems.map((item) => item.teacher_id)).size;
              const classCount = new Set(subjectItems.map((item) => item.class_id)).size;
              const selected = subject.id === selectedSubject?.id;
              const metaTone = selected ? 'text-amber-gold' : 'text-text-muted';
              const dividerTone = selected ? 'border-on-primary/15' : 'border-border-subtle';
              const countTone = selected ? 'text-on-primary' : 'text-text-muted';
              const iconTone = selected ? 'text-amber-gold' : 'text-pine-deep';
              return (
                <button
                  className={`w-full rounded-xl p-4 text-left transition-all duration-150 active:scale-[0.98] ${
                    selected
                      ? 'bg-primary-container text-on-primary'
                      : 'border border-border-subtle bg-canvas-base text-text-primary hover:bg-pine-light/60'
                  }`}
                  key={subject.id}
                  onClick={() => {
                    setSelectedSubjectId(subject.id);
                    setRombelGradeFilter('all');
                  }}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className={`mb-0.5 block font-caption text-caption ${metaTone}`}>
                        {subject.kode} • Wajib Nasional
                      </span>
                      <span
                        className={`block font-label-md text-label-md font-semibold ${
                          selected ? 'text-on-primary' : ''
                        }`}
                      >
                        {subject.nama}
                      </span>
                    </div>
                    <MasterIcon
                      className={`text-[20px] ${selected ? 'text-amber-gold' : 'text-text-muted'}`}
                      name="chevron_right"
                    />
                  </div>
                  <div
                    className={`mt-3 flex items-center gap-4 border-t pt-2.5 font-caption text-caption ${dividerTone} ${countTone}`}
                  >
                    <span
                      className={`flex items-center gap-1 ${selected ? 'text-on-primary' : ''}`}
                    >
                      <MasterIcon className={`text-[14px] ${iconTone}`} name="person" />
                      {teacherCount} Guru Pengampu
                    </span>
                    <span
                      className={`flex items-center gap-1 ${selected ? 'text-on-primary' : ''}`}
                    >
                      <MasterIcon className={`text-[14px] ${iconTone}`} name="meeting_room" />
                      {classCount} Rombel
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section
          aria-label="Detail Mata Pelajaran Terpilih"
          className="flex flex-col gap-6 lg:col-span-8"
        >
          {selectedSubject ? (
            <>
              <div className="ambient-card rounded-[20px] bg-primary-container p-6 text-on-primary md:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div>
                    <div className="mb-1 flex items-center gap-2">
                      <span className="rounded-full bg-pine-hover px-2.5 py-0.5 font-caption text-caption text-amber-gold">
                        {selectedSubject.kode}
                      </span>
                      <span className="font-caption text-caption text-on-primary-container">
                        Kurikulum Merdeka • {JP_PER_WEEK} JP / Minggu
                      </span>
                    </div>
                    <h3 className="font-headline-lg text-headline-lg text-on-primary">
                      {selectedSubject.nama}
                    </h3>
                  </div>
                  <button
                    className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-gold px-5 font-label-md text-label-md font-semibold text-pine-deep transition-all hover:bg-amber-hover active:scale-[0.98]"
                    onClick={() => {
                      props.onModal({ subjectId: selectedSubject.id, type: 'assign' });
                    }}
                    type="button"
                  >
                    <span>+ Tugaskan Guru ke Mapel Ini</span>
                  </button>
                </div>
                <div className="mt-6 grid grid-cols-3 gap-4 border-t border-on-primary/15 pt-6">
                  <div>
                    <span className="block font-caption text-caption text-on-primary-container">
                      Guru Pengampu
                    </span>
                    <span className="mt-0.5 block font-headline-sm text-headline-sm text-amber-gold">
                      {teacherCards.length} Guru
                    </span>
                  </div>
                  <div>
                    <span className="block font-caption text-caption text-on-primary-container">
                      Rombel Tercover
                    </span>
                    <span className="mt-0.5 block font-headline-sm text-headline-sm text-on-primary">
                      {coveredClassCount} / {props.data.classes.length} Rombel
                    </span>
                  </div>
                  <div>
                    <span className="block font-caption text-caption text-on-primary-container">
                      Total Beban Mengajar
                    </span>
                    <span className="mt-0.5 block font-headline-sm text-headline-sm text-on-primary">
                      {totalJp} JP
                    </span>
                  </div>
                </div>
              </div>

              <div className="ambient-card rounded-[20px] border border-border-subtle bg-surface-card p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h4 className="font-headline-sm text-headline-sm text-text-primary">
                      Daftar Guru Pengampu
                    </h4>
                    <p className="mt-0.5 font-caption text-caption text-text-muted">
                      Tenaga pendidik yang ditugaskan mengampu mata pelajaran ini
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {teacherCards.length === 0 ? (
                    <p className="col-span-full py-8 text-center font-caption text-caption text-text-muted">
                      Belum ada guru pengampu untuk mata pelajaran ini.
                    </p>
                  ) : null}
                  {teacherCards.map((card, index) => {
                    const teacherName = card.staff?.nama ?? `Guru #${card.teacherId}`;
                    const badgeLabel = card.staff
                      ? (card.staff.jabatan ?? roleLabel(card.staff))
                      : 'Guru';
                    const badgeTone =
                      index === 0
                        ? 'border border-amber-gold bg-amber-surface text-amber-dark'
                        : 'bg-status-present text-text-primary';
                    return (
                      <div
                        className="flex items-start gap-4 rounded-xl border border-border-subtle bg-canvas-base p-4 transition-all hover:border-pine-deep/40"
                        key={card.teacherId}
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border-control bg-pine-light font-label-md text-label-md font-bold text-pine-deep">
                          {initialsOf(teacherName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate font-label-md text-label-md font-semibold text-text-primary">
                              {teacherName}
                            </p>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 font-caption text-caption ${badgeTone}`}
                            >
                              {badgeLabel}
                            </span>
                          </div>
                          <p className="mt-0.5 font-caption text-caption text-text-muted">
                            {card.staff?.nip
                              ? `NIP. ${card.staff.nip}`
                              : (card.staff?.username ?? '—')}
                          </p>
                          <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2">
                            <span className="font-caption text-caption font-semibold text-pine-deep">
                              {card.group.length * JP_PER_WEEK} JP • {card.classNames.length} Rombel
                            </span>
                            <span
                              className="truncate font-caption text-caption text-text-muted"
                              title={card.classNames.join(', ')}
                            >
                              {compactClassNames(card.classNames)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="ambient-card rounded-[20px] border border-border-subtle bg-surface-card p-6">
                <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h4 className="font-headline-sm text-headline-sm text-text-primary">
                      Daftar Rombel &amp; Guru Pengampu
                    </h4>
                    <p className="mt-0.5 font-caption text-caption text-text-muted">
                      Pemetaan rombongan belajar yang menerima mata pelajaran ini
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      className={`rounded-full px-3 py-1 font-caption text-caption ${
                        rombelGradeFilter === 'all'
                          ? 'bg-pine-deep text-on-primary'
                          : 'border border-border-subtle bg-canvas-base text-text-muted'
                      }`}
                      onClick={() => {
                        setRombelGradeFilter('all');
                      }}
                      type="button"
                    >
                      Semua ({items.length})
                    </button>
                    {gradeOptions.map((level) => (
                      <button
                        className={`rounded-full px-3 py-1 font-caption text-caption ${
                          rombelGradeFilter === level
                            ? 'bg-pine-deep text-on-primary'
                            : 'border border-border-subtle bg-canvas-base text-text-muted'
                        }`}
                        key={level}
                        onClick={() => {
                          setRombelGradeFilter(level);
                        }}
                        type="button"
                      >
                        Kelas {level}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border-subtle font-caption text-caption text-text-muted">
                        <th className="py-3 pr-2 font-semibold min-[1400px]:pr-4">Rombel</th>
                        <th className="px-2 py-3 font-semibold min-[1400px]:px-4">Tingkat</th>
                        <th className="px-2 py-3 font-semibold min-[1400px]:px-4">Guru Pengampu</th>
                        <th className="px-2 py-3 font-semibold min-[1400px]:px-4">Beban</th>
                        <th className="py-3 pl-2 text-right font-semibold min-[1400px]:pl-4">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle font-label-md text-label-md">
                      {tableRows.length === 0 ? (
                        <tr>
                          <td
                            className="py-8 text-center font-caption text-caption text-text-muted"
                            colSpan={5}
                          >
                            Belum ada penugasan rombel untuk mata pelajaran ini.
                          </td>
                        </tr>
                      ) : null}
                      {tableRows.map((row) => (
                        <tr className="transition-colors hover:bg-canvas-base" key={row.item.id}>
                          <td className="py-3.5 pr-2 font-semibold whitespace-nowrap text-text-primary min-[1400px]:pr-4">
                            Kelas {row.klass?.nama_kelas ?? `#${row.item.class_id}`}
                          </td>
                          <td className="px-2 py-3.5 whitespace-nowrap text-text-muted min-[1400px]:px-4">
                            Tingkat {row.klass?.tingkat ?? '—'}
                          </td>
                          <td className="px-2 py-3.5 text-text-primary min-[1400px]:px-4">
                            {row.teacher?.nama ?? `Guru #${row.item.teacher_id}`}
                          </td>
                          <td className="px-2 py-3.5 whitespace-nowrap text-text-muted min-[1400px]:px-4">
                            {JP_PER_WEEK} JP/mg
                          </td>
                          <td className="py-3.5 pl-2 text-right min-[1400px]:pl-4">
                            <span className="inline-flex items-center gap-1 rounded-full bg-status-present px-3 py-1 font-caption text-caption whitespace-nowrap text-text-primary">
                              ✓ Tercover
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <p className="font-caption text-caption text-text-muted">Belum ada mata pelajaran.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function AssignByView(props: {
  data: MasterData;
  onModal: (modal: AssignModal) => void;
  onRefresh: () => Promise<void>;
}) {
  const [view, setView] = useState<AssignmentView>('guru');
  const [guruFilter, setGuruFilter] = useState<TeacherFilter>('all');
  const [guruSearch, setGuruSearch] = useState('');
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const teachers = activeStaff(props.data).filter(isGuru);
  const teacherRows = buildTeacherAssignmentRows(props.data, teachers);
  const unassignedCount = teacherRows.filter((row) => row.assignments.length === 0).length;
  const removeAssignment = async (item: MasterData['assignments'][number]) => {
    setRemovingId(item.id);
    setRemoveError(null);
    try {
      await unassignSubject({ classId: item.class_id, subjectId: item.subject_id });
      await props.onRefresh();
    } catch (error) {
      setRemoveError(
        error instanceof PresensiApiError && (error.status === 409 || error.status === 422)
          ? 'Penugasan tidak dapat dilepas karena sudah memiliki data presensi.'
          : 'Penugasan gagal dilepas.',
      );
    } finally {
      setRemovingId(null);
    }
  };
  const changeView = (next: AssignmentView) => {
    setRemoveError(null);
    setView(next);
  };
  const exportRows = () => {
    exportTeacherAssignmentMatrix(teacherRows);
  };
  return (
    <>
      {view === 'guru' ? (
        <GuruAssignmentsView
          data={props.data}
          filter={guruFilter}
          onChangeView={changeView}
          onExport={exportRows}
          onFilter={setGuruFilter}
          onFilterUnassigned={() => {
            setGuruFilter('unassigned');
            setGuruSearch('');
          }}
          onHomeroom={(classId) => {
            props.onModal({ classId, type: 'homeroom' });
          }}
          onAssign={(staffId) => {
            props.onModal({ staffId, type: 'assign' });
          }}
          onModal={props.onModal}
          onSearch={setGuruSearch}
          removeError={removeError}
          search={guruSearch}
          teacherRows={teacherRows}
          teachers={teachers}
          unassignedCount={unassignedCount}
          view={view}
        />
      ) : null}
      {view === 'rombel' ? (
        <RombelAssignmentsView
          data={props.data}
          onChangeView={changeView}
          onModal={props.onModal}
          onUnassign={(item) => {
            void removeAssignment(item);
          }}
          removeError={removeError}
          removingId={removingId}
          view={view}
        />
      ) : null}
      {view === 'mapel' ? (
        <MapelAssignmentsView
          data={props.data}
          onChangeView={changeView}
          onExport={exportRows}
          onModal={props.onModal}
          view={view}
        />
      ) : null}
    </>
  );
}

function AssignModalView(props: {
  data: MasterData;
  modal: AssignmentModal;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onAssign: (input: { staffId: number; subjectId: number; classId: number }) => void;
  onHomeroom: (input: { classId: number; staffId: number | null }) => void;
}) {
  const teachers = activeStaff(props.data).filter(isGuru);
  const activeSubjects = props.data.subjects.filter((subject) => subject.is_active);
  const [staffId, setStaffId] = useState(() => props.modal.staffId ?? teachers[0]?.id ?? 0);
  const [subjectId, setSubjectId] = useState(
    () =>
      (props.modal.type === 'assign' ? props.modal.subjectId : undefined) ??
      activeSubjects[0]?.id ??
      0,
  );
  const { modal } = props;
  const [classId, setClassId] = useState(() => modal.classId ?? props.data.classes[0]?.id ?? 0);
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
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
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
              {props.modal.type === 'homeroom' ? (
                <option value={0}>— Lepas wali kelas —</option>
              ) : null}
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
                  {activeSubjects.map((subject) => (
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
  const [editStaff, setEditStaff] = useState<MasterStaff | null>(null);
  const [addStaff, setAddStaff] = useState(false);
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
  // shortcut: the tab badge recomputes the unassigned-guru count here instead of lifting it from
  // AssignByView. Fine for a few hundred staff; hoist into a shared selector if the list grows.
  const unassignedCount = data
    ? buildTeacherAssignmentRows(data, activeStaff(data).filter(isGuru)).filter(
        (row) => row.assignments.length === 0,
      ).length
    : 0;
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
        <MasterPageHeader
          actions={
            <MasterButton
              icon="person_add"
              onClick={() => {
                setAddStaff(true);
              }}
            >
              Tambah Guru
            </MasterButton>
          }
          eyebrow="Guru & Pegawai"
          eyebrowTone="pine"
          subtitle="Kelola identitas personel sekolah, status kepegawaian, dan penugasan akademik secara terpadu."
          title="Master Data Guru & Pegawai"
        />
        <StaffTabBar
          attentionCount={unassignedCount}
          onTabChange={(next) => {
            setTab(next);
            setDetail(null);
          }}
          tab={tab}
        />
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
            onRefresh={async () => {
              await inventory.refetch();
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
            onEdit={() => {
              setEditStaff(detail);
            }}
            staff={detail}
          />
        ) : null}
        {editStaff ? (
          <EditStaffDialog
            onClose={() => {
              setEditStaff(null);
            }}
            onSaved={async (updated) => {
              await inventory.refetch();
              setDetail(updated);
            }}
            staff={editStaff}
          />
        ) : null}
        {addStaff ? (
          <AddStaffDialog
            onClose={() => {
              setAddStaff(false);
            }}
            onSaved={async () => {
              await inventory.refetch();
            }}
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
