'use client';

import { useQuery } from '@tanstack/react-query';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import { Link } from '@/libs/I18nNavigation';
import { loadMasterData, MASTER_DATA_QUERY_KEY } from '@/services/masterDataApi';
import type { MasterData } from '@/services/masterDataApi';

type GapTone = 'primary' | 'amber' | 'critical' | 'outline';

type GapItem = {
  key: string;
  title: string;
  detail: string;
  href: string;
  action: string;
  tone: GapTone;
  dotClass: string;
};

type RecentAuditEvent = {
  id: number;
  actor_id: number;
  action: string;
  resource_id: number | null;
  status: number | null;
  created_at: string;
};

const CARD_SHADOW = 'shadow-[0_8px_24px_rgba(23,63,54,0.05)]';

const GRADE_BAR_CLASS: Record<number, string> = {
  7: 'bg-pine-deep',
  8: 'bg-pine-hover',
  9: 'bg-amber-gold',
};

const GAP_BUTTON_CLASS: Record<GapTone, string> = {
  amber: 'bg-amber-gold text-pine-deep hover:bg-amber-hover',
  critical: 'bg-pine-deep text-on-primary hover:bg-pine-hover',
  primary: 'bg-pine-deep text-on-primary hover:bg-pine-hover',
  outline:
    'border border-border-control bg-surface-card text-pine-deep hover:bg-canvas-base',
};

function formatLongDate(timestamp: number) {
  const date = timestamp > 0 ? new Date(timestamp) : new Date();
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' }).format(date);
}

function formatSyncTime(timestamp: number) {
  if (!timestamp) {
    return 'Menyinkronkan…';
  }
  const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
  return `Hari ini, ${time} WIB`;
}

function formatEventTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)} WIB`;
}

function eventIcon(action: string): { icon: string; toneClass: string } {
  const upper = action.toUpperCase();
  if (upper.includes('IMPORT') || upper.includes('EXPORT')) {
    return { icon: 'upload_file', toneClass: 'bg-pine-light text-pine-deep' };
  }
  if (upper.includes('SUBJECT') || upper.includes('MAPEL')) {
    return { icon: 'menu_book', toneClass: 'bg-pine-light text-pine-deep' };
  }
  if (upper.startsWith('PUT') || upper.startsWith('PATCH')) {
    return { icon: 'edit_note', toneClass: 'bg-amber-surface text-amber-dark' };
  }
  if (upper.startsWith('DELETE')) {
    return { icon: 'delete', toneClass: 'bg-error-container text-on-error-container' };
  }
  return { icon: 'person_add', toneClass: 'bg-pine-light text-pine-deep' };
}

function eventSummary(event: RecentAuditEvent) {
  const [verb = '', path = event.action] = event.action.split(' ');
  const cleaned = path.replace(/^\/?(?:api\/)?v1\//u, '').replaceAll('/', ' / ');
  if (verb === 'POST') {
    return `menambahkan data pada ${cleaned}`;
  }
  if (verb === 'PUT' || verb === 'PATCH') {
    return `memperbarui data pada ${cleaned}`;
  }
  if (verb === 'DELETE') {
    return `menghapus data pada ${cleaned}`;
  }
  return `mengakses ${cleaned}`;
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
      dotClass: 'bg-amber-gold',
      href: '/dashboard/master-data/guru-pegawai',
      key: 'homeroom',
      title: `${noHomeroom.length} Rombel Belum Memiliki Wali Kelas`,
      tone: 'amber',
    });
  }
  if (subjectsWithoutTeacher.length > 0) {
    gaps.push({
      action: 'Atur Pengampu',
      detail: `${subjectsWithoutTeacher.map((subject) => subject.nama).join(', ')} belum terhubung dengan guru pengampu.`,
      dotClass: 'bg-amber-gold',
      href: '/dashboard/master-data/mata-pelajaran',
      key: 'subjects',
      title: `${subjectsWithoutTeacher.length} Mata Pelajaran Belum Memiliki Pengampu`,
      tone: 'outline',
    });
  }
  if (inactiveStaff > 0) {
    gaps.push({
      action: 'Kelola Personel',
      detail: `${inactiveStaff} akun personel nonaktif perlu ditinjau atau diaktifkan kembali.`,
      dotClass: 'bg-status-absent',
      href: '/dashboard/master-data/guru-pegawai',
      key: 'staff',
      title: `${inactiveStaff} Akun Personel Belum Aktif`,
      tone: 'critical',
    });
  }
  if (!activeYear(data)) {
    gaps.push({
      action: 'Aktifkan Tahun Ajaran',
      detail: 'Belum ada tahun ajaran aktif yang ditetapkan pada master data sekolah.',
      dotClass: 'bg-pine-deep',
      href: '/dashboard/master-data/tahun-ajaran',
      key: 'year',
      title: 'Tahun Ajaran Aktif Belum Ditetapkan',
      tone: 'outline',
    });
  }
  if (data.holidays.length === 0) {
    gaps.push({
      action: 'Lengkapi Kalender',
      detail: 'Hari libur dan jadwal efektif akademik belum tercatat pada kalender.',
      dotClass: 'bg-pine-deep',
      href: '/dashboard/master-data/kalender',
      key: 'holidays',
      title: 'Kalender Akademik Belum Memiliki Hari Libur',
      tone: 'outline',
    });
  }
  return gaps;
}

type GradeStat = {
  classes: number;
  students: number;
  tingkat: number;
};

type AdminStats = {
  active: ReturnType<typeof activeYear>;
  activeStudents: MasterData['students'];
  activeStaffCount: number;
  activeNonGuruCount: number;
  classes: ReturnType<typeof yearClasses>;
  gapCount: number;
  gaps: GapItem[];
  gradeCounts: GradeStat[];
  guruCount: number;
  homeroomCount: number;
  noHomeroom: ReturnType<typeof yearClasses>;
  nonGuruCount: number;
  readinessPct: number;
  subjectCount: number;
  coveredSubjectCount: number;
  subjectCoverage: number;
  subjectsWithoutTeacher: MasterData['subjects'];
};

function buildStats(data: MasterData | undefined): AdminStats {
  const classes = data ? yearClasses(data) : [];
  const activeStudents = data ? data.students.filter((student) => student.is_active) : [];
  const guruList = data ? data.staff.filter((staff) => staff.roles.includes('guru')) : [];
  const nonGuruList = data ? data.staff.filter((staff) => !staff.roles.includes('guru')) : [];
  const teacherIds = new Set(guruList.filter((staff) => staff.is_active).map((staff) => staff.id));
  const homeroomCount = classes.filter(
    (klass) => klass.wali_kelas_id !== null && teacherIds.has(klass.wali_kelas_id),
  ).length;
  const noHomeroom = classes.filter(
    (klass) => klass.wali_kelas_id === null || !teacherIds.has(klass.wali_kelas_id),
  );
  const subjects = data?.subjects ?? [];
  const subjectsWithoutTeacher = subjects.filter(
    (subject) => !(data?.assignments ?? []).some((item) => item.subject_id === subject.id),
  );
  const coveredSubjectCount = subjects.length - subjectsWithoutTeacher.length;
  const subjectCoverage =
    subjects.length > 0 ? Math.round((coveredSubjectCount / subjects.length) * 1000) / 10 : 0;

  const gradeCounts: GradeStat[] = [7, 8, 9].map((tingkat) => {
    const gradeClasses = classes.filter((klass) => klass.tingkat === tingkat);
    const gradeClassIds = new Set(gradeClasses.map((klass) => klass.id));
    const students = activeStudents.filter(
      (student) => student.class_id !== null && gradeClassIds.has(student.class_id),
    ).length;
    return { classes: gradeClasses.length, students, tingkat };
  });

  const checks = [
    activeStudents.length > 0,
    guruList.length > 0,
    nonGuruList.length > 0 && nonGuruList.every((staff) => staff.is_active),
    classes.length > 0,
    classes.length > 0 && homeroomCount === classes.length,
    subjects.length > 0 && subjectsWithoutTeacher.length === 0,
    Boolean(data ? activeYear(data) : undefined),
    (data?.holidays.length ?? 0) > 0,
    data !== undefined,
  ];
  const passed = checks.filter(Boolean).length;
  const readinessPct = Math.round((passed / checks.length) * 1000) / 10;
  const gaps = data ? buildGaps(data) : [];

  return {
    active: data ? activeYear(data) : undefined,
    activeNonGuruCount: nonGuruList.filter((staff) => staff.is_active).length,
    activeStaffCount: data ? data.staff.filter((staff) => staff.is_active).length : 0,
    activeStudents,
    classes,
    coveredSubjectCount,
    gapCount: gaps.length,
    gaps,
    gradeCounts,
    guruCount: guruList.length,
    homeroomCount,
    noHomeroom,
    nonGuruCount: nonGuruList.length,
    readinessPct,
    subjectCount: subjects.length,
    subjectCoverage,
    subjectsWithoutTeacher,
  };
}

function romanGrade(tingkat: number) {
  if (tingkat === 7) {
    return 'VII';
  }
  if (tingkat === 8) {
    return 'VIII';
  }
  return 'IX';
}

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

function RecentActivitiesCard(props: {
  events: RecentAuditEvent[];
  loading: boolean;
  error: boolean;
}) {
  return (
    <div
      className={`flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-space-lg lg:col-span-5 ${CARD_SHADOW}`}
    >
      <div>
        <div className="mb-space-md flex items-center justify-between gap-2">
          <h2 className="font-headline-sm text-headline-sm text-text-primary">
            Aktivitas Terbaru
          </h2>
          <span className="font-caption text-caption text-text-muted">Audit Log Live</span>
        </div>

        {props.loading ? (
          <p className="py-6 text-center font-caption text-caption text-text-muted">
            Memuat aktivitas terbaru…
          </p>
        ) : null}
        {props.error ? (
          <p className="py-6 text-center font-caption text-caption text-error">
            Aktivitas terbaru gagal dimuat.
          </p>
        ) : null}
        {!props.loading && !props.error && props.events.length === 0 ? (
          <p className="py-6 text-center font-caption text-caption text-text-muted">
            Belum ada aktivitas tercatat.
          </p>
        ) : null}

        {!props.loading && !props.error && props.events.length > 0 ? (
          <div className="space-y-4">
            {props.events.slice(0, 4).map((event) => {
              const visual = eventIcon(event.action);
              return (
                <div className="flex items-start gap-3" key={event.id}>
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${visual.toneClass}`}
                  >
                    <MasterIcon className="text-[16px]" name={visual.icon} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-label-md text-label-md text-text-primary">
                      <span className="font-semibold">Akun #{event.actor_id}</span>{' '}
                      {eventSummary(event)}
                    </p>
                    <span className="font-caption text-caption text-text-muted">
                      {formatEventTime(event.created_at)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="mt-space-md border-t border-border-subtle pt-space-md">
        <Link
          className="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:text-pine-hover"
          href="/dashboard/audit-log"
        >
          Buka Audit Log
          <MasterIcon className="text-[18px]" name="arrow_forward" />
        </Link>
      </div>
    </div>
  );
}

function ExecutiveOverviewSection(props: {
  stats: AdminStats;
  staffTotal: number | undefined;
  loading: boolean;
}) {
  const { stats } = props;
  const sparkBars = [
    { label: 'VII', value: stats.gradeCounts[0]?.students ?? 0 },
    { label: 'VIII', value: stats.gradeCounts[1]?.students ?? 0 },
    { label: 'IX', value: stats.gradeCounts[2]?.students ?? 0 },
    { label: 'Guru', value: stats.guruCount },
    { label: 'Siap', value: stats.readinessPct, active: true },
  ];
  const maxSparkValue = Math.max(1, ...sparkBars.slice(0, 4).map((bar) => bar.value));

  return (
    <section className="grid grid-cols-1 gap-gutter lg:grid-cols-12">
      <div
        className={`flex flex-col justify-between rounded-[20px] bg-pine-deep p-space-lg text-on-primary md:p-space-xl lg:col-span-5 ${CARD_SHADOW}`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-eyebrow text-eyebrow text-on-primary-container uppercase">
              Kesiapan Operasional
            </span>
            <Link
              className="inline-flex items-center gap-1 rounded-full bg-pine-hover px-3 py-1 font-caption text-caption text-amber-gold transition-colors hover:bg-pine-hover/80"
              href="/dashboard/rekap"
            >
              <MasterIcon className="text-[14px]" name="trending_up" />
              Rekap presensi
            </Link>
          </div>
          <div className="mt-space-md flex items-baseline gap-3">
            <span className="font-headline-xl text-headline-xl tracking-tight text-amber-gold tabular-nums">
              {props.loading ? '…' : `${String(stats.readinessPct).replace('.', ',')}%`}
            </span>
            <span className="font-body-md text-body-md text-on-primary-container">
              dari 9 indikator inti
            </span>
          </div>
        </div>

        <div className="my-space-lg">
          <div className="flex h-16 items-end justify-between gap-2 px-1">
            {sparkBars.map((bar) => {
              const pct = bar.active
                ? Math.max(18, Math.round(bar.value))
                : Math.max(18, Math.round((bar.value / maxSparkValue) * 100));
              return (
                <div
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                  key={bar.label}
                >
                  <div
                    className={`w-full rounded-t-md ${
                      bar.active ? 'bg-amber-gold' : 'bg-on-primary-container/35'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                  <span
                    className={`font-caption text-caption ${
                      bar.active ? 'font-semibold text-amber-gold' : 'text-on-primary-container'
                    }`}
                  >
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-on-primary-fixed-variant pt-space-md sm:grid-cols-4">
          <div>
            <div className="font-headline-sm text-headline-sm text-on-primary tabular-nums">
              {stats.activeStaffCount}
            </div>
            <div className="font-caption text-caption text-on-primary-container">SDM Aktif</div>
          </div>
          <div>
            <div className="font-headline-sm text-headline-sm text-amber-gold tabular-nums">
              {stats.coveredSubjectCount}
            </div>
            <div className="font-caption text-caption text-on-primary-container">Mapel Isi</div>
          </div>
          <div>
            <div className="font-headline-sm text-headline-sm text-on-primary tabular-nums">
              {stats.homeroomCount}
            </div>
            <div className="font-caption text-caption text-on-primary-container">Wali Kelas</div>
          </div>
          <div>
            <div className="font-headline-sm text-headline-sm text-status-absent tabular-nums">
              {stats.noHomeroom.length}
            </div>
            <div className="font-caption text-caption text-on-primary-container">Tanpa Wali</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-gutter sm:grid-cols-2 lg:col-span-7">
        <div
          className={`flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-space-lg sm:col-span-2 sm:flex-row sm:items-center ${CARD_SHADOW}`}
        >
          <div>
            <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
              Total Siswa Aktif
            </span>
            <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
              <span className="font-headline-lg text-headline-lg text-text-primary tabular-nums">
                {props.loading ? '…' : `${stats.activeStudents.length} Siswa`}
              </span>
              <span className="font-label-md text-label-md text-text-muted">
                tersebar di {stats.classes.length} rombel
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start rounded-xl bg-pine-light px-3.5 py-2 text-pine-deep sm:self-center">
            <MasterIcon className="text-[20px]" name="school" />
            <span className="font-label-md text-label-md font-semibold">
              {stats.activeStudents.length > 0 ? 'Terdaftar' : 'Belum Ada Data'}
            </span>
          </div>
        </div>

        <div
          className={`flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
        >
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
              Total Guru &amp; Staff
            </span>
            <MasterIcon className="text-[20px] text-pine-deep" name="badge" />
          </div>
          <div className="mt-space-md">
            <div className="font-headline-lg text-headline-lg text-text-primary tabular-nums">
              {props.staffTotal === undefined ? '…' : `${props.staffTotal} Personel`}
            </div>
            <p className="mt-1 font-label-md text-label-md text-text-muted">
              {stats.guruCount} Guru • {stats.nonGuruCount} Staff &amp; TU
            </p>
          </div>
        </div>

        <div
          className={`flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
        >
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
              Rombongan Belajar
            </span>
            <MasterIcon className="text-[20px] text-pine-deep" name="meeting_room" />
          </div>
          <div className="mt-space-md">
            <div className="font-headline-lg text-headline-lg text-text-primary tabular-nums">
              {props.loading ? '…' : `${stats.classes.length} Rombel`}
            </div>
            <p
              className={`mt-1 flex items-center gap-1.5 font-label-md text-label-md ${
                stats.noHomeroom.length > 0 ? 'text-amber-dark' : 'text-text-muted'
              }`}
            >
              {stats.noHomeroom.length > 0 ? (
                <span className="h-1.5 w-1.5 rounded-full bg-amber-gold" />
              ) : null}
              {stats.homeroomCount}/{stats.classes.length} memiliki wali kelas
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ReadinessSection(props: {
  stats: AdminStats;
  data: MasterData | undefined;
}) {
  const { stats, data } = props;
  const inactiveNonGuru = stats.nonGuruCount - stats.activeNonGuruCount;
  return (
    <section className="space-y-space-md">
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
      <div className="grid grid-cols-1 gap-gutter md:grid-cols-2">
        <div
          className={`rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
        >
          <div className="mb-3 flex items-center gap-2.5 border-b border-border-subtle pb-3">
            <MasterIcon className="text-[20px] text-pine-deep" name="groups" />
            <h3 className="font-label-md text-label-md font-semibold text-text-primary">
              People (SDM &amp; Peserta Didik)
            </h3>
          </div>
          <div className="divide-y divide-border-subtle">
            <ReadinessRow
              complete={stats.activeStudents.length > 0}
              detail={`${stats.activeStudents.length} data induk tervalidasi`}
              href="/dashboard/master-data/siswa"
              title="Siswa"
            />
            <ReadinessRow
              complete={stats.guruCount > 0}
              detail={`${stats.guruCount} akun pengajar aktif`}
              href="/dashboard/master-data/guru-pegawai"
              title="Guru"
            />
            <ReadinessRow
              complete={stats.nonGuruCount > 0 && inactiveNonGuru === 0}
              detail={
                inactiveNonGuru > 0
                  ? `${inactiveNonGuru} akun belum aktif`
                  : `${stats.nonGuruCount} tenaga kependidikan aktif`
              }
              href="/dashboard/master-data/guru-pegawai"
              title="Staff & TU"
            />
          </div>
        </div>

        <div
          className={`rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
        >
          <div className="mb-3 flex items-center gap-2.5 border-b border-border-subtle pb-3">
            <MasterIcon className="text-[20px] text-pine-deep" name="account_tree" />
            <h3 className="font-label-md text-label-md font-semibold text-text-primary">
              Academic Structure
            </h3>
          </div>
          <div className="divide-y divide-border-subtle">
            <ReadinessRow
              complete={stats.classes.length > 0}
              detail={`${stats.classes.length} rombel terbentuk`}
              href="/dashboard/master-data/siswa"
              title="Rombongan Belajar"
            />
            <ReadinessRow
              complete={stats.classes.length > 0 && stats.noHomeroom.length === 0}
              detail={`${stats.homeroomCount}/${stats.classes.length} rombel memiliki wali kelas`}
              href="/dashboard/master-data/guru-pegawai"
              title="Wali Kelas"
            />
            <ReadinessRow
              complete={stats.subjectCount > 0 && stats.subjectsWithoutTeacher.length === 0}
              detail={`${stats.subjectsWithoutTeacher.length} mapel belum ada pengampu`}
              href="/dashboard/master-data/mata-pelajaran"
              title="Mata Pelajaran & Pengampu"
            />
          </div>
        </div>

        <div
          className={`rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
        >
          <div className="mb-3 flex items-center gap-2.5 border-b border-border-subtle pb-3">
            <MasterIcon className="text-[20px] text-pine-deep" name="calendar_month" />
            <h3 className="font-label-md text-label-md font-semibold text-text-primary">
              Academic Configuration
            </h3>
          </div>
          <div className="divide-y divide-border-subtle">
            <ReadinessRow
              complete={stats.active?.nama !== undefined}
              detail={stats.active ? `${stats.active.nama} Aktif` : 'Belum ada tahun ajaran aktif'}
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

        <div
          className={`rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
        >
          <div className="mb-3 flex items-center gap-2.5 border-b border-border-subtle pb-3">
            <MasterIcon className="text-[20px] text-pine-deep" name="domain" />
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
  );
}

/**
 * Stitch screen "Dashboard Utama Administrator (Command Center)" (#29): greeting header,
 * featured readiness overview card with sparkline, supporting KPI cards, master-data readiness
 * domains, priority actions list, academic distribution bars, live recent audit activity feed,
 * and quick actions bar backed by master-data and audit-log APIs.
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
  const recentAudit = useQuery({
    queryKey: ['audit-log', 'dashboard-recent'],
    queryFn: async () => {
      const result = await fetch('/api/backend/v1/audit-log?before=0', { cache: 'no-store' });
      if (!result.ok) {
        throw new Error('audit log failed');
      }
      const payload = (await result.json()) as { data?: RecentAuditEvent[] };
      return payload.data ?? [];
    },
    retry: false,
  });

  const { data } = inventory;
  const stats = buildStats(data);
  const schoolName = data?.school.nama ?? 'sekolah';
  const maxStudentGrade = Math.max(1, ...stats.gradeCounts.map((item) => item.students));

  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-space-2xl">
        {/* 1. Dashboard Introduction */}
        <section className="flex flex-col justify-between gap-space-lg lg:flex-row lg:items-end">
          <div className="space-y-2">
            <p className="font-eyebrow text-eyebrow text-text-muted uppercase">
              Pusat Kendali Administrasi
            </p>
            <h1 className="font-headline-lg text-headline-lg text-text-primary">
              Selamat pagi, {props.displayName}
            </h1>
            <p className="max-w-2xl font-body-md text-body-md text-on-surface-variant">
              Berikut kondisi operasional dan administrasi {schoolName}.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="mr-2 flex flex-col sm:items-end">
              <span className="font-label-md text-label-md text-text-primary">
                {formatLongDate(inventory.dataUpdatedAt)}
              </span>
              <button
                className="flex items-center gap-1 font-caption text-caption text-text-muted transition-colors hover:text-pine-deep"
                onClick={() => {
                  void inventory.refetch();
                  void recentAudit.refetch();
                }}
                type="button"
              >
                <MasterIcon className="text-[14px] text-pine-deep" name="sync" />
                Sinkronisasi Terakhir: {formatSyncTime(inventory.dataUpdatedAt)}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep transition-all duration-150 hover:bg-canvas-base active:scale-[0.98]"
                href="/dashboard/master-data/import-export"
              >
                <MasterIcon className="text-[18px]" name="upload_file" />
                Import Excel
              </Link>
              <Link
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary transition-all duration-150 hover:-translate-y-px hover:bg-pine-hover active:scale-[0.98]"
                href="/dashboard/master-data/siswa"
              >
                <MasterIcon className="text-[18px]" name="person_add" />
                + Tambah Siswa
              </Link>
            </div>
          </div>
        </section>

        {inventory.isError ? (
          <div className="rounded-xl border border-error/20 bg-error-container p-3">
            <p className="text-sm text-error" role="alert">
              Data dashboard gagal dimuat.
            </p>
          </div>
        ) : null}

        {/* 2. Executive Overview (Asymmetric Editorial Composition) */}
        <ExecutiveOverviewSection
          loading={inventory.isPending}
          staffTotal={data?.staff.length}
          stats={stats}
        />

        {/* 3. School Data Readiness */}
        <ReadinessSection data={data} stats={stats} />

        {/* 4. Attention Required */}
        <section
          className={`rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
        >
          <div className="mb-space-md flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <MasterIcon
                className="text-[22px] text-amber-dark"
                name="notification_important"
              />
              <h2 className="font-headline-sm text-headline-sm text-text-primary">
                Perlu Tindakan Segera
              </h2>
            </div>
            <span className="rounded-full border border-amber-gold bg-amber-surface px-3 py-1 font-caption text-caption text-amber-dark">
              {stats.gapCount} Item Prioritas
            </span>
          </div>

          {stats.gaps.length === 0 ? (
            <p className="py-4 font-caption text-caption text-text-muted">
              Semua domain master data sudah lengkap dan siap digunakan.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {stats.gaps.map((gap) => (
                <div
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                  key={gap.key}
                >
                  <div className="flex items-start gap-3">
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${gap.dotClass}`} />
                    <div>
                      <div className="font-label-md text-label-md font-semibold text-text-primary">
                        {gap.title}
                      </div>
                      <div className="font-caption text-caption text-text-muted">{gap.detail}</div>
                    </div>
                  </div>
                  <Link
                    className={`inline-flex h-10 shrink-0 items-center self-start rounded-xl px-4 font-label-md text-label-md font-semibold transition-colors sm:self-center ${GAP_BUTTON_CLASS[gap.tone]}`}
                    href={gap.href}
                  >
                    {gap.action}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. Academic Distribution & Recent Activities */}
        <section className="grid grid-cols-1 gap-gutter lg:grid-cols-12">
          <div
            className={`flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-space-lg lg:col-span-7 ${CARD_SHADOW}`}
          >
            <div>
              <div className="mb-space-md flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-headline-sm text-headline-sm text-text-primary">
                    Distribusi Akademik
                  </h2>
                  <p className="font-caption text-caption text-text-muted">
                    Sebaran siswa dan rombel per tingkat
                  </p>
                </div>
                <span className="rounded-full bg-pine-light px-3 py-1 font-caption text-caption text-pine-deep tabular-nums">
                  Total {stats.activeStudents.length} Siswa
                </span>
              </div>

              <div className="mt-space-md space-y-4">
                {stats.gradeCounts.map((item) => {
                  const pct =
                    stats.activeStudents.length > 0
                      ? Math.round((item.students / Math.max(stats.activeStudents.length, maxStudentGrade)) * 1000) / 10
                      : 0;
                  return (
                    <div key={item.tingkat}>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-label-md text-label-md font-semibold text-text-primary">
                          Tingkat {romanGrade(item.tingkat)}
                        </span>
                        <span className="font-caption text-caption text-text-muted tabular-nums">
                          {item.students} siswa • {item.classes} rombel
                        </span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-surface-container">
                        <div
                          className={`h-full rounded-full ${GRADE_BAR_CLASS[item.tingkat] ?? 'bg-pine-deep'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-space-lg flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-space-md">
              <div className="flex items-center gap-2">
                <MasterIcon className="text-[18px] text-pine-deep" name="assignment_ind" />
                <span className="font-label-md text-label-md text-text-primary">
                  Cakupan Penugasan Guru
                </span>
              </div>
              <Link
                className="font-label-md text-label-md font-semibold text-pine-deep hover:underline tabular-nums"
                href="/dashboard/master-data/mata-pelajaran"
              >
                {String(stats.subjectCoverage).replace('.', ',')}% ({stats.coveredSubjectCount}/
                {stats.subjectCount} Mapel Terisi)
              </Link>
            </div>
          </div>

          <RecentActivitiesCard
            error={recentAudit.isError}
            events={recentAudit.data ?? []}
            loading={recentAudit.isPending}
          />
        </section>

        {/* 6. Quick Actions Bar */}
        <section className="flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-pine-light/70 p-space-lg md:flex-row md:items-center">
          <div>
            <h2 className="font-label-md text-label-md font-semibold text-pine-deep">
              Aksi Cepat Administrasi
            </h2>
            <p className="font-caption text-caption text-on-surface-variant">
              Pintasan operasional harian untuk pengelolaan data sekolah.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine-deep px-4 font-label-md text-label-md font-semibold text-on-primary transition-colors hover:bg-pine-hover active:scale-[0.98]"
              href="/dashboard/master-data/siswa"
            >
              <MasterIcon className="text-[18px]" name="person_add" />
              + Tambah Siswa
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:bg-canvas-base active:scale-[0.98]"
              href="/dashboard/master-data/guru-pegawai"
            >
              <MasterIcon className="text-[18px]" name="badge" />
              + Tambah Personel
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:bg-canvas-base active:scale-[0.98]"
              href="/dashboard/master-data/import-export"
            >
              <MasterIcon className="text-[18px]" name="upload_file" />
              Import Excel
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:bg-canvas-base active:scale-[0.98]"
              href="/dashboard/master-data/siswa"
            >
              <MasterIcon className="text-[18px]" name="meeting_room" />
              Kelola Rombel
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
