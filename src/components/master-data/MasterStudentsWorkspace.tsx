'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import { MasterSecondaryButton } from '@/components/master-data/MasterStitchPrimitives';
import {
  createStudent,
  deactivateStudent,
  deleteMasterClass,
  loadMasterData,
  MASTER_DATA_QUERY_KEY,
  setHomeroomTeacher,
  updateMasterClass,
  updateStudent,
} from '@/services/masterDataApi';
import type { MasterClass, MasterData, MasterStudent } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';

const CLASS_CAPACITY = 32;

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}

function classStudents(data: MasterData | undefined, classId: number) {
  return (data?.students ?? []).filter(
    (student) => student.is_active && student.class_id === classId,
  );
}

function gradeOf(record: MasterClass) {
  return record.tingkat;
}

function gradeLabel(tingkat: number) {
  if (tingkat === 7) {
    return 'VII';
  }
  if (tingkat === 8) {
    return 'VIII';
  }
  if (tingkat === 9) {
    return 'IX';
  }
  return String(tingkat);
}

function RombelCard(props: {
  data: MasterData;
  klass: MasterClass;
  onOpen: (klass: MasterClass) => void;
}) {
  const { data, klass } = props;
  const students = classStudents(data, klass.id);
  const homeroom = data.staff.find((staff) => staff.id === klass.wali_kelas_id);
  const percent = Math.min(100, Math.round((students.length / CLASS_CAPACITY) * 100));
  const full = students.length >= CLASS_CAPACITY;
  return (
    <article className="group flex flex-col justify-between gap-4 rounded-lg border border-border-subtle bg-surface-card p-5 transition-all duration-150 hover:border-pine-deep/50">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[20px] font-bold tracking-tight text-text-primary">
            {klass.nama_kelas}
          </h2>
          <span
            className={`inline-flex items-center rounded px-2 py-0.5 font-caption text-[11px] font-semibold ${
              full ? 'bg-amber-surface text-amber-dark' : 'bg-status-present/70 text-pine-deep'
            }`}
          >
            {full ? 'Penuh' : 'Aktif'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-text-muted">
          <MasterIcon className="shrink-0 text-[15px] text-text-muted/80" name="person" />
          <span className="truncate font-caption text-[13px] font-medium text-on-surface-variant">
            Wali: {homeroom?.nama ?? 'Belum ada wali kelas'}
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 font-caption text-caption">
          <span className="text-text-muted">Kapasitas</span>
          <strong className="font-semibold text-text-primary tabular-nums">
            {students.length} / {CLASS_CAPACITY} Siswa
          </strong>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface-container-high">
          <div className="h-full rounded-full bg-pine-deep" style={{ width: `${percent}%` }} />
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-border-subtle pt-3">
        <button
          className="inline-flex items-center gap-1.5 font-label-md text-[13px] font-semibold text-pine-deep group-hover:text-pine-hover focus:outline-none"
          onClick={() => {
            props.onOpen(klass);
          }}
          type="button"
        >
          <span>Kelola Siswa</span>
          <MasterIcon
            className="text-[16px] transition-transform group-hover:translate-x-0.5"
            name="arrow_forward"
          />
        </button>
      </div>
    </article>
  );
}

const filterButtonClass = (selected: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label-md text-label-md transition-colors focus-visible:ring-2 focus-visible:ring-pine-deep/30 focus-visible:outline-none ${
    selected
      ? 'bg-pine-deep font-semibold text-on-primary'
      : 'bg-canvas-base text-text-muted hover:bg-pine-light/60 hover:text-text-primary'
  }`;

function RombelExplorer(props: { data: MasterData; onOpen: (klass: MasterClass) => void }) {
  const [grade, setGrade] = useState<'all' | number>('all');
  const classes = props.data.classes.filter((klass) => grade === 'all' || klass.tingkat === grade);
  const grades = [...new Set(props.data.classes.map((klass) => klass.tingkat))].toSorted(
    (a, b) => a - b,
  );
  return (
    <section className="flex flex-col gap-4">
      <fieldset
        aria-label="Filter Tingkat Pendidikan"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          className={filterButtonClass(grade === 'all')}
          onClick={() => {
            setGrade('all');
          }}
          type="button"
        >
          Semua
          <span className="font-caption text-caption tabular-nums opacity-70">
            {props.data.classes.length}
          </span>
        </button>
        {grades.map((tingkat) => (
          <button
            className={filterButtonClass(grade === tingkat)}
            key={tingkat}
            onClick={() => {
              setGrade(tingkat);
            }}
            type="button"
          >
            Tingkat {gradeLabel(tingkat)}
            <span className="font-caption text-caption tabular-nums opacity-70">
              {props.data.classes.filter((klass) => klass.tingkat === tingkat).length}
            </span>
          </button>
        ))}
      </fieldset>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" id="rombel-grid">
        {classes.map((klass) => (
          <RombelCard data={props.data} key={klass.id} klass={klass} onOpen={props.onOpen} />
        ))}
      </div>
      {classes.length === 0 ? (
        <p className="rounded-xl bg-canvas-base px-3 py-2.5 text-sm text-text-muted">
          Belum ada rombongan belajar untuk tingkat ini.
        </p>
      ) : null}
    </section>
  );
}

function StudentDetailDrawer(props: {
  data: MasterData;
  studentId: number;
  onClose: () => void;
  onEdit: (student: MasterStudent) => void;
  onDeactivate: (student: MasterStudent) => void;
}) {
  const student = props.data.students.find((item) => item.id === props.studentId);
  const klass = props.data.classes.find((item) => item.id === student?.class_id);
  if (!student) {
    return null;
  }
  return (
    <dialog
      aria-label={`Detail ${student.nama}`}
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
              DETAIL SISWA
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
              {student.nama}
            </h2>
            <p className="mt-1 font-caption text-caption text-text-muted">
              {klass?.nama_kelas ?? 'Belum masuk kelas'}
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
          <dl className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">NIS</dt>
              <dd className="font-label-md text-label-md text-text-primary tabular-nums">
                {student.nis ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">NISN</dt>
              <dd className="font-label-md text-label-md text-text-primary tabular-nums">
                {student.nisn ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">Jenis Kelamin</dt>
              <dd className="font-label-md text-label-md text-text-primary">
                {student.jenis_kelamin}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">No. HP Wali</dt>
              <dd className="font-label-md text-label-md text-text-primary tabular-nums">
                {student.no_hp_ortu ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">Tanggal Masuk</dt>
              <dd className="font-label-md text-label-md text-text-primary tabular-nums">
                {student.tgl_masuk ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-caption text-caption text-text-muted">Status</dt>
              <dd className="font-label-md text-label-md text-pine-deep">
                {student.is_active ? 'Aktif' : 'Nonaktif'}
              </dd>
            </div>
          </dl>
        </div>
        {student.is_active ? (
          <div className="flex items-center justify-end gap-3 border-t border-border-subtle px-6 py-4">
            <button
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-error/30 bg-surface-card px-4 font-label-md text-label-md font-semibold text-error hover:bg-error-container"
              onClick={() => {
                props.onDeactivate(student);
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="person_remove" />
              <span>Nonaktifkan</span>
            </button>
            <button
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-pine-deep px-4 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
              onClick={() => {
                props.onEdit(student);
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="edit" />
              <span>Edit Data</span>
            </button>
          </div>
        ) : null}
      </div>
    </dialog>
  );
}

function EditStudentDialog(props: {
  student: MasterStudent;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [nama, setNama] = useState(props.student.nama);
  const [nis, setNis] = useState(props.student.nis ?? '');
  const [nisn, setNisn] = useState(props.student.nisn ?? '');
  const [jenisKelamin, setJenisKelamin] = useState(props.student.jenis_kelamin);
  const [noHp, setNoHp] = useState(props.student.no_hp_ortu ?? '');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const submit = async () => {
    setSaving(true);
    setFormError(null);
    try {
      await updateStudent(props.student.id, {
        nis: nis.trim(),
        nisn: nisn.trim() || undefined,
        nama: nama.trim(),
        jenis_kelamin: jenisKelamin,
        no_hp_ortu: noHp.trim() || undefined,
      });
      await props.onSaved();
      props.onClose();
    } catch (error) {
      if (error instanceof PresensiApiError && error.status === 409) {
        setFormError('NIS atau NISN sudah digunakan siswa lain.');
      } else {
        setFormError('Periksa kembali data siswa.');
      }
    } finally {
      setSaving(false);
    }
  };
  return (
    <dialog
      aria-label={`Edit ${props.student.nama}`}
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
              MASTER DATA SISWA
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
              Edit Data Siswa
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
        <div className="grid grid-cols-2 gap-4 px-6 py-5">
          <label className="col-span-2 block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Nama Siswa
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
            <span className="font-label-md text-label-md font-semibold text-text-primary">NIS</span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setNis(event.currentTarget.value);
              }}
              required
              value={nis}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              NISN (opsional)
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setNisn(event.currentTarget.value);
              }}
              value={nisn}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Jenis Kelamin
            </span>
            <select
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              onChange={(event) => {
                setJenisKelamin(event.currentTarget.value);
              }}
              value={jenisKelamin}
            >
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              No. HP Wali (opsional)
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
          {formError ? (
            <p className="col-span-2 font-caption text-caption text-error" role="alert">
              {formError}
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

function AddStudentDialog(props: {
  data: MasterData;
  defaultClassId: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [nama, setNama] = useState('');
  const [nis, setNis] = useState('');
  const [nisn, setNisn] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState('L');
  const [noHp, setNoHp] = useState('');
  const [tglMasuk, setTglMasuk] = useState(() => new Date().toISOString().slice(0, 10));
  const [classId, setClassId] = useState(props.defaultClassId ?? props.data.classes[0]?.id ?? 0);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const submit = async () => {
    setSaving(true);
    setFormError(null);
    try {
      await createStudent({
        nis: nis.trim(),
        nisn: nisn.trim() || undefined,
        nama: nama.trim(),
        jenis_kelamin: jenisKelamin,
        no_hp_ortu: noHp.trim() || undefined,
        class_id: classId,
        tgl_masuk: tglMasuk,
      });
      props.onSaved();
      props.onClose();
    } catch (error) {
      if (error instanceof PresensiApiError && error.status === 409) {
        setFormError('NIS atau NISN sudah digunakan siswa lain.');
      } else {
        setFormError('Periksa isian, pilihan kelas, dan tanggal masuk.');
      }
    } finally {
      setSaving(false);
    }
  };
  return (
    <dialog
      aria-label="Tambah Siswa Baru"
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
              MASTER DATA SISWA
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
              Tambah Siswa Baru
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
        <div className="grid grid-cols-2 gap-4 px-6 py-5">
          <label className="col-span-2 block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Nama Siswa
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
            <span className="font-label-md text-label-md font-semibold text-text-primary">NIS</span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setNis(event.currentTarget.value);
              }}
              required
              value={nis}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              NISN (opsional)
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setNisn(event.currentTarget.value);
              }}
              value={nisn}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Jenis Kelamin
            </span>
            <select
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              onChange={(event) => {
                setJenisKelamin(event.currentTarget.value);
              }}
              value={jenisKelamin}
            >
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              No. HP Wali (opsional)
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
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Tanggal Masuk
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              onChange={(event) => {
                setTglMasuk(event.currentTarget.value);
              }}
              required
              type="date"
              value={tglMasuk}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Kelas Tujuan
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
          {formError ? (
            <p className="col-span-2 font-caption text-caption text-error" role="alert">
              {formError}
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
            disabled={saving || props.data.classes.length === 0}
            type="submit"
          >
            {saving ? 'Menyimpan…' : 'Simpan Siswa'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function DeactivateStudentDialog(props: {
  student: MasterStudent;
  onClose: () => void;
  onDeactivated: () => Promise<void>;
}) {
  const [deactivating, setDeactivating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setDeactivating(true);
    setError(null);
    try {
      await deactivateStudent(props.student.id);
      await props.onDeactivated();
    } catch {
      setError('Siswa gagal dinonaktifkan.');
    } finally {
      setDeactivating(false);
    }
  };
  return (
    <dialog
      aria-label={`Nonaktifkan ${props.student.nama}`}
      className="fixed inset-0 z-50 m-auto flex h-full w-full max-w-none items-center justify-center bg-transparent p-4"
      open
    >
      <button
        aria-label="Tutup dialog"
        className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
        onClick={props.onClose}
        type="button"
      />
      <div className="relative z-10 w-full max-w-md rounded-[20px] border border-border-control bg-surface-card p-6 shadow-[0_16px_40px_rgba(17,24,22,0.12)]">
        <h2 className="font-headline-sm text-headline-sm font-bold text-text-primary">
          Nonaktifkan Siswa?
        </h2>
        <p className="mt-2 font-body-md text-body-md text-text-muted">
          {props.student.nama} akan dikeluarkan dari kelas aktif dan ditandai nonaktif.
        </p>
        {error ? (
          <p className="mt-3 font-caption text-caption text-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
            onClick={props.onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className="h-11 rounded-xl bg-error px-5 font-label-md text-label-md font-semibold text-on-error hover:opacity-90 disabled:opacity-50"
            disabled={deactivating}
            onClick={() => {
              void submit();
            }}
            type="button"
          >
            {deactivating ? 'Menonaktifkan…' : 'Nonaktifkan Siswa'}
          </button>
        </div>
      </div>
    </dialog>
  );
}

function ClassEditDialog(props: {
  klass: MasterClass;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [className, setClassName] = useState(props.klass.nama_kelas);
  const [classLevel, setClassLevel] = useState(props.klass.tingkat);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submit = async () => {
    setSaving(true);
    setErrorMessage(null);
    try {
      await updateMasterClass(props.klass.id, {
        nama_kelas: className.trim(),
        tingkat: classLevel,
      });
      await props.onSaved();
      props.onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof PresensiApiError && error.status === 409
          ? 'Nama kelas sudah digunakan pada tahun ajaran ini.'
          : 'Periksa kembali nama dan tingkat kelas.',
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <dialog
      aria-label="Edit Kelas"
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
          void submit();
        }}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
          <div>
            <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
              ROMBONGAN BELAJAR
            </p>
            <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">Edit Kelas</h2>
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
        <div className="space-y-4 px-6 py-5">
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Nama Kelas
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setClassName(event.currentTarget.value);
              }}
              required
              value={className}
            />
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Tingkat
            </span>
            <select
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              onChange={(event) => {
                setClassLevel(Number(event.currentTarget.value));
              }}
              value={classLevel}
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map((level) => (
                <option key={level} value={level}>
                  Tingkat {level}
                </option>
              ))}
            </select>
          </label>
          {errorMessage ? (
            <p className="font-caption text-caption text-error" role="alert">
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

function ClassDeleteDialog(props: {
  klass: MasterClass;
  onClose: () => void;
  onDeleted: () => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const remove = async () => {
    setDeleting(true);
    setErrorMessage(null);
    try {
      await deleteMasterClass(props.klass.id);
      await props.onDeleted();
    } catch (error) {
      setErrorMessage(
        error instanceof PresensiApiError && error.status === 409
          ? 'Kelas masih memiliki siswa aktif dan tidak dapat dihapus.'
          : 'Kelas gagal dihapus.',
      );
    } finally {
      setDeleting(false);
    }
  };
  return (
    <dialog
      aria-label={`Hapus ${props.klass.nama_kelas}`}
      className="fixed inset-0 z-50 m-auto flex h-full w-full max-w-none items-center justify-center bg-transparent p-4"
      open
    >
      <button
        aria-label="Tutup dialog"
        className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
        onClick={props.onClose}
        type="button"
      />
      <div className="relative z-10 w-full max-w-md rounded-[20px] border border-border-control bg-surface-card p-6 shadow-[0_16px_40px_rgba(17,24,22,0.12)]">
        <h2 className="font-headline-sm text-headline-sm font-bold text-text-primary">
          Hapus Kelas?
        </h2>
        <p className="mt-2 font-body-md text-body-md text-text-muted">
          {props.klass.nama_kelas} akan dihapus dari daftar rombongan belajar.
        </p>
        {errorMessage ? (
          <p className="mt-3 font-caption text-caption text-error" role="alert">
            {errorMessage}
          </p>
        ) : null}
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
            onClick={props.onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className="h-11 rounded-xl bg-error px-5 font-label-md text-label-md font-semibold text-on-error hover:opacity-90 disabled:opacity-50"
            disabled={deleting}
            onClick={() => {
              void remove();
            }}
            type="button"
          >
            {deleting ? 'Menghapus…' : 'Hapus Kelas'}
          </button>
        </div>
      </div>
    </dialog>
  );
}

function ClassDetailView(props: {
  data: MasterData;
  klass: MasterClass;
  onBack: () => void;
  onRefresh: () => Promise<void>;
}) {
  const { data, klass } = props;
  const students = classStudents(data, klass.id);
  const homeroom = data.staff.find((staff) => staff.id === klass.wali_kelas_id);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'Aktif' | 'Mutasi'>('all');
  const [sort, setSort] = useState<'name' | 'nis'>('name');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editStudentId, setEditStudentId] = useState<number | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<MasterStudent | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [homeroomOpen, setHomeroomOpen] = useState(false);
  const [homeroomId, setHomeroomId] = useState<number>(klass.wali_kelas_id ?? 0);
  const [editClassOpen, setEditClassOpen] = useState(false);
  const [deleteClassOpen, setDeleteClassOpen] = useState(false);
  const editStudent =
    editStudentId === null
      ? undefined
      : data.students.find((student) => student.id === editStudentId);
  const query = search.trim().toLowerCase();
  const rows = students
    .filter(
      (student) =>
        query.length === 0 || `${student.nama} ${student.nis ?? ''}`.toLowerCase().includes(query),
    )
    .filter(() => (status === 'all' ? true : status === 'Aktif'))
    .toSorted((a, b) =>
      sort === 'nis' ? (a.nis ?? '').localeCompare(b.nis ?? '') : a.nama.localeCompare(b.nama),
    );
  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };
  const saveHomeroom = async () => {
    await setHomeroomTeacher(klass.id, homeroomId > 0 ? homeroomId : null);
    await props.onRefresh();
    setHomeroomOpen(false);
  };
  const selectedCount = selected.size;
  return (
    <div className="flex w-full flex-col gap-6">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 font-label-md text-label-md text-text-muted"
      >
        <button
          className="inline-flex items-center gap-1.5 font-semibold text-pine-deep hover:text-pine-hover"
          onClick={props.onBack}
          type="button"
        >
          <MasterIcon className="text-[18px]" name="arrow_back" />
          <span>Kembali ke Daftar Rombel</span>
        </button>
        <span className="text-outline-variant">/</span>
        <span>Master Data Siswa</span>
        <span className="text-outline-variant">/</span>
        <span>Tingkat {gradeLabel(gradeOf(klass))}</span>
        <span className="text-outline-variant">/</span>
        <span className="font-semibold text-text-primary">{klass.nama_kelas}</span>
      </nav>

      <section className="flex flex-col gap-5 pt-1">
        <div className="flex flex-col gap-1.5">
          <p className="font-eyebrow text-eyebrow tracking-widest text-pine-deep uppercase">
            ROMBONGAN BELAJAR • TINGKAT {gradeLabel(gradeOf(klass))} •{' '}
            {students.length >= CLASS_CAPACITY ? 'PENUH' : 'AKTIF'}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="text-4xl leading-none font-extrabold tracking-tight text-text-primary sm:text-5xl">
              {klass.nama_kelas}
            </h1>
            <span className="font-body-md text-body-md font-medium text-text-muted">
              Tahun Ajaran Aktif
            </span>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-4 border-y border-border-subtle py-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-y-2 font-label-md text-label-md">
            <div className="flex items-center gap-2 pr-5">
              <span className="text-text-muted">Wali Kelas:</span>
              <span className="font-semibold text-text-primary">
                {homeroom?.nama ?? 'Belum ditetapkan'}
              </span>
            </div>
            <div className="hidden h-4 w-px bg-border-subtle sm:block" />
            <div className="flex items-center gap-2 sm:pl-5">
              <span className="text-text-muted">Kapasitas:</span>
              <span className="font-semibold text-text-primary tabular-nums">
                {students.length} / {CLASS_CAPACITY} Siswa
              </span>
              {students.length < CLASS_CAPACITY ? (
                <span className="font-medium text-pine-deep">
                  • {CLASS_CAPACITY - students.length} kursi tersedia
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-control bg-surface-card px-3 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              onClick={() => {
                setEditClassOpen(true);
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="edit" />
              <span>Edit Kelas</span>
            </button>
            {students.length === 0 ? (
              <button
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-error/30 bg-surface-card px-3 font-label-md text-label-md font-semibold text-error hover:bg-error-container"
                onClick={() => {
                  setDeleteClassOpen(true);
                }}
                type="button"
              >
                <MasterIcon className="text-[18px]" name="delete" />
                <span>Hapus Kelas</span>
              </button>
            ) : null}
            <button
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-transparent px-3 font-label-md text-label-md font-medium text-pine-deep hover:bg-pine-light/70"
              onClick={() => {
                setHomeroomOpen(true);
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="manage_accounts" />
              <span>Ubah Wali Kelas</span>
            </button>
            <button
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-control bg-surface-card px-3.5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              type="button"
            >
              <MasterIcon className="text-[18px]" name="download" />
              <span>Export Rombel (.xlsx)</span>
            </button>
            <button
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-pine-deep px-4 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
              onClick={() => {
                setAddOpen(true);
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="person_add" />
              <span>+ Tambah Siswa ke {klass.nama_kelas}</span>
            </button>
          </div>
        </div>
      </section>

      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-3 focus-within:border-pine-deep">
          <span className="inline-flex shrink-0 items-center rounded-md bg-pine-light px-2 py-0.5 font-caption text-caption font-semibold text-pine-deep">
            Cari di {klass.nama_kelas}
          </span>
          <input
            className="w-full border-none bg-transparent p-0 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:outline-none"
            onChange={(event) => {
              setSearch(event.currentTarget.value);
            }}
            placeholder={`Cari nama atau NIS siswa di kelas ${klass.nama_kelas}...`}
            type="text"
            value={search}
          />
          <MasterIcon className="text-[19px] text-text-muted" name="search" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <fieldset
            aria-label="Filter Status"
            className="flex items-center gap-1 rounded-xl border border-border-subtle bg-surface-card p-1"
          >
            <span className="px-2 font-caption text-caption text-text-muted">Status:</span>
            {(['all', 'Aktif', 'Mutasi'] as const).map((option) => (
              <button
                className={`rounded-lg px-3 py-1 font-caption text-caption transition-colors ${
                  status === option
                    ? 'bg-pine-deep text-on-primary'
                    : 'text-text-muted hover:bg-canvas-base hover:text-text-primary'
                }`}
                key={option}
                onClick={() => {
                  setStatus(option);
                }}
                type="button"
              >
                {option === 'all' ? 'Semua' : option}
              </button>
            ))}
          </fieldset>
          <div className="flex items-center gap-2">
            <label className="font-caption text-caption text-text-muted" htmlFor="sort-select">
              Urutkan:
            </label>
            <select
              className="h-10 rounded-xl border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary"
              id="sort-select"
              onChange={(event) => {
                setSort(event.currentTarget.value === 'nis' ? 'nis' : 'name');
              }}
              value={sort}
            >
              <option value="name">Nama A-Z</option>
              <option value="nis">NIS</option>
            </select>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-border-subtle bg-surface-card">
        {selectedCount > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-pine-light/60 px-6 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-pine-deep font-caption text-caption font-bold text-on-primary tabular-nums">
                {selectedCount}
              </span>
              <span className="font-label-md text-label-md font-semibold text-pine-deep">
                {selectedCount} Siswa Dipilih di {klass.nama_kelas}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-control bg-surface-card px-3 font-caption text-caption font-medium text-text-primary hover:bg-canvas-base"
                type="button"
              >
                <MasterIcon className="text-[16px] text-pine-deep" name="swap_horiz" />
                <span>Mutasi Kelas</span>
              </button>
              <button
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-control bg-surface-card px-3 font-caption text-caption font-medium text-text-primary hover:bg-canvas-base"
                type="button"
              >
                <MasterIcon className="text-[16px] text-pine-deep" name="download" />
                <span>Export Terpilih</span>
              </button>
              <button
                className="h-8 rounded-lg px-2.5 font-caption text-caption font-medium text-text-muted hover:bg-surface-card/60 hover:text-text-primary"
                onClick={() => {
                  setSelected(new Set());
                }}
                type="button"
              >
                Batal
              </button>
            </div>
          </div>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-canvas-base/60">
                <th className="w-12 py-3.5 pr-3 pl-6">
                  <input
                    aria-label="Pilih semua siswa"
                    checked={rows.length > 0 && selectedCount === rows.length}
                    className="h-4 w-4 cursor-pointer rounded-[4px] border-border-control"
                    onChange={(event) => {
                      if (event.currentTarget.checked) {
                        setSelected(new Set(rows.map((student) => student.id)));
                      } else {
                        setSelected(new Set());
                      }
                    }}
                    type="checkbox"
                  />
                </th>
                {['Siswa', 'Jenis Kelamin', 'Status', 'Kehadiran Semester', 'Poin Disiplin'].map(
                  (label) => (
                    <th
                      className="px-4 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase"
                      key={label}
                    >
                      {label}
                    </th>
                  ),
                )}
                <th className="py-3.5 pr-6 pl-4 text-right font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {rows.length === 0 ? (
                <tr>
                  <td className="px-6 py-8 text-center text-sm text-text-muted" colSpan={7}>
                    Belum ada siswa yang cocok.
                  </td>
                </tr>
              ) : null}
              {rows.map((student) => (
                <tr
                  className={`transition-colors duration-150 ${
                    selected.has(student.id)
                      ? 'bg-pine-light/35 hover:bg-pine-light/50'
                      : 'hover:bg-canvas-base'
                  }`}
                  key={student.id}
                >
                  <td className="py-4 pr-3 pl-6">
                    <input
                      aria-label={`Pilih ${student.nama}`}
                      checked={selected.has(student.id)}
                      className="h-4 w-4 cursor-pointer rounded-[4px] border-border-control"
                      onChange={() => {
                        toggle(student.id);
                      }}
                      type="checkbox"
                    />
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <span
                        aria-label={`Avatar ${student.nama}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pine-deep font-caption text-caption font-bold text-amber-gold"
                      >
                        {initialsOf(student.nama)}
                      </span>
                      <div className="flex flex-col">
                        <span className="font-label-md text-label-md font-semibold text-text-primary">
                          {student.nama}
                        </span>
                        <span className="font-caption text-caption text-text-muted tabular-nums">
                          NIS {student.nis ?? '—'} • NISN {student.nisn ?? '—'}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 font-label-md text-label-md text-text-primary">
                    {student.jenis_kelamin}
                  </td>
                  <td className="px-4 py-4">
                    <span className="inline-flex items-center gap-1.5 font-caption text-caption font-medium text-pine-deep">
                      <span className="h-1.5 w-1.5 rounded-full bg-pine-deep" />
                      {student.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="px-4 py-4 font-label-md text-label-md text-text-muted tabular-nums">
                    —
                  </td>
                  <td className="px-4 py-4 font-label-md text-label-md text-text-muted tabular-nums">
                    0 Poin
                  </td>
                  <td className="py-4 pr-6 pl-4 text-right">
                    <button
                      className="rounded-lg border border-border-control bg-surface-card px-3 py-1.5 font-caption text-caption font-medium text-pine-deep hover:bg-canvas-base"
                      onClick={() => {
                        setDetailId(student.id);
                      }}
                      type="button"
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col justify-between gap-4 border-t border-border-subtle bg-canvas-base/40 px-6 py-4 sm:flex-row sm:items-center">
          <span className="font-label-md text-label-md text-text-muted">
            Menampilkan <strong className="font-semibold text-text-primary">{rows.length}</strong>{' '}
            dari <strong className="font-semibold text-text-primary">{students.length}</strong>{' '}
            siswa di {klass.nama_kelas}
          </span>
        </div>
      </section>

      {detailId === null ? null : (
        <StudentDetailDrawer
          data={data}
          onClose={() => {
            setDetailId(null);
          }}
          onDeactivate={(student) => {
            setDeactivateTarget(student);
          }}
          onEdit={(student) => {
            setEditStudentId(student.id);
          }}
          studentId={detailId}
        />
      )}

      {editStudent ? (
        <EditStudentDialog
          onClose={() => {
            setEditStudentId(null);
          }}
          onSaved={props.onRefresh}
          student={editStudent}
        />
      ) : null}

      {deactivateTarget ? (
        <DeactivateStudentDialog
          onClose={() => {
            setDeactivateTarget(null);
          }}
          onDeactivated={async () => {
            await props.onRefresh();
            setDeactivateTarget(null);
            setDetailId(null);
          }}
          student={deactivateTarget}
        />
      ) : null}

      {addOpen ? (
        <AddStudentDialog
          data={data}
          defaultClassId={klass.id}
          onClose={() => {
            setAddOpen(false);
          }}
          onSaved={props.onRefresh}
        />
      ) : null}

      {homeroomOpen ? (
        <dialog
          aria-label="Ubah Wali Kelas"
          className="fixed inset-0 z-50 m-auto flex h-full w-full max-w-none items-center justify-center bg-transparent p-4"
          open
        >
          <button
            aria-label="Tutup modal"
            className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
            onClick={() => {
              setHomeroomOpen(false);
            }}
            type="button"
          />
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-[20px] border border-border-control bg-surface-card shadow-[0_16px_40px_rgba(17,24,22,0.12)]">
            <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
              <div>
                <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
                  WALI KELAS {klass.nama_kelas}
                </p>
                <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
                  Ubah Wali Kelas
                </h2>
              </div>
              <button
                aria-label="Tutup modal"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-text-muted hover:bg-pine-light hover:text-pine-deep"
                onClick={() => {
                  setHomeroomOpen(false);
                }}
                type="button"
              >
                <MasterIcon className="text-[20px]" name="close" />
              </button>
            </div>
            <div className="px-6 py-5">
              <label className="block">
                <span className="font-label-md text-label-md font-semibold text-text-primary">
                  Guru Wali Kelas
                </span>
                <select
                  className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
                  onChange={(event) => {
                    setHomeroomId(Number(event.currentTarget.value));
                  }}
                  value={homeroomId}
                >
                  <option value={0}>— Lepas wali kelas —</option>
                  {data.staff
                    .filter((staff) => staff.is_active && staff.roles.includes('guru'))
                    .map((staff) => (
                      <option key={staff.id} value={staff.id}>
                        {staff.nama}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-border-subtle px-6 py-4">
              <button
                className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
                onClick={() => {
                  setHomeroomOpen(false);
                }}
                type="button"
              >
                Batal
              </button>
              <button
                className="h-11 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
                onClick={() => {
                  void saveHomeroom();
                }}
                type="button"
              >
                Simpan
              </button>
            </div>
          </div>
        </dialog>
      ) : null}

      {editClassOpen ? (
        <ClassEditDialog
          klass={klass}
          onClose={() => {
            setEditClassOpen(false);
          }}
          onSaved={props.onRefresh}
        />
      ) : null}

      {deleteClassOpen ? (
        <ClassDeleteDialog
          klass={klass}
          onClose={() => {
            setDeleteClassOpen(false);
          }}
          onDeleted={async () => {
            await props.onRefresh();
            props.onBack();
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Stitch screens "Master Data Siswa & Rombongan Belajar" (#17) and "Rombongan Belajar VII A" (#18):
 * asymmetric statistics, global student search, grade tabs with rombel cards, and a per-class
 * student table with bulk selection, detail drawer, add-student dialog, and homeroom change.
 *
 * @returns The student master-data workspace.
 */
export function MasterStudentsWorkspace() {
  const [openClassId, setOpenClassId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const inventory = useQuery({
    queryKey: [...MASTER_DATA_QUERY_KEY],
    queryFn: async () => await loadMasterData(),
    gcTime: 0,
    retry: false,
  });
  const { data } = inventory;
  const refresh = async () => {
    await inventory.refetch();
  };
  if (data) {
    const openClass = data.classes.find((klass) => klass.id === openClassId);
    if (openClass) {
      return (
        <div className="attendly text-body-md text-on-surface">
          <ClassDetailView
            data={data}
            klass={openClass}
            onBack={() => {
              setOpenClassId(null);
            }}
            onRefresh={refresh}
          />
        </div>
      );
    }
  }
  const students = (data?.students ?? []).filter((student) => student.is_active);
  const classes = data?.classes ?? [];
  const query = search.trim().toLowerCase();
  const matches =
    query.length === 0
      ? []
      : students.filter((student) =>
          `${student.nama} ${student.nis ?? ''}`.toLowerCase().includes(query),
        );
  const quota = classes.length * CLASS_CAPACITY;
  const fullClasses = classes.filter(
    (klass) => classStudents(data, klass.id).length >= CLASS_CAPACITY,
  ).length;
  const grades = [...new Set(classes.map((klass) => klass.tingkat))].toSorted((a, b) => a - b);
  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-6">
        <section className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-5 lg:flex-row lg:items-end">
          <div className="flex max-w-3xl flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 font-eyebrow text-[11px] font-bold tracking-[0.12em] text-pine-deep uppercase">
                Master Data Siswa
              </span>
              <span className="font-caption text-caption font-medium text-text-muted">
                Kesiswaan
              </span>
            </div>
            <h1 className="text-[32px] leading-[1.08] font-extrabold tracking-[-0.025em] text-text-primary sm:text-[38px] lg:text-[42px]">
              Master Data Siswa &amp; Rombongan Belajar
            </h1>
            <p className="max-w-2xl font-body-md text-body-md text-text-muted">
              Pilih tingkat pendidikan dan rombongan belajar untuk mengelola data siswa secara
              terfokus.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <MasterSecondaryButton className="h-10 rounded-lg px-4" icon="upload_file">
              Import / Export Excel
            </MasterSecondaryButton>
            <button
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#173F36] px-5 font-label-md text-label-md font-semibold text-on-primary transition-all hover:bg-pine-hover active:scale-[0.98] disabled:opacity-50"
              disabled={classes.length === 0}
              onClick={() => {
                setAddOpen(true);
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="add" />
              <span>Tambah Siswa Baru</span>
            </button>
          </div>
        </section>

        {inventory.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-error/20 bg-error-container p-3">
            <p className="text-sm text-error" role="alert">
              Data siswa gagal dimuat.
            </p>
            <MasterSecondaryButton className="h-9 px-3" onClick={refresh}>
              Muat ulang
            </MasterSecondaryButton>
          </div>
        ) : null}

        <section
          aria-label="Ringkasan Tingkat Sekolah"
          className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12"
        >
          <div className="flex flex-col justify-between gap-5 rounded-lg bg-[#173F36] p-6 text-on-primary lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-eyebrow text-[11px] tracking-[0.12em] text-on-primary-container uppercase">
                TOTAL SISWA AKTIF
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-caption text-[11px] font-semibold text-amber-gold">
                <MasterIcon className="text-[13px]" name="verified" />
                <span>100% Terverifikasi</span>
              </span>
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-[52px] leading-none font-extrabold tracking-tight text-amber-gold tabular-nums lg:text-[56px]">
                {inventory.isPending ? '…' : students.length}
              </span>
              <span className="font-body-lg text-body-lg font-medium text-on-primary/85">
                Siswa
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-white/15 pt-3.5">
              <span className="inline-flex items-center gap-2 font-caption text-[12px] font-medium text-on-primary/90">
                <span className="h-2 w-2 rounded-full bg-amber-gold" />
                <span>Sinkronisasi Dapodik: Aktif</span>
              </span>
              <span className="font-caption text-[11px] text-on-primary-container">
                Terakhir diperbarui hari ini
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-5 rounded-lg border border-border-subtle bg-surface-card p-6 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-eyebrow text-[11px] tracking-[0.12em] text-text-muted uppercase">
                KETERISIAN ROMBEL
              </span>
              <span className="font-caption text-caption font-semibold text-pine-deep tabular-nums">
                {quota === 0 ? 0 : Math.round((students.length / quota) * 100)}% Rata-rata
              </span>
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[32px] leading-none font-bold tracking-tight text-text-primary tabular-nums">
                  {classes.length} Rombel
                </span>
                <span className="font-caption text-caption text-text-muted tabular-nums">
                  {quota} Kuota
                </span>
              </div>
              <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-surface-container-high">
                {grades.map((tingkat) => {
                  const count = classes.filter((klass) => klass.tingkat === tingkat).length;
                  return (
                    <div
                      className="h-full bg-pine-deep"
                      key={tingkat}
                      style={{
                        width: `${classes.length === 0 ? 0 : (count / classes.length) * 100}%`,
                      }}
                      title={`Tingkat ${gradeLabel(tingkat)}: ${count} Rombel`}
                    />
                  );
                })}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-border-subtle pt-3.5 font-caption text-[12px] text-text-muted">
              <span>
                {grades
                  .map(
                    (tingkat) =>
                      `${gradeLabel(tingkat)}: ${classes.filter((klass) => klass.tingkat === tingkat).length}`,
                  )
                  .join(' • ')}
              </span>
              <span className="font-semibold text-pine-deep">Semua Tingkat</span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-r-lg border-y border-r border-l-4 border-amber-gold/35 border-l-amber-gold bg-amber-surface/75 p-5 lg:col-span-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-eyebrow text-[11px] font-bold tracking-[0.1em] text-amber-dark uppercase">
                PERLU PERHATIAN
              </span>
              <MasterIcon className="text-[18px] text-amber-dark" name="warning" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[28px] leading-tight font-bold text-amber-dark tabular-nums">
                {fullClasses} Rombel
              </span>
              <p className="font-caption text-[12px] leading-snug font-medium text-amber-dark/90">
                Kuota penuh / belum ada wali
              </p>
            </div>
            <div className="flex items-center justify-between border-t border-amber-gold/30 pt-3">
              <a
                className="inline-flex items-center gap-1 font-caption text-caption font-bold text-amber-dark hover:text-amber-dark/80"
                href="#rombel-grid"
              >
                <span>Tindak Lanjut</span>
                <MasterIcon className="text-[14px]" name="arrow_forward" />
              </a>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border-subtle bg-surface-card p-5">
          <div className="flex flex-col gap-3">
            <label
              className="font-eyebrow text-[11px] font-bold tracking-[0.1em] text-text-muted uppercase"
              htmlFor="global-student-search"
            >
              Pencarian Global Siswa (Seluruh Sekolah)
            </label>
            <div className="relative">
              <MasterIcon
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[20px] text-text-muted"
                name="search"
              />
              <input
                className="h-11 w-full rounded-lg border border-border-control bg-canvas-base pr-4 pl-11 text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:bg-surface-card focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
                id="global-student-search"
                onChange={(event) => {
                  setSearch(event.currentTarget.value);
                }}
                placeholder="Cari nama atau NIS siswa lintas tingkat..."
                type="text"
                value={search}
              />
            </div>
          </div>
          {matches.length > 0 ? (
            <div className="mt-3 flex flex-col gap-2 border-t border-border-subtle pt-3">
              <div className="flex items-center justify-between px-1">
                <span className="font-caption text-[11px] font-medium tracking-wider text-text-muted uppercase">
                  Hasil pencarian cepat (lintas tingkat)
                </span>
                <button
                  className="font-caption text-caption font-semibold text-pine-deep hover:text-pine-hover"
                  onClick={() => {
                    setSearch('');
                  }}
                  type="button"
                >
                  Tutup preview
                </button>
              </div>
              {matches.slice(0, 5).map((student) => {
                const klass = classes.find((item) => item.id === student.class_id);
                return (
                  <div
                    className="flex flex-col justify-between gap-3 rounded-lg border border-border-subtle bg-canvas-base px-3.5 py-2.5 transition-all hover:border-pine-deep/40 sm:flex-row sm:items-center"
                    key={student.id}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pine-deep font-caption text-caption font-bold text-amber-gold">
                        {initialsOf(student.nama)}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-label-md text-label-md font-semibold text-text-primary">
                          {student.nama}
                        </span>
                        <span className="font-caption text-caption text-text-muted tabular-nums">
                          NIS {student.nis ?? '—'}
                        </span>
                        {klass ? (
                          <span className="inline-flex items-center rounded bg-pine-light px-2 py-0.5 font-caption text-[11px] font-semibold text-pine-deep">
                            Rombel {klass.nama_kelas}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {klass ? (
                      <button
                        className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-border-control bg-surface-card px-3 py-1.5 font-caption text-caption font-semibold text-pine-deep transition-colors hover:border-pine-deep hover:bg-pine-deep hover:text-on-primary sm:self-auto"
                        onClick={() => {
                          setOpenClassId(klass.id);
                        }}
                        type="button"
                      >
                        <span>Buka Rombel</span>
                        <MasterIcon className="text-[15px]" name="arrow_forward" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </section>

        {data ? (
          <RombelExplorer
            data={data}
            onOpen={(klass) => {
              setOpenClassId(klass.id);
            }}
          />
        ) : (
          <p className="text-sm text-text-muted">
            {inventory.isPending ? 'Memuat data siswa…' : 'Data siswa belum tersedia.'}
          </p>
        )}
      </div>

      {addOpen && data ? (
        <AddStudentDialog
          data={data}
          defaultClassId={null}
          onClose={() => {
            setAddOpen(false);
          }}
          onSaved={refresh}
        />
      ) : null}
    </div>
  );
}
