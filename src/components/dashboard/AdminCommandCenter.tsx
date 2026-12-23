'use client';

import { useQuery } from '@tanstack/react-query';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import { Link } from '@/libs/I18nNavigation';
import { loadMasterData, MASTER_DATA_QUERY_KEY } from '@/services/masterDataApi';
import type { MasterData } from '@/services/masterDataApi';

type GapItem = {
  key: string;
  title: string;
  detail: string;
  href: string;
  action: string;
};

function displayDate() {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' }).format(new Date());
}

function activeYear(data: MasterData) {
  return data.academic_years.find((year) => year.is_active);
}

function yearClasses(data: MasterData) {
  const year = activeYear(data);
  return year ? data.classes.filter((klass) => klass.academic_year_id === year.id) : data.classes;
}

function buildGaps(data: MasterData): GapItem[] {
  const classes = yearClasses(data);
  const teachers = data.staff.filter((staff) => staff.is_active && staff.roles.includes('guru'));
  const teacherIds = new Set(teachers.map((staff) => staff.id));
  const noHomeroom = classes.filter(
    (klass) => klass.wali_kelas_id === null || !teacherIds.has(klass.wali_kelas_id),
  );
  const subjectsWithoutTeacher = data.subjects.filter(
    (subject) => !data.assignments.some((item) => item.subject_id === subject.id),
  );
  const inactiveStaff = data.staff.filter((staff) => !staff.is_active).length;
  const gaps: GapItem[] = [];
  if (noHomeroom.length > 0) {
    gaps.push({
      action: 'Tetapkan Wali Kelas',
      detail: `${noHomeroom.map((klass) => klass.nama_kelas).join(', ')} memerlukan penetapan wali kelas aktif.`,
      href: '/dashboard/master-data/guru-pegawai',
      key: 'homeroom',
      title: `${noHomeroom.length} Rombel Belum Memiliki Wali Kelas`,
    });
  }
  if (subjectsWithoutTeacher.length > 0) {
    gaps.push({
      action: 'Atur Pengampu',
      detail: `${subjectsWithoutTeacher.map((subject) => subject.nama).join(', ')} belum terhubung dengan guru pengampu.`,
      href: '/dashboard/master-data/mata-pelajaran',
      key: 'subjects',
      title: `${subjectsWithoutTeacher.length} Mata Pelajaran Belum Memiliki Pengampu`,
    });
  }
  if (inactiveStaff > 0) {
    gaps.push({
      action: 'Kelola Personel',
      detail: `${inactiveStaff} akun personel belum aktif.`,
      href: '/dashboard/master-data/guru-pegawai',
      key: 'staff',
      title: `${inactiveStaff} Akun Personel Belum Aktif`,
    });
  }
  if (!activeYear(data)) {
    gaps.push({
      action: 'Aktifkan Tahun Ajaran',
      detail: 'Belum ada tahun ajaran aktif pada master data.',
      href: '/dashboard/master-data/tahun-ajaran',
      key: 'year',
      title: 'Tahun Ajaran Aktif Belum Ditetapkan',
    });
  }
  return gaps;
}

type AdminStats = {
  active: ReturnType<typeof activeYear>;
  activeStudents: MasterData['students'];
  classes: ReturnType<typeof yearClasses>;
  gapCount: number;
  gaps: GapItem[];
  gradeCounts: { classes: number; tingkat: number }[];
  guruCount: number;
  homeroomCount: number;
  noHomeroom: ReturnType<typeof yearClasses>;
  staffCount: number;
  subjectCoverage: number;
  subjectsWithoutTeacher: MasterData['subjects'];
};

function buildStats(data: MasterData | undefined): AdminStats {
  const classes = data ? yearClasses(data) : [];
  const activeStudents = data ? data.students.filter((student) => student.is_active) : [];
  const guruCount = data ? data.staff.filter((staff) => staff.roles.includes('guru')).length : 0;
  const staffCount = data ? data.staff.length - guruCount : 0;
  const homeroomCount = classes.filter((klass) => klass.wali_kelas_id !== null).length;
  const teacherIds = new Set(
    (data?.staff ?? []).filter((staff) => staff.roles.includes('guru')).map((staff) => staff.id),
  );
  const noHomeroom = classes.filter(
    (klass) => klass.wali_kelas_id === null || !teacherIds.has(klass.wali_kelas_id),
  );
  const subjectsWithoutTeacher = (data?.subjects ?? []).filter(
    (subject) => !(data?.assignments ?? []).some((item) => item.subject_id === subject.id),
  );
  const subjectCoverage =
    data && data.subjects.length > 0
      ? Math.round(
          ((data.subjects.length - subjectsWithoutTeacher.length) / data.subjects.length) * 100,
        )
      : 0;
  const gradeCounts = [7, 8, 9].map((tingkat) => ({
    classes: classes.filter((klass) => klass.tingkat === tingkat).length,
    tingkat,
  }));
  const gaps = data ? buildGaps(data) : [];
  return {
    active: data ? activeYear(data) : undefined,
    activeStudents,
    classes,
    gapCount: gaps.length,
    gaps,
    gradeCounts,
    guruCount,
    homeroomCount,
    noHomeroom,
    staffCount,
    subjectCoverage,
    subjectsWithoutTeacher,
  };
}

const QUICK_ACTIONS: [string, string, string][] = [
  ['person_add', '+ Tambah Siswa', '/dashboard/master-data/siswa'],
  ['badge', '+ Tambah Personel', '/dashboard/master-data/guru-pegawai'],
  ['upload_file', 'Import Excel', '/dashboard/master-data/import-export'],
  ['meeting_room', 'Kelola Rombel', '/dashboard/master-data/siswa'],
  ['history', 'Audit Log', '/dashboard/audit-log'],
];

function ReadinessRow(props: {
  title: string;
  detail: string;
  complete: boolean;
  href: string;
}) {
  return (
    <Link
      className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-canvas-base"
      href={props.href}
    >
      <div>
        <div className="font-label-md text-label-md font-semibold text-text-primary">
          {props.title}
        </div>
        <div className="font-caption text-caption text-text-muted">{props.detail}</div>
      </div>
      <span
        className={`shrink-0 rounded-full px-3 py-1 font-caption text-caption ${
          props.complete
            ? 'bg-status-present text-text-primary'
            : 'bg-status-sick text-text-primary'
        }`}
      >
        {props.complete ? 'Lengkap' : 'Perlu Perhatian'}
      </span>
    </Link>
  );
}

/**
 * Stitch screen "Dashboard Utama Administrator (Command Center)" (#29): greeting header,
 * today's attendance feature card, school stats, master-data readiness, priority gaps, and
 * quick actions backed by the master-data inventory.
 *
 * @param props - Signed-in administrator's display name.
 * @returns The admin command center dashboard.
 */
export function AdminCommandCenter(props: { displayName: string }) {
  const inventory = useQuery({
    queryKey: [...MASTER_DATA_QUERY_KEY],
    queryFn: async () => await loadMasterData(),
    gcTime: 0,
    retry: false,
  });
  const { data } = inventory;
  const stats = buildStats(data);
  const {
    active,
    activeStudents,
    classes,
    gapCount,
    gaps,
    gradeCounts,
    guruCount,
    homeroomCount,
    noHomeroom,
    staffCount,
    subjectCoverage,
    subjectsWithoutTeacher,
  } = stats;

  return (
    <div className="attendly text-body-md text-on-surface">
      <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-8 px-5 py-8">
        <section className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <span className="font-eyebrow text-eyebrow text-pine-deep uppercase">
              Pusat Kendali Administrasi
            </span>
            <h1 className="mt-1 font-headline-lg text-headline-lg text-text-primary">
              Selamat pagi, {props.displayName}
            </h1>
            <p className="mt-1 font-body-md text-body-md text-text-muted">
              Berikut kondisi operasional dan administrasi sekolah.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-4 font-caption text-caption text-text-muted">
              <span>{displayDate()}</span>
              <span className="flex items-center gap-1">
                <MasterIcon className="text-[14px] text-pine-deep" name="sync" />
                Data langsung dari basis data sekolah
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              href="/dashboard/master-data/import-export"
            >
              <MasterIcon className="text-[18px]" name="upload_file" />
              Import Excel
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
              href="/dashboard/master-data/siswa"
            >
              <MasterIcon className="text-[18px]" name="person_add" />
              + Tambah Siswa
            </Link>
          </div>
        </section>

        {inventory.isError ? (
          <div className="rounded-xl border border-error/20 bg-error-container p-3">
            <p className="text-sm text-error" role="alert">
              Data dashboard gagal dimuat.
            </p>
          </div>
        ) : null}

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-5 rounded-[20px] bg-pine-deep p-6 text-on-primary lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-eyebrow text-eyebrow text-on-primary-container uppercase">
                  Ringkasan Kehadiran
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-pine-hover px-3 py-1 font-caption text-caption text-amber-gold">
                  <MasterIcon className="text-[14px]" name="trending_up" />
                  Rekap bulan ini
                </span>
              </div>
              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-headline-xl text-headline-xl tracking-tight text-amber-gold tabular-nums">
                  {activeStudents.length} Siswa
                </span>
                <span className="font-body-md text-body-md text-on-primary-container">
                  tersebar di {classes.length} rombel
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-on-primary-fixed-variant pt-4 sm:grid-cols-4">
              <div>
                <div className="font-headline-sm text-headline-sm text-on-primary tabular-nums">
                  {guruCount}
                </div>
                <div className="font-caption text-caption text-on-primary-container">Guru</div>
              </div>
              <div>
                <div className="font-headline-sm text-headline-sm text-amber-gold tabular-nums">
                  {staffCount}
                </div>
                <div className="font-caption text-caption text-on-primary-container">Staff &amp; TU</div>
              </div>
              <div>
                <div className="font-headline-sm text-headline-sm text-on-primary tabular-nums">
                  {homeroomCount}
                </div>
                <div className="font-caption text-caption text-on-primary-container">
                  Wali Kelas
                </div>
              </div>
              <div>
                <div className="font-headline-sm text-headline-sm text-status-absent tabular-nums">
                  {noHomeroom.length}
                </div>
                <div className="font-caption text-caption text-on-primary-container">
                  Tanpa Wali
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7">
            <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-6 sm:col-span-2 sm:flex-row sm:items-center">
              <div>
                <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
                  Total Siswa Aktif
                </span>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="font-headline-lg text-headline-lg text-text-primary tabular-nums">
                    {activeStudents.length} Siswa
                  </span>
                  <span className="font-label-md text-label-md text-text-muted">
                    tersebar di {classes.length} rombel
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start rounded-xl bg-pine-light px-3.5 py-2 text-pine-deep sm:self-center">
                <MasterIcon className="text-[20px]" name="school" />
                <span className="font-label-md text-label-md font-semibold">Terdaftar</span>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-6">
              <div className="flex items-center justify-between">
                <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
                  Total Guru &amp; Staff
                </span>
                <MasterIcon className="text-[20px] text-pine-deep" name="badge" />
              </div>
              <div>
                <div className="font-headline-lg text-headline-lg text-text-primary tabular-nums">
                  {data ? data.staff.length : '…'} Personel
                </div>
                <p className="mt-1 font-label-md text-label-md text-text-muted">
                  {guruCount} Guru • {staffCount} Staff &amp; TU
                </p>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-6">
              <div className="flex items-center justify-between">
                <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
                  Rombongan Belajar
                </span>
                <MasterIcon className="text-[20px] text-pine-deep" name="meeting_room" />
              </div>
              <div>
                <div className="font-headline-lg text-headline-lg text-text-primary tabular-nums">
                  {classes.length} Rombel
                </div>
                <p className="mt-1 font-label-md text-label-md text-text-muted">
                  {homeroomCount}/{classes.length} memiliki wali kelas
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-[20px] border border-border-subtle bg-surface-card p-6 sm:col-span-2">
              <div>
                <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
                  Cakupan Penugasan Guru
                </span>
                <p className="mt-1 font-headline-sm text-headline-sm text-text-primary tabular-nums">
                  {subjectCoverage}% ({subjectsWithoutTeacher.length} Mapel Belum Terisi)
                </p>
              </div>
              <Link
                className="inline-flex items-center gap-1 font-caption text-caption font-semibold text-pine-deep hover:underline"
                href="/dashboard/master-data/guru-pegawai"
              >
                Kelola
                <MasterIcon className="text-[15px]" name="arrow_forward" />
              </Link>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-headline-sm text-headline-sm text-text-primary">
                Kesiapan Master Data Sekolah
              </h2>
              <p className="font-label-md text-label-md text-text-muted">
                Ringkasan kelengkapan data inti sebelum operasional presensi dan pelaporan.
              </p>
            </div>
            <span className="font-caption text-caption text-text-muted">
              Klik baris untuk mengelola domain terkait
            </span>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
              <div className="mb-3 flex items-center gap-2.5 border-b border-border-subtle pb-3">
                <MasterIcon className="text-[20px] text-pine-deep" name="groups" />
                <h3 className="font-label-md text-label-md font-semibold text-text-primary">
                  People (SDM &amp; Peserta Didik)
                </h3>
              </div>
              <div className="divide-y divide-border-subtle">
                <ReadinessRow
                  complete={activeStudents.length > 0}
                  detail={`${activeStudents.length} data induk tervalidasi`}
                  href="/dashboard/master-data/siswa"
                  title="Siswa"
                />
                <ReadinessRow
                  complete={guruCount > 0}
                  detail={`${guruCount} akun pengajar aktif`}
                  href="/dashboard/master-data/guru-pegawai"
                  title="Guru"
                />
                <ReadinessRow
                  complete={staffCount > 0 && staffCount === data?.staff.filter((s) => s.is_active && s.roles.includes('tu')).length}
                  detail={`${staffCount} tenaga kependidikan`}
                  href="/dashboard/master-data/guru-pegawai"
                  title="Staff & TU"
                />
              </div>
            </div>
            <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
              <div className="mb-3 flex items-center gap-2.5 border-b border-border-subtle pb-3">
                <MasterIcon className="text-[20px] text-pine-deep" name="account_tree" />
                <h3 className="font-label-md text-label-md font-semibold text-text-primary">
                  Academic Structure
                </h3>
              </div>
              <div className="divide-y divide-border-subtle">
                <ReadinessRow
                  complete={classes.length > 0}
                  detail={`${classes.length} rombel terbentuk`}
                  href="/dashboard/master-data/siswa"
                  title="Rombongan Belajar"
                />
                <ReadinessRow
                  complete={classes.length > 0 && homeroomCount === classes.length}
                  detail={`${homeroomCount}/${classes.length} rombel memiliki wali kelas`}
                  href="/dashboard/master-data/guru-pegawai"
                  title="Wali Kelas"
                />
                <ReadinessRow
                  complete={subjectsWithoutTeacher.length === 0}
                  detail={`${subjectsWithoutTeacher.length} mapel belum ada pengampu`}
                  href="/dashboard/master-data/mata-pelajaran"
                  title="Mata Pelajaran & Pengampu"
                />
              </div>
            </div>
            <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
              <div className="mb-3 flex items-center gap-2.5 border-b border-border-subtle pb-3">
                <MasterIcon className="text-[20px] text-pine-deep" name="calendar_month" />
                <h3 className="font-label-md text-label-md font-semibold text-text-primary">
                  Academic Configuration
                </h3>
              </div>
              <div className="divide-y divide-border-subtle">
                <ReadinessRow
                  complete={active?.nama !== undefined}
                  detail={active ? `${active.nama} Aktif` : 'Belum ada tahun ajaran aktif'}
                  href="/dashboard/master-data/tahun-ajaran"
                  title="Tahun Ajaran"
                />
                <ReadinessRow
                  complete={(data?.holidays.length ?? 0) > 0}
                  detail={`${data?.holidays.length ?? 0} hari libur terdaftar`}
                  href="/dashboard/master-data/kalender"
                  title="Kalender Akademik"
                />
              </div>
            </div>
            <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
              <div className="mb-3 flex items-center gap-2.5 border-b border-border-subtle pb-3">
                <MasterIcon className="text-[20px] text-pine-deep" name="account_balance" />
                <h3 className="font-label-md text-label-md font-semibold text-text-primary">
                  Institution
                </h3>
              </div>
              <div className="divide-y divide-border-subtle">
                <ReadinessRow
                  complete={data !== undefined}
                  detail={`${data?.school.nama ?? '—'} • ${data?.school.jenjang ?? '—'}`}
                  href="/dashboard/master-data/profil-sekolah"
                  title="Profil & Identitas Sekolah"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-headline-sm text-headline-sm text-text-primary">
                Perlu Tindakan Segera
              </h2>
              <p className="font-caption text-caption text-text-muted">
                {gapCount} Item Prioritas
              </p>
            </div>
            <MasterIcon className="text-[20px] text-amber-dark" name="notification_important" />
          </div>
          {gaps.length === 0 ? (
            <p className="font-caption text-caption text-text-muted">
              Semua domain master data sudah lengkap.
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {gaps.map((gap) => (
              <div className="rounded-xl border border-amber-gold bg-amber-surface p-4" key={gap.key}>
                <p className="font-label-md text-label-md font-semibold text-text-primary">
                  {gap.title}
                </p>
                <p className="mt-1 font-caption text-caption text-amber-dark">{gap.detail}</p>
                <Link
                  className="mt-2 inline-flex items-center gap-1 font-caption text-caption font-semibold text-pine-deep hover:underline"
                  href={gap.href}
                >
                  {gap.action}
                  <MasterIcon className="text-[14px]" name="arrow_forward" />
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
            <h2 className="mb-4 font-label-md text-label-md font-semibold text-text-primary">
              Distribusi Akademik
            </h2>
            <p className="mb-3 font-caption text-caption text-text-muted">
              Sebaran rombel per tingkat
            </p>
            <div className="space-y-3">
              {gradeCounts.map((item) => (
                <div className="flex items-center justify-between" key={item.tingkat}>
                  <span className="font-label-md text-label-md text-text-primary">
                    Tingkat {item.tingkat}
                  </span>
                  <span className="font-caption text-caption text-text-muted">
                    {item.classes} rombel
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-6">
            <div>
              <h2 className="mb-3 font-label-md text-label-md font-semibold text-text-primary">
                Aksi Cepat Administrasi
              </h2>
              <p className="font-caption text-caption text-text-muted">
                Pintasan operasional harian untuk pengelolaan data sekolah.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_ACTIONS.map(([icon, label, href]) => (
                <Link
                  className="flex items-center gap-2 rounded-xl border border-border-control bg-surface-card px-3 py-2.5 font-caption text-caption font-semibold text-pine-deep hover:bg-canvas-base"
                  href={href}
                  key={label}
                >
                  <MasterIcon className="text-[18px]" name={icon} />
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
