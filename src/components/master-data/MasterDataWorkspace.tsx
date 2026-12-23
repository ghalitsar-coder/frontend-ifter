'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  MasterAcademicYears,
  MasterClasses,
  MasterHolidays,
} from '@/components/master-data/MasterAcademicSetup';
import { activeTeachers } from '@/components/master-data/masterDataOptions';
import { MasterStaffAccounts, MasterStudents } from '@/components/master-data/MasterPeopleSetup';
import { MasterSubjects } from '@/components/master-data/MasterSubjects';
import { MasterTransfer } from '@/components/master-data/MasterTransfer';
import { Button } from '@/components/ui/button';
import { Link } from '@/libs/I18nNavigation';
import { loadMasterData, MASTER_DATA_QUERY_KEY } from '@/services/masterDataApi';
import type { MasterData } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';

function MasterProgress(props: { data: MasterData }) {
  const t = useTranslations('MasterDataPage');
  const { data } = props;
  const year = data.academic_years.find((item) => item.is_active);
  const classes = data.classes.filter((item) => item.academic_year_id === year?.id);
  const classIds = new Set(classes.map((item) => item.id));
  const teachers = activeTeachers(data);
  const teacherIds = new Set(teachers.map((item) => item.id));
  const subjectIds = new Set(data.subjects.map((item) => item.id));
  const enrolledClassIds = new Set(
    data.students.filter((item) => item.is_active).map((item) => item.class_id),
  );
  const enrollmentCount = data.students.filter(
    (item) => item.is_active && classIds.has(item.class_id ?? 0),
  ).length;
  const classesWithStudents = classes.filter((item) => enrolledClassIds.has(item.id)).length;
  const homeroomCount = classes.filter((item) => teacherIds.has(item.wali_kelas_id ?? 0)).length;
  const classesWithSubjects = new Set(
    data.assignments
      .filter(
        (item) =>
          classIds.has(item.class_id) &&
          teacherIds.has(item.teacher_id) &&
          subjectIds.has(item.subject_id),
      )
      .map((item) => item.class_id),
  ).size;
  const hasTu = data.staff.some((item) => item.is_active && item.roles.includes('tu'));
  const steps = [
    {
      id: 'academic-years',
      label: t('academic_years'),
      detail: year
        ? `${year.nama} · ${year.semester === 'ganjil' ? t('odd') : t('even')}`
        : t('no_active_year'),
      done: Boolean(year),
    },
    {
      id: 'classes',
      label: t('classes'),
      detail: t('class_progress', { assigned: homeroomCount, total: classes.length }),
      done: classes.length > 0 && homeroomCount === classes.length,
    },
    {
      id: 'students',
      label: t('students'),
      detail: t('student_progress', { count: enrollmentCount }),
      done: classes.length > 0 && classesWithStudents === classes.length,
    },
    {
      id: 'staff',
      label: t('staff'),
      detail: t('teacher_progress', { count: teachers.length }),
      done: teachers.length > 0,
    },
    {
      id: 'subjects',
      label: t('subjects'),
      detail: t('subject_progress', { assigned: classesWithSubjects, total: classes.length }),
      done: classes.length > 0 && classesWithSubjects === classes.length,
    },
  ];
  const ready = steps.filter((step) => step.done).length;

  return (
    <section
      aria-labelledby="master-progress"
      className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="master-progress" className="text-lg font-bold text-pine-deep">
          {t('setup_progress')}
        </h2>
        <p className="text-sm font-medium text-pine-deep">
          {t('completed', { ready, total: steps.length })}
        </p>
      </div>
      <progress
        aria-labelledby="master-progress"
        value={ready}
        max={steps.length}
        className="mt-2 h-2 w-full accent-pine-deep"
      />
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {steps.map((step) => (
          <li key={step.id}>
            <a
              className="block rounded-xl border border-border-subtle px-3 py-2 hover:bg-pine-light/40"
              href={`#${step.id}`}
            >
              <span className="block text-sm font-semibold text-text-primary">{step.label}</span>
              <span className="block text-xs text-text-muted">{step.detail}</span>
              <span
                className={`mt-1 block text-xs font-semibold ${step.done ? 'text-pine-deep' : 'text-amber-dark'}`}
              >
                {step.done ? t('ready') : t('pending')}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted">
        <a className="underline" href="#staff">
          {hasTu ? t('qr_ready') : t('qr_needs_tu')}
        </a>
        <a className="underline" href="#holidays">
          {t('holiday_progress', {
            count: data.holidays.filter((item) => item.academic_year_id === year?.id).length,
          })}
        </a>
      </p>
    </section>
  );
}

export function MasterDataWorkspace(props: { schoolId?: number }) {
  const t = useTranslations('MasterDataPage');
  const router = useRouter();
  const inventory = useQuery({
    queryKey: [...MASTER_DATA_QUERY_KEY, props.schoolId],
    queryFn: async () => await loadMasterData(props.schoolId),
    gcTime: 0,
    retry: false,
  });
  const sessionError =
    inventory.error instanceof PresensiApiError &&
    (inventory.error.status === 401 || inventory.error.status === 403);
  const data = sessionError ? undefined : inventory.data;
  return (
    <div className="mx-auto w-full max-w-[90rem] space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-pine-deep sm:text-3xl">
          {t('title')}
        </h1>
        {data ? (
          <p className="mt-1 text-sm text-text-muted">
            <span>{data.school.nama}</span> · {data.school.jenjang}
          </p>
        ) : null}
      </header>
      {inventory.isPending ? (
        <output className="text-sm text-text-muted">{t('loading')}</output>
      ) : null}
      {inventory.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-error/20 bg-error-container p-3">
          <p role="alert" className="text-sm text-error">
            {sessionError ? t('session_failed') : t('load_failed')}
          </p>
          {sessionError ? (
            <Link className="text-sm font-semibold underline" href="/sign-in">
              {t('sign_in')}
            </Link>
          ) : (
            <Button
              variant="outline"
              disabled={inventory.isFetching}
              onClick={() => {
                void inventory.refetch();
              }}
            >
              {t('retry')}
            </Button>
          )}
        </div>
      ) : null}
      {data ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
              href="/dashboard/master-data/mata-pelajaran"
            >
              Katalog Mata Pelajaran
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              href="/dashboard/master-data/tahun-ajaran"
            >
              Tahun Ajaran &amp; Semester
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              href="/dashboard/master-data/siswa"
            >
              Data Siswa &amp; Rombel
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              href="/dashboard/master-data/kalender"
            >
              Kalender Akademik
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              href="/dashboard/master-data/profil-sekolah"
            >
              Profil Sekolah
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              href="/dashboard/master-data/import-export"
            >
              Pusat Import &amp; Export
            </Link>
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              href="/dashboard/master-data/guru-pegawai"
            >
              Guru &amp; Pegawai
            </Link>
          </div>
          <MasterProgress data={data} />
          <MasterTransfer
            schoolId={data.school.id}
            onSaved={() => {
              router.refresh();
            }}
          />
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <MasterAcademicYears data={data} />
            <MasterClasses data={data} />
            <MasterStudents data={data} />
            <MasterStaffAccounts data={data} />
            <MasterSubjects data={data} />
            <MasterHolidays data={data} />
          </div>
        </>
      ) : null}
    </div>
  );
}
