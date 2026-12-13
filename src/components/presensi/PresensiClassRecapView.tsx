'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';
import { buildHistoriCsv } from '@/components/presensi/presensiHistori';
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
import { AUTH_QUERY_KEY, PresensiApiError } from '@/services/presensiApi';
import {
  correctStudentDailyAttendance,
  listStudentDailyAttendances,
  listStudentRecaps,
  verifyStudentRecap,
} from '@/services/recapApi';
import type { StudentAttendanceStatus, StudentDailyAttendance, StudentRecap } from '@/types/recap';
import { downloadCsv } from '@/utils/csv';

const RECAP_PAGE_SIZE = 10;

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

  return [...byClass.values()].toSorted((left, right) =>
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
  return student.total_alpa > 1 || (student.total_dijadwalkan > 0 && student.persentase_hadir < 90);
}

function correctionErrorMessage(code: string | undefined) {
  if (code === 'locked' || code === 'recap_locked') {
    return 'history_correction_locked';
  }
  return code === 'attendance_conflict' ? 'history_review_again' : 'history_correction_failed';
}

function RecapTableBody(props: {
  isLoading: boolean;
  isError: boolean;
  hasStudents: boolean;
  pagedStudents: StudentRecap[];
  onOpenCalendar: (student: StudentRecap) => void;
}) {
  const t = useTranslations('PresensiHistoriPage');
  if (props.isLoading) {
    return (
      <div className="p-8 text-center text-sm text-text-muted">
        Memuat data rekap presensi siswa...
      </div>
    );
  }
  if (props.isError) {
    return (
      <p className="p-8 text-center text-sm text-error" role="alert">
        {t('history_load_failed')}
      </p>
    );
  }
  if (props.pagedStudents.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-text-muted">
        {props.hasStudents ? t('history_no_match') : t('empty_hint')}
      </div>
    );
  }
  return (
    <PresensiRecapTable students={props.pagedStudents} onOpenCalendar={props.onOpenCalendar} />
  );
}

export function PresensiClassRecapView(props: { canVerify: boolean }) {
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [semester, setSemester] = useState<'ganjil' | 'genap'>(() =>
    new Date().getMonth() >= 6 ? 'ganjil' : 'genap',
  );
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth() + 1);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'semua' | 'perhatian' | 'sempurna'>('semua');

  const [selectedStudent, setSelectedStudent] = useState<StudentRecap | null>(null);
  const [selectedDayRecord, setSelectedDayRecord] = useState<StudentDailyAttendance | null>(null);
  const [editStatus, setEditStatus] = useState<StudentAttendanceStatus>('hadir');
  const [editReason, setEditReason] = useState('Klarifikasi Wali Murid / Surat Susulan');
  const [editNotes, setEditNotes] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const t = useTranslations('PresensiHistoriPage');
  const {
    data: students = [],
    isLoading,
    isError,
    isSuccess,
    isFetching,
    refetch,
  } = useQuery({
    gcTime: 0,
    queryKey: [...AUTH_QUERY_KEY, 'student-recaps', selectedMonth, selectedYear],
    queryFn: async () => await listStudentRecaps(selectedMonth, selectedYear),
  });
  const dailyQuery = useQuery({
    enabled: selectedStudent !== null,
    queryKey: [
      ...AUTH_QUERY_KEY,
      'recap-days',
      selectedStudent?.student_id,
      selectedStudent?.class_id,
      selectedMonth,
      selectedYear,
    ],
    queryFn: async () =>
      selectedStudent === null
        ? []
        : await listStudentDailyAttendances(
            selectedStudent.student_id,
            selectedMonth,
            selectedYear,
            { classId: selectedStudent.class_id },
          ),
  });

  const handleVerify = async (student: StudentRecap) => {
    if (!props.canVerify || student.id <= 0 || !student.source_revision) {
      return;
    }
    setVerifying(true);
    try {
      await verifyStudentRecap(student.id, student.source_revision);
      showToast(t('history_verified'));
      setSelectedStudent(null);
      void refetch();
    } catch (error) {
      const stale = error instanceof PresensiApiError && error.code === 'recap_stale';
      showToast(stale ? t('history_review_again') : t('history_verify_failed'));
      if (stale) {
        setSelectedStudent(null);
        void refetch();
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleSaveCorrection = async () => {
    if (
      !selectedDayRecord ||
      !selectedStudent ||
      selectedDayRecord.is_locked ||
      selectedDayRecord.period_locked
    ) {
      return;
    }
    const keterangan = editNotes.trim() || editReason;
    setSavingCorrection(true);
    try {
      await correctStudentDailyAttendance({
        sessionId: selectedDayRecord.session_id,
        keterangan,
        revision: selectedDayRecord.revision,
        status: editStatus,
        studentId: selectedStudent.student_id,
      });
      void dailyQuery.refetch();
      setSelectedDayRecord(null);
      showToast(t('history_correction_saved'));
      void refetch();
    } catch (error) {
      const code = error instanceof PresensiApiError ? error.code : '';
      if (code === 'locked' || code === 'recap_locked' || code === 'attendance_conflict') {
        void dailyQuery.refetch();
        setSelectedDayRecord(null);
      }
      showToast(t(correctionErrorMessage(code)));
    } finally {
      setSavingCorrection(false);
    }
  };

  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.student_id.toString().includes(searchQuery);
    if (!matchesSearch) {
      return false;
    }
    if (activeTab === 'perhatian') {
      return needsAttention(s);
    }
    if (activeTab === 'sempurna') {
      return s.total_dijadwalkan > 0 && s.persentase_hadir >= 100;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / RECAP_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * RECAP_PAGE_SIZE;
  const pagedStudents = filteredStudents.slice(pageStart, pageStart + RECAP_PAGE_SIZE);
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (pageNumber) =>
      pageNumber === 1 || pageNumber === totalPages || Math.abs(pageNumber - safePage) <= 1,
  );

  const classLabel = summarizeClasses(students)
    .map((entry) => entry.class_name)
    .join(', ');
  const scheduled = students.reduce((total, student) => total + student.total_dijadwalkan, 0);
  const present = students.reduce((total, student) => total + student.total_hadir, 0);
  const avgRate = scheduled > 0 ? `${Math.round((present / scheduled) * 100)}%` : '—';
  const attentionCount = students.filter(needsAttention).length;
  const perfectCount = students.filter(
    (s) => s.total_dijadwalkan > 0 && s.persentase_hadir >= 100,
  ).length;

  return (
    <div className="flex min-h-screen w-full flex-col gap-8 bg-background px-6 py-8 text-on-surface antialiased lg:px-8">
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-xl bg-pine-deep px-4 py-2.5 text-xs font-semibold text-amber-gold shadow-lg">
          <span className="material-symbols-outlined text-[16px]">info</span>
          {toastMessage}
        </div>
      )}

      {/* Top Context & Header */}
      <div className="flex flex-col gap-4">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-caption text-caption text-text-muted"
        >
          <span className="cursor-pointer transition-colors hover:text-primary">Beranda</span>
          <span className="material-symbols-outlined text-[14px]">chevron_right</span>

          <span className="font-semibold text-pine-deep">Rekap &amp; Riwayat Presensi Siswa</span>
        </nav>
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-2">
            {classLabel && <p className="text-sm font-semibold text-pine-deep">{classLabel}</p>}
            <h1 className="font-headline-xl text-headline-xl font-bold tracking-tight text-text-primary">
              {t('page_title')}
            </h1>
            <p className="font-body-md text-body-md leading-relaxed text-text-muted">
              Ringkasan performa kehadiran, distribusi status (Hadir, Izin, Sakit, Alpa), serta
              rekap komprehensif periode akademik aktif.
            </p>
          </div>
          <button
            className="flex items-center justify-center gap-2 self-start rounded-xl border border-border-control bg-surface-card px-4 py-2.5 text-sm font-semibold text-pine-deep hover:bg-canvas-base disabled:opacity-50"
            disabled={!isSuccess || isFetching || filteredStudents.length === 0}
            onClick={() => {
              downloadCsv(
                buildHistoriCsv(filteredStudents),
                `riwayat-presensi-${selectedYear}-${String(selectedMonth).padStart(2, '0')}.csv`,
              );
            }}
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
              download
            </span>
            {t('btn_export_csv')}
          </button>
        </div>
      </div>

      {/* Professional Industry-Scale Filter Toolbar */}
      <div className="flex flex-col items-stretch justify-between gap-4 rounded-2xl bg-surface-card p-4 shadow-[0_8px_24px_rgba(23,63,54,0.04)] lg:flex-row lg:items-center lg:p-5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Tahun Akademik Selector */}
          <div className="relative min-w-[130px]">
            <label className="sr-only" htmlFor="tahun-select">
              Tahun
            </label>
            <input
              id="tahun-select"
              aria-label="Tahun kalender"
              type="number"
              min={1900}
              max={9999}
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setPage(1);
              }}
              className="h-11 w-32 rounded-xl bg-canvas-base px-3"
            />
            <span className="material-symbols-outlined pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[18px] text-text-muted">
              expand_more
            </span>
          </div>

          {/* Semester Selector / Tab */}
          <div className="inline-flex rounded-xl bg-canvas-base p-1">
            <button
              onClick={() => {
                setSemester('ganjil');
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-1.5 font-label-md text-label-md transition-all ${semester === 'ganjil' ? 'bg-pine-deep font-semibold text-on-primary shadow-sm' : 'text-text-muted hover:text-text-primary'}`}
              type="button"
            >
              Semester Ganjil
            </button>
            <button
              onClick={() => {
                setSemester('genap');
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-1.5 font-label-md text-label-md transition-all ${semester === 'genap' ? 'bg-pine-deep font-semibold text-on-primary shadow-sm' : 'text-text-muted hover:text-text-primary'}`}
              type="button"
            >
              Semester Genap
            </button>
          </div>

          {/* Bulan Selector Dropdown (All 12 Months) */}
          <div className="relative min-w-[160px]">
            <label className="sr-only" htmlFor="bulan-select">
              Bulan
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(Number(e.target.value));
                setPage(1);
              }}
              className="h-11 w-full cursor-pointer appearance-none rounded-xl bg-canvas-base pr-9 pl-3.5 font-label-md text-label-md font-medium text-text-primary transition-all focus:ring-2 focus:ring-pine-deep/25 focus:outline-none"
              id="bulan-select"
            >
              <option value={1}>Januari</option>
              <option value={2}>Februari</option>
              <option value={3}>Maret</option>
              <option value={4}>April</option>
              <option value={5}>Mei</option>
              <option value={6}>Juni</option>
              <option value={7}>Juli</option>
              <option value={8}>Agustus</option>
              <option value={9}>September</option>
              <option value={10}>Oktober</option>
              <option value={11}>November</option>
              <option value={12}>Desember</option>
            </select>
            <span className="material-symbols-outlined pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[18px] text-text-muted">
              expand_more
            </span>
          </div>

          <div className="hidden h-6 w-px bg-border-subtle xl:block" />

          <div className="flex items-center gap-2">
            <span className="hidden font-caption text-caption font-medium tracking-wider text-text-muted uppercase md:inline">
              Status:
            </span>
            <button
              onClick={() => {
                setActiveTab('semua');
                setPage(1);
              }}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-caption text-caption font-semibold transition-colors ${activeTab === 'semua' ? 'bg-pine-light text-pine-deep' : 'bg-canvas-base text-text-muted'}`}
              type="button"
            >
              Semua
            </button>
            <button
              onClick={() => {
                setActiveTab('perhatian');
                setPage(1);
              }}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-caption text-caption font-medium transition-colors ${activeTab === 'perhatian' ? 'bg-error-container font-semibold text-on-error-container' : 'bg-canvas-base text-text-muted hover:text-text-primary'}`}
              type="button"
            >
              <span className="h-2 w-2 rounded-full bg-error" />
              Perlu Perhatian ({attentionCount})
            </button>
            <button
              onClick={() => {
                setActiveTab('sempurna');
                setPage(1);
              }}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-caption text-caption font-medium transition-colors ${activeTab === 'sempurna' ? 'bg-status-present font-semibold text-pine-deep' : 'bg-canvas-base text-text-muted hover:text-text-primary'}`}
              type="button"
            >
              <span className="h-2 w-2 rounded-full bg-status-present" />
              Sempurna 100% ({perfectCount})
            </button>
          </div>
        </div>

        <div className="relative w-full lg:w-72">
          <span className="material-symbols-outlined absolute top-1/2 left-3.5 -translate-y-1/2 text-[18px] text-text-muted">
            search
          </span>
          <input
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            className="h-11 w-full rounded-xl border border-transparent bg-canvas-base pr-4 pl-10 font-label-md text-label-md text-text-primary placeholder-text-muted transition-all hover:border-border-control focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/25 focus:outline-none"
            placeholder="Cari nama siswa..."
            type="text"
          />
        </div>
      </div>

      {/* Overview Metric Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-[0_4px_16px_rgba(23,63,54,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow font-semibold tracking-wider text-text-muted uppercase">
              Tingkat Kehadiran Kelas
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pine-light text-pine-deep">
              <span className="material-symbols-outlined text-[20px]">verified</span>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-pine-deep">
              {avgRate}
            </span>
          </div>
          <p className="mt-2 font-caption text-caption text-text-muted">
            {t('history_source_scope')}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-[0_4px_16px_rgba(23,63,54,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow font-semibold tracking-wider text-text-muted uppercase">
              Total Sakit &amp; Izin
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-surface text-amber-dark">
              <span className="material-symbols-outlined text-[20px]">medical_services</span>
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-text-primary">
              {students.reduce((acc, s) => acc + s.total_sakit, 0)}{' '}
              <span className="text-base font-normal text-text-muted">Sakit</span>
            </span>
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-text-primary">
              {students.reduce((acc, s) => acc + s.total_izin, 0)}{' '}
              <span className="text-base font-normal text-text-muted">Izin</span>
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-[0_4px_16px_rgba(23,63,54,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow font-semibold tracking-wider text-text-muted uppercase">
              Total Alpa Kelas
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-error-container text-error">
              <span className="material-symbols-outlined text-[20px]">error</span>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-error">
              {students.reduce((acc, s) => acc + s.total_alpa, 0)}{' '}
              <span className="text-base font-normal text-text-muted">kejadian</span>
            </span>
          </div>
          <p className="mt-2 font-caption text-caption text-text-muted">
            Perlu perhatian wali kelas
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-[0_4px_16px_rgba(23,63,54,0.03)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow font-semibold tracking-wider text-text-muted uppercase">
              Siswa Perlu Perhatian
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-error-container text-error">
              <span className="material-symbols-outlined text-[20px]">warning</span>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline-sm text-3xl font-bold tracking-tight text-error">
              {attentionCount} <span className="text-base font-normal text-text-muted">siswa</span>
            </span>
            <span className="rounded-full bg-error-container/60 px-2 py-0.5 text-[11px] font-semibold text-error">
              Alpa &gt; 1x
            </span>
          </div>
        </div>
      </div>

      {/* Main Students Table Section */}
      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-[0_8px_24px_rgba(23,63,54,0.04)]">
        <div className="flex flex-col justify-between gap-4 border-b border-border-subtle px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <h2 className="font-headline-sm text-lg font-bold tracking-tight text-text-primary">
              {t('table_title')}
            </h2>
            <span className="rounded-full bg-canvas-base px-2.5 py-0.5 font-caption text-caption font-semibold text-text-muted">
              {filteredStudents.length} Siswa
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="flex items-center gap-1.5 rounded-xl bg-canvas-base px-3 py-1.5 font-label-md text-label-md font-medium text-text-primary transition-colors hover:bg-border-subtle"
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">filter_list</span>
              Urutkan: Absensi Terendah
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <RecapTableBody
            isLoading={isLoading}
            isError={isError}
            hasStudents={students.length > 0}
            pagedStudents={pagedStudents}
            onOpenCalendar={setSelectedStudent}
          />
        </div>

        {!isLoading && filteredStudents.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-border-subtle px-6 py-4 sm:flex-row">
            <p className="font-caption text-caption text-text-muted">
              Menampilkan {pageStart + 1}–
              {Math.min(pageStart + RECAP_PAGE_SIZE, filteredStudents.length)} dari{' '}
              {filteredStudents.length} siswa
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
                    text="Sebelumnya"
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
                    text="Berikutnya"
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </div>

      {selectedStudent !== null && (
        <PresensiRecapCalendarModal
          student={selectedStudent}
          year={selectedYear}
          month={selectedMonth}
          dailyData={dailyQuery.data ?? []}
          isLoadingDaily={dailyQuery.isPending}
          dailyError={dailyQuery.isError}
          canVerify={props.canVerify}
          verifying={verifying}
          editing={selectedDayRecord}
          status={editStatus}
          reason={editReason}
          notes={editNotes}
          onClose={() => {
            setSelectedStudent(null);
            setSelectedDayRecord(null);
          }}
          onPickDay={(record) => {
            setSelectedDayRecord(record);
            setEditNotes(record.keterangan ?? '');
            setEditStatus(record.status === 'belum_tercatat' ? 'hadir' : record.status);
          }}
          onStatusChange={setEditStatus}
          onReasonChange={setEditReason}
          onNotesChange={setEditNotes}
          onCancelCorrection={() => {
            setSelectedDayRecord(null);
          }}
          onSaveCorrection={() => {
            void handleSaveCorrection();
          }}
          savingCorrection={savingCorrection}
          onVerify={() => {
            void handleVerify(selectedStudent);
          }}
        />
      )}
    </div>
  );
}
