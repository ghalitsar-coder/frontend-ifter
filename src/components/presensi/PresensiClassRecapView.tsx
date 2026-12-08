'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';
import { periodSelectionForDate } from '@/components/presensi/PresensiPeriodFilter';
import { PresensiRecapCalendarModal } from '@/components/presensi/PresensiRecapCalendarModal';
import { PresensiRecapTable } from '@/components/presensi/PresensiRecapTable';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { AUTH_QUERY_KEY, PresensiApiError, getClasses } from '@/services/presensiApi';
import {
  correctStudentDailyAttendance,
  listStudentDailyAttendances,
  listStudentRecaps,
  verifyStudentRecap,
} from '@/services/recapApi';
import type { StudentDailyStatus, StudentRecap } from '@/types/recap';

const RECAP_PAGE_SIZE = 10;

/** Academic year value used by the year select, the July year of the school year. */
const ACADEMIC_YEARS = [2026, 2025] as const;

const SEMESTERS = ['ganjil', 'genap'] as const;

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

const ATTENTION_ALPA_THRESHOLD = 1;

const ATTENTION_RATE_THRESHOLD = 90;

const PERFECT_RATE = 100;

/**
 * Group recap rows per class so the header can show which class the list belongs to.
 *
 * @param students - Recap rows of the active period.
 * @returns One entry per class with its student count, sorted by class name.
 */
export function summarizeClasses(students: StudentRecap[]) {
  const byClass = new Map<number, { class_name: string; studentCount: number }>();

  for (const student of students) {
    const current = byClass.get(student.class_id);

    byClass.set(student.class_id, {
      class_name: student.class_name,
      studentCount: (current?.studentCount ?? 0) + 1,
    });
  }

  return [...byClass.values()].sort((left, right) =>
    left.class_name.localeCompare(right.class_name),
  );
}

/**
 * Whether a student needs follow up, meaning more than one absence or a low attendance rate.
 *
 * @param student - Recap row of the student.
 * @returns True when the student belongs to the "needs attention" tab.
 */
export function needsAttention(student: StudentRecap) {
  return (
    student.total_alpa > ATTENTION_ALPA_THRESHOLD ||
    student.persentase_hadir < ATTENTION_RATE_THRESHOLD
  );
}

/**
 * Teacher history and recap screen: monthly totals per student plus the daily correction calendar.
 *
 * Every number on this screen comes from the backend, which recomputes the recap from the
 * attendance log, so a session saved on the presensi page shows up here without a generate step.
 *
 * @returns Recap workspace.
 */
export function PresensiClassRecapView() {
  const t = useTranslations('PresensiHistoriPage');
  const queryClient = useQueryClient();
  const [selectedYear, setSelectedYear] = useState<number>(
    () => periodSelectionForDate().academicYear,
  );
  const [semester, setSemester] = useState<(typeof SEMESTERS)[number]>(
    () => periodSelectionForDate().semester,
  );
  const [selectedMonth, setSelectedMonth] = useState<number>(() => Number(format(new Date(), 'M')));
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'semua' | 'perhatian' | 'sempurna'>('semua');

  const [selectedStudent, setSelectedStudent] = useState<StudentRecap | null>(null);
  const [selectedDayRecord, setSelectedDayRecord] = useState<{
    day: number;
    status: StudentDailyStatus;
  } | null>(null);
  const [editStatus, setEditStatus] = useState<StudentDailyStatus>('hadir');
  const [editReason, setEditReason] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const classes = useQuery({
    queryFn: async () => await getClasses(),
    queryKey: ['presensi', 'classes'],
  });

  const recaps = useQuery({
    placeholderData: keepPreviousData,
    queryFn: async () => await listStudentRecaps(selectedMonth, selectedYear),
    queryKey: [...AUTH_QUERY_KEY, 'student-recaps', selectedMonth, selectedYear],
  });

  const dailyQuery = useQuery({
    enabled: selectedStudent !== null,
    queryFn: async () => {
      if (selectedStudent === null) {
        return [];
      }

      return await listStudentDailyAttendances(
        selectedStudent.student_id,
        selectedMonth,
        selectedYear,
      );
    },
    queryKey: [
      ...AUTH_QUERY_KEY,
      'student-daily',
      selectedStudent?.student_id ?? 0,
      selectedMonth,
      selectedYear,
    ],
  });

  const verify = useMutation({
    mutationFn: async (recapId: number) => await verifyStudentRecap(recapId),
    onError: () => {
      showToast(t('toast_verify_failed'));
    },
    onSuccess: () => {
      showToast(t('toast_verified'));
      void queryClient.invalidateQueries({ queryKey: [...AUTH_QUERY_KEY, 'student-recaps'] });
    },
  });

  const correction = useMutation({
    mutationFn: async (input: {
      classId: number;
      studentId: number;
      tanggal: string;
      status: StudentDailyStatus;
      keterangan: string;
    }) => await correctStudentDailyAttendance(input),
    onError: (error) => {
      showToast(
        error instanceof PresensiApiError && error.code === 'locked'
          ? t('toast_correction_locked')
          : t('toast_correction_failed'),
      );
    },
    onSuccess: () => {
      setSelectedDayRecord(null);
      showToast(t('toast_correction_saved'));
      void queryClient.invalidateQueries({ queryKey: [...AUTH_QUERY_KEY, 'student-daily'] });
      void queryClient.invalidateQueries({ queryKey: [...AUTH_QUERY_KEY, 'student-recaps'] });
    },
  });

  const students = recaps.data ?? [];

  const handleOpenCalendar = (student: StudentRecap) => {
    setSelectedStudent(student);
    setSelectedDayRecord(null);
    setEditStatus('hadir');
    setEditReason('');
    setEditNotes('');
  };

  const handleVerify = (recapId: number) => {
    verify.mutate(recapId);
    setSelectedStudent(null);
  };

  const handleSaveCorrection = () => {
    if (selectedDayRecord === null || selectedStudent === null) {
      return;
    }

    correction.mutate({
      classId: selectedStudent.class_id,
      keterangan: editNotes.trim() || editReason,
      status: editStatus,
      studentId: selectedStudent.student_id,
      tanggal: format(
        new Date(selectedYear, selectedMonth - 1, selectedDayRecord.day),
        'yyyy-MM-dd',
      ),
    });
  };

  const filteredStudents = students.filter((student) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      student.student_name.toLowerCase().includes(query) ||
      student.student_id.toString().includes(query);

    if (!matchesSearch) {
      return false;
    }

    if (activeTab === 'perhatian') {
      return needsAttention(student);
    }

    if (activeTab === 'sempurna') {
      return student.persentase_hadir >= PERFECT_RATE;
    }

    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / RECAP_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * RECAP_PAGE_SIZE;
  const pagedStudents = filteredStudents.slice(pageStart, pageStart + RECAP_PAGE_SIZE);
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (pageNumber) =>
      pageNumber === 1 || pageNumber === totalPages || Math.abs(pageNumber - safePage) <= 1,
  );

  const totalStudents = students.length;
  const avgRate =
    totalStudents > 0
      ? Math.round(
          students.reduce((acc, student) => acc + student.persentase_hadir, 0) / totalStudents,
        )
      : 0;
  const attentionCount = students.filter(needsAttention).length;
  const perfectCount = students.filter(
    (student) => student.persentase_hadir >= PERFECT_RATE,
  ).length;
  const totalSakit = students.reduce((acc, student) => acc + student.total_sakit, 0);
  const totalIzin = students.reduce((acc, student) => acc + student.total_izin, 0);
  const totalAlpa = students.reduce((acc, student) => acc + student.total_alpa, 0);
  const classSummary = summarizeClasses(students);
  const classLabel =
    classSummary.length > 0
      ? classSummary.map((entry) => entry.class_name).join(', ')
      : t('no_class_yet');
  const periodLabel = format(new Date(selectedYear, selectedMonth - 1, 1), 'MMMM yyyy', {
    locale: idLocale,
  });
  const rosterClassCount = classes.data?.length ?? 0;

  const loadingText = t('loading');
  const emptyText =
    rosterClassCount === 0 ? t('empty_no_classes') : t('empty_period', { period: periodLabel });
  const emptyHint = rosterClassCount === 0 ? t('empty_no_classes_hint') : t('empty_period_hint');

  let tableBody: React.ReactNode;
  if (recaps.isPending) {
    tableBody = <div className="p-8 text-center text-sm text-text-muted">{loadingText}</div>;
  } else if (recaps.isError) {
    tableBody = (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <p className="text-sm text-error">{t('error_load')}</p>
        <button
          className="rounded-xl bg-pine-deep px-3.5 py-2 font-label-md text-label-md font-semibold text-on-primary transition-colors hover:bg-pine-hover"
          onClick={() => {
            void recaps.refetch();
          }}
          type="button"
        >
          {t('btn_retry')}
        </button>
      </div>
    );
  } else if (students.length === 0) {
    tableBody = (
      <div className="flex flex-col items-center gap-1.5 px-6 py-12 text-center">
        <span className="material-symbols-outlined text-[32px] text-text-muted">event_busy</span>
        <p className="font-label-md text-label-md font-semibold text-text-primary">{emptyText}</p>
        <p className="max-w-md font-caption text-caption text-text-muted">{emptyHint}</p>
      </div>
    );
  } else if (filteredStudents.length === 0) {
    tableBody = <div className="p-8 text-center text-sm text-text-muted">{t('empty_search')}</div>;
  } else {
    tableBody = <PresensiRecapTable onOpenCalendar={handleOpenCalendar} students={pagedStudents} />;
  }

  return (
    <div className="flex min-h-screen w-full flex-col gap-8 bg-background px-6 py-8 text-on-surface antialiased lg:px-8">
      {toastMessage !== null && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-xl bg-pine-deep px-4 py-2.5 text-xs font-semibold text-amber-gold shadow-lg">
          <span className="material-symbols-outlined text-[16px]">info</span>
          {toastMessage}
        </div>
      )}

      <div className="flex flex-col gap-4">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-caption text-caption text-text-muted"
        >
          <span className="cursor-pointer transition-colors hover:text-primary">
            {t('breadcrumb_root')}
          </span>
          <span className="material-symbols-outlined text-[14px]">chevron_right</span>
          <span className="transition-colors hover:text-primary">{t('breadcrumb_parent')}</span>
          <span className="material-symbols-outlined text-[14px]">chevron_right</span>
          <span className="font-semibold text-pine-deep">{t('breadcrumb_current')}</span>
        </nav>
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-pine-light px-3 py-1 font-eyebrow text-eyebrow font-semibold tracking-wider text-pine-deep uppercase">
              <span className="h-2 w-2 rounded-full bg-pine-deep" />
              {classLabel}
            </div>
            <h1 className="font-headline-xl text-headline-xl font-bold tracking-tight text-text-primary">
              {t('recap_title', { period: periodLabel })}
            </h1>
            <p className="font-body-md text-body-md leading-relaxed text-text-muted">
              {t('recap_subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="flex items-center gap-2 rounded-xl bg-surface-card px-4 py-2.5 font-label-md text-label-md font-semibold text-pine-deep shadow-sm transition-all hover:bg-canvas-base"
              onClick={() => {
                showToast(t('toast_export'));
              }}
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">table_chart</span>
              {t('btn_export')}
            </button>
            <button
              className="flex items-center gap-2 rounded-xl bg-surface-card px-4 py-2.5 font-label-md text-label-md font-semibold text-pine-deep shadow-sm transition-all hover:bg-canvas-base"
              onClick={() => {
                showToast(t('toast_print'));
              }}
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
              {t('btn_print')}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-stretch justify-between gap-4 rounded-2xl bg-surface-card p-4 shadow-[0_8px_24px_rgba(23,63,54,0.04)] lg:flex-row lg:items-center lg:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[130px]">
            <label className="sr-only" htmlFor="recap-year-select">
              {t('filter_year')}
            </label>
            <select
              className="h-11 w-full cursor-pointer appearance-none rounded-xl bg-canvas-base pr-9 pl-3.5 font-label-md text-label-md font-medium text-text-primary transition-all focus:ring-2 focus:ring-pine-deep/25 focus:outline-none"
              id="recap-year-select"
              onChange={(event) => {
                setSelectedYear(Number(event.target.value));
                setPage(1);
              }}
              value={selectedYear}
            >
              {ACADEMIC_YEARS.map((year) => (
                <option key={year} value={year}>
                  {t('filter_academic_year', { start: year, end: year + 1 })}
                </option>
              ))}
            </select>
            <span className="material-symbols-outlined pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[18px] text-text-muted">
              expand_more
            </span>
          </div>

          <div className="inline-flex rounded-xl bg-canvas-base p-1">
            {SEMESTERS.map((option) => (
              <button
                className={`rounded-lg px-3.5 py-1.5 font-label-md text-label-md transition-all ${
                  semester === option
                    ? 'bg-pine-deep font-semibold text-on-primary shadow-sm'
                    : 'text-text-muted hover:text-text-primary'
                }`}
                key={option}
                onClick={() => {
                  setSemester(option);
                  setPage(1);
                }}
                type="button"
              >
                {t(option === 'ganjil' ? 'filter_semester_ganjil' : 'filter_semester_genap')}
              </button>
            ))}
          </div>

          <div className="relative min-w-[160px]">
            <label className="sr-only" htmlFor="recap-month-select">
              {t('filter_month')}
            </label>
            <select
              className="h-11 w-full cursor-pointer appearance-none rounded-xl bg-canvas-base pr-9 pl-3.5 font-label-md text-label-md font-medium text-text-primary transition-all focus:ring-2 focus:ring-pine-deep/25 focus:outline-none"
              id="recap-month-select"
              onChange={(event) => {
                setSelectedMonth(Number(event.target.value));
                setPage(1);
              }}
              value={selectedMonth}
            >
              {MONTHS.map((month) => (
                <option key={month} value={month}>
                  {format(new Date(selectedYear, month - 1, 1), 'MMMM', { locale: idLocale })}
                </option>
              ))}
            </select>
            <span className="material-symbols-outlined pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[18px] text-text-muted">
              expand_more
            </span>
          </div>

          <div className="hidden h-6 w-px bg-border-subtle xl:block" />

          <div className="flex items-center gap-2">
            <button
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-caption text-caption transition-colors ${
                activeTab === 'semua'
                  ? 'bg-pine-light font-semibold text-pine-deep'
                  : 'bg-canvas-base text-text-muted'
              }`}
              onClick={() => {
                setActiveTab('semua');
                setPage(1);
              }}
              type="button"
            >
              {t('attention_all')}
            </button>
            <button
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-caption text-caption transition-colors ${
                activeTab === 'perhatian'
                  ? 'bg-error-container font-semibold text-on-error-container'
                  : 'bg-canvas-base text-text-muted hover:text-text-primary'
              }`}
              onClick={() => {
                setActiveTab('perhatian');
                setPage(1);
              }}
              type="button"
            >
              <span className="h-2 w-2 rounded-full bg-error" />
              {t('attention_low', { count: attentionCount })}
            </button>
            <button
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-caption text-caption transition-colors ${
                activeTab === 'sempurna'
                  ? 'bg-status-present font-semibold text-pine-deep'
                  : 'bg-canvas-base text-text-muted hover:text-text-primary'
              }`}
              onClick={() => {
                setActiveTab('sempurna');
                setPage(1);
              }}
              type="button"
            >
              <span className="h-2 w-2 rounded-full bg-status-present" />
              {t('attention_perfect', { count: perfectCount })}
            </button>
          </div>
        </div>

        <div className="relative w-full lg:w-72">
          <span className="material-symbols-outlined absolute top-1/2 left-3.5 -translate-y-1/2 text-[18px] text-text-muted">
            search
          </span>
          <input
            className="h-11 w-full rounded-xl border border-transparent bg-canvas-base pr-4 pl-10 font-label-md text-label-md text-text-primary placeholder-text-muted transition-all hover:border-border-control focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/25 focus:outline-none"
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setPage(1);
            }}
            placeholder={t('filter_search')}
            type="text"
            value={searchQuery}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-[0_4px_16px_rgba(23,63,54,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow font-semibold tracking-wider text-text-muted uppercase">
              {t('metric_avg_attendance')}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pine-light text-pine-deep">
              <span className="material-symbols-outlined text-[20px]">verified</span>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-pine-deep">
              {avgRate}%
            </span>
          </div>
          <p className="mt-2 font-caption text-caption text-text-muted">
            {t('metric_avg_attendance_hint')}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-[0_4px_16px_rgba(23,63,54,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow font-semibold tracking-wider text-text-muted uppercase">
              {t('metric_sick_permit')}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-surface text-amber-dark">
              <span className="material-symbols-outlined text-[20px]">medical_services</span>
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-text-primary">
              {totalSakit}{' '}
              <span className="text-base font-normal text-text-muted">{t('legend_sakit')}</span>
            </span>
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-text-primary">
              {totalIzin}{' '}
              <span className="text-base font-normal text-text-muted">{t('legend_izin')}</span>
            </span>
          </div>
          <p className="mt-2 font-caption text-caption text-text-muted">
            {t('metric_sick_permit_hint')}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-[0_4px_16px_rgba(23,63,54,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow font-semibold tracking-wider text-text-muted uppercase">
              {t('metric_total_absent')}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-error-container text-error">
              <span className="material-symbols-outlined text-[20px]">error</span>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-error">
              {totalAlpa}{' '}
              <span className="text-base font-normal text-text-muted">{t('unit_alpa')}</span>
            </span>
          </div>
          <p className="mt-2 font-caption text-caption text-text-muted">
            {t('metric_absent_hint')}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-[0_4px_16px_rgba(23,63,54,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow font-semibold tracking-wider text-text-muted uppercase">
              {t('metric_attention')}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-error-container text-error">
              <span className="material-symbols-outlined text-[20px]">warning</span>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-error">
              {attentionCount}{' '}
              <span className="text-base font-normal text-text-muted">{t('unit_students')}</span>
            </span>
            <span className="rounded-full bg-error-container/60 px-2 py-0.5 text-[11px] font-semibold text-error">
              {t('metric_attention_badge')}
            </span>
          </div>
          <p className="mt-2 font-caption text-caption text-text-muted">
            {t('metric_attention_hint')}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-[0_8px_24px_rgba(23,63,54,0.04)]">
        <div className="flex flex-col justify-between gap-4 border-b border-border-subtle px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <h2 className="font-headline-sm text-lg font-bold tracking-tight text-text-primary">
              {t('table_title')}
            </h2>
            <span className="rounded-full bg-canvas-base px-2.5 py-0.5 font-caption text-caption font-semibold text-text-muted">
              {t('table_count', { count: filteredStudents.length })}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">{tableBody}</div>

        {!recaps.isPending && filteredStudents.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border-subtle px-6 py-4 sm:flex-row">
            <p className="font-caption text-caption text-text-muted">
              {t('results_count', {
                from: pageStart + 1,
                to: Math.min(pageStart + RECAP_PAGE_SIZE, filteredStudents.length),
                total: filteredStudents.length,
              })}
            </p>
            <Pagination className="mx-0 w-auto justify-end">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    aria-disabled={safePage === 1}
                    className={safePage === 1 ? 'pointer-events-none opacity-50' : undefined}
                    onClick={() => {
                      setPage(Math.max(1, safePage - 1));
                    }}
                    text={t('btn_prev')}
                  />
                </PaginationItem>
                {pageNumbers.map((pageNumber, index) => {
                  const previousPage = pageNumbers[index - 1];
                  const hasGap = previousPage !== undefined && pageNumber - previousPage > 1;

                  return (
                    <React.Fragment key={pageNumber}>
                      {hasGap && (
                        <PaginationItem>
                          <PaginationEllipsis />
                        </PaginationItem>
                      )}
                      <PaginationItem>
                        <PaginationLink
                          isActive={pageNumber === safePage}
                          onClick={() => {
                            setPage(pageNumber);
                          }}
                        >
                          {pageNumber}
                        </PaginationLink>
                      </PaginationItem>
                    </React.Fragment>
                  );
                })}
                <PaginationItem>
                  <PaginationNext
                    aria-disabled={safePage === totalPages}
                    className={
                      safePage === totalPages ? 'pointer-events-none opacity-50' : undefined
                    }
                    onClick={() => {
                      setPage(Math.min(totalPages, safePage + 1));
                    }}
                    text={t('btn_next')}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </div>

      {selectedStudent !== null && (
        <PresensiRecapCalendarModal
          dailyData={dailyQuery.data ?? []}
          editing={
            selectedDayRecord === null
              ? null
              : {
                  dateStr: format(
                    new Date(selectedYear, selectedMonth - 1, selectedDayRecord.day),
                    'd MMMM yyyy',
                    { locale: idLocale },
                  ),
                  day: selectedDayRecord.day,
                  status: selectedDayRecord.status,
                }
          }
          isLoadingDaily={dailyQuery.isPending}
          month={selectedMonth}
          notes={editNotes}
          onCancelCorrection={() => {
            setSelectedDayRecord(null);
          }}
          onClose={() => {
            setSelectedStudent(null);
            setSelectedDayRecord(null);
          }}
          onNotesChange={setEditNotes}
          onPickDay={(day, status) => {
            setSelectedDayRecord({ day, status });
            setEditStatus(status);
          }}
          onReasonChange={setEditReason}
          onSaveCorrection={handleSaveCorrection}
          onStatusChange={setEditStatus}
          onVerify={() => {
            handleVerify(selectedStudent.id);
          }}
          reason={editReason}
          savingCorrection={correction.isPending}
          status={editStatus}
          student={selectedStudent}
          year={selectedYear}
        />
      )}
    </div>
  );
}
