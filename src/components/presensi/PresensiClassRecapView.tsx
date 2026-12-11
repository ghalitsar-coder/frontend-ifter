'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';
import { buildHistoriCsv } from '@/components/presensi/presensiHistori';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { PresensiRecapCalendarModal } from '@/components/presensi/PresensiRecapCalendarModal';
import { PresensiRecapTable } from '@/components/presensi/PresensiRecapTable';
import { AUTH_QUERY_KEY, PresensiApiError } from '@/services/presensiApi';
import { correctStudentDailyAttendance, listStudentDailyAttendances, listStudentRecaps, verifyStudentRecap } from '@/services/recapApi';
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
    student.total_alpa > 1 ||
    (student.total_dijadwalkan > 0 && student.persentase_hadir < 90)
  );
}

export function PresensiClassRecapView(props: { canVerify: boolean }) {
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [semester, setSemester] = useState<'ganjil' | 'genap'>(() => new Date().getMonth() >= 6 ? 'ganjil' : 'genap');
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
  const { data: students = [], isLoading, isError, isSuccess, isFetching, refetch } = useQuery({
    gcTime: 0,
    queryKey: [...AUTH_QUERY_KEY, 'student-recaps', selectedMonth, selectedYear],
    queryFn: () => listStudentRecaps(selectedMonth, selectedYear),
  });
  const dailyQuery = useQuery({
    enabled: selectedStudent !== null,
    queryKey: [...AUTH_QUERY_KEY, 'recap-days', selectedStudent?.student_id, selectedStudent?.class_id, selectedMonth, selectedYear],
    queryFn: () => selectedStudent === null
      ? []
      : listStudentDailyAttendances(selectedStudent.student_id, selectedMonth, selectedYear, { classId: selectedStudent.class_id }),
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
    if (!selectedDayRecord || !selectedStudent || selectedDayRecord.is_locked || selectedDayRecord.period_locked) {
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
      showToast(code === 'locked' || code === 'recap_locked'
        ? t('history_correction_locked')
        : code === 'attendance_conflict'
          ? t('history_review_again')
          : t('history_correction_failed'));
    } finally {
      setSavingCorrection(false);
    }
  };

  const filteredStudents = students.filter((s) => {
    const matchesSearch = s.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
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
      pageNumber === 1 ||
      pageNumber === totalPages ||
      Math.abs(pageNumber - safePage) <= 1,
  );

  const classLabel = summarizeClasses(students).map((entry) => entry.class_name).join(', ');
  const scheduled = students.reduce((total, student) => total + student.total_dijadwalkan, 0);
  const present = students.reduce((total, student) => total + student.total_hadir, 0);
  const avgRate = scheduled > 0 ? `${Math.round((present / scheduled) * 100)}%` : '—';
  const attentionCount = students.filter(needsAttention).length;
  const perfectCount = students.filter((s) => s.total_dijadwalkan > 0 && s.persentase_hadir >= 100).length;

  let tableBody: React.ReactNode;
  if (isLoading) {
    tableBody = (
      <div className='p-8 text-center text-text-muted text-sm'>Memuat data rekap presensi siswa...</div>
    );
  } else if (isError) {
    tableBody = <p className='p-8 text-center text-sm text-error' role='alert'>{t('history_load_failed')}</p>;
  } else if (filteredStudents.length === 0) {
    tableBody = (
      <div className='p-8 text-center text-text-muted text-sm'>{students.length === 0 ? t('empty_hint') : t('history_no_match')}</div>
    );
  } else {
    tableBody = (
      <PresensiRecapTable students={pagedStudents} onOpenCalendar={(student) => {
          setSelectedStudent(student);
        }} />
    );
  }

  return (
    <div className='bg-background text-on-surface antialiased min-h-screen w-full px-6 lg:px-8 py-8 flex flex-col gap-8'>
      {toastMessage && (
        <div className='fixed top-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-pine-deep text-amber-gold font-semibold shadow-lg text-xs flex items-center gap-2'>
          <span className='material-symbols-outlined text-[16px]'>info</span>
          {toastMessage}
        </div>
      )}

      {/* Top Context & Header */}
      <div className='flex flex-col gap-4'>
        <nav aria-label='Breadcrumb' className='flex items-center gap-2 text-text-muted font-caption text-caption'>
          <span className='hover:text-primary transition-colors cursor-pointer'>Beranda</span>
          <span className='material-symbols-outlined text-[14px]'>chevron_right</span>

          <span className='text-pine-deep font-semibold'>Rekap &amp; Riwayat Presensi Siswa</span>
        </nav>
        <div className='flex flex-col lg:flex-row lg:items-end justify-between gap-6'>
          <div className='space-y-2 max-w-2xl'>
            {classLabel && <p className='text-sm font-semibold text-pine-deep'>{classLabel}</p>}
            <h1 className='font-headline-xl text-headline-xl text-text-primary font-bold tracking-tight'>
              {t('page_title')}
            </h1>
            <p className='font-body-md text-body-md text-text-muted leading-relaxed'>
              Ringkasan performa kehadiran, distribusi status (Hadir, Izin, Sakit, Alpa), serta rekap komprehensif periode akademik aktif.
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
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">download</span>
            {t('btn_export_csv')}
          </button>
        </div>
      </div>

      {/* Professional Industry-Scale Filter Toolbar */}
      <div className='bg-surface-card rounded-2xl p-4 lg:p-5 shadow-[0_8px_24px_rgba(23,63,54,0.04)] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4'>
        <div className='flex flex-wrap items-center gap-3'>
          {/* Tahun Akademik Selector */}
          <div className='relative min-w-[130px]'>
            <label className='sr-only' htmlFor='tahun-select'>Tahun</label>
            <input id="tahun-select" aria-label="Tahun kalender" type="number" min={1900} max={9999}
              value={selectedYear} onChange={(e) => { setSelectedYear(Number(e.target.value)); setPage(1); }}
              className="h-11 w-32 rounded-xl bg-canvas-base px-3" />
            <span className='material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-text-muted text-[18px] pointer-events-none'>expand_more</span>
          </div>

          {/* Semester Selector / Tab */}
          <div className='inline-flex p-1 bg-canvas-base rounded-xl'>
            <button
              onClick={() => {
                setSemester('ganjil');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-label-md font-label-md transition-all ${semester === 'ganjil' ? 'bg-pine-deep text-on-primary font-semibold shadow-sm' : 'text-text-muted hover:text-text-primary'}`}
              type='button'
            >
              Semester Ganjil
            </button>
            <button
              onClick={() => {
                setSemester('genap');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-label-md font-label-md transition-all ${semester === 'genap' ? 'bg-pine-deep text-on-primary font-semibold shadow-sm' : 'text-text-muted hover:text-text-primary'}`}
              type='button'
            >
              Semester Genap
            </button>
          </div>

          {/* Bulan Selector Dropdown (All 12 Months) */}
          <div className='relative min-w-[160px]'>
            <label className='sr-only' htmlFor='bulan-select'>Bulan</label>
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(Number(e.target.value));
                setPage(1);
              }}
              className='w-full h-11 pl-3.5 pr-9 bg-canvas-base rounded-xl font-label-md text-label-md text-text-primary font-medium focus:outline-none focus:ring-2 focus:ring-pine-deep/25 transition-all appearance-none cursor-pointer'
              id='bulan-select'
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
            <span className='material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-text-muted text-[18px] pointer-events-none'>expand_more</span>
          </div>

          <div className='h-6 w-px bg-border-subtle hidden xl:block' />

          <div className='flex items-center gap-2'>
            <span className='font-caption text-caption text-text-muted hidden md:inline font-medium uppercase tracking-wider'>Status:</span>
            <button
              onClick={() => {
                setActiveTab('semua');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full font-caption text-caption font-semibold flex items-center gap-1.5 transition-colors ${activeTab === 'semua' ? 'bg-pine-light text-pine-deep' : 'bg-canvas-base text-text-muted'}`}
              type='button'
            >
              Semua
            </button>
            <button
              onClick={() => {
                setActiveTab('perhatian');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full font-caption text-caption font-medium flex items-center gap-1.5 transition-colors ${activeTab === 'perhatian' ? 'bg-error-container text-on-error-container font-semibold' : 'bg-canvas-base text-text-muted hover:text-text-primary'}`}
              type='button'
            >
              <span className='w-2 h-2 rounded-full bg-error' />
              Perlu Perhatian ({attentionCount})
            </button>
            <button
              onClick={() => {
                setActiveTab('sempurna');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full font-caption text-caption font-medium flex items-center gap-1.5 transition-colors ${activeTab === 'sempurna' ? 'bg-status-present text-pine-deep font-semibold' : 'bg-canvas-base text-text-muted hover:text-text-primary'}`}
              type='button'
            >
              <span className='w-2 h-2 rounded-full bg-status-present' />
              Sempurna 100% ({perfectCount})
            </button>
          </div>
        </div>

        <div className='relative w-full lg:w-72'>
          <span className='material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted text-[18px]'>search</span>
          <input
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            className='w-full h-11 pl-10 pr-4 bg-canvas-base rounded-xl font-label-md text-label-md text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-pine-deep/25 transition-all border border-transparent hover:border-border-control focus:border-pine-deep'
            placeholder='Cari nama siswa...'
            type='text'
          />
        </div>
      </div>

      {/* Overview Metric Cards Grid */}
      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'>
        <div className='bg-surface-card rounded-2xl p-5 border border-border-subtle shadow-[0_4px_16px_rgba(23,63,54,0.03)] flex flex-col justify-between'>
          <div className='flex items-center justify-between mb-3'>
            <span className='font-eyebrow text-eyebrow uppercase text-text-muted tracking-wider font-semibold'>Tingkat Kehadiran Kelas</span>
            <div className='w-9 h-9 rounded-xl bg-pine-light text-pine-deep flex items-center justify-center'>
              <span className='material-symbols-outlined text-[20px]'>verified</span>
            </div>
          </div>
          <div className='flex items-baseline gap-2'>
            <span className='font-headline-sm text-3xl font-bold text-pine-deep tracking-tight'>{avgRate}</span>

          </div>
          <p className='font-caption text-caption text-text-muted mt-2'>{t('history_source_scope')}</p>
        </div>

        <div className='bg-surface-card rounded-2xl p-5 border border-border-subtle shadow-[0_4px_16px_rgba(23,63,54,0.03)] flex flex-col justify-between'>
          <div className='flex items-center justify-between mb-3'>
            <span className='font-eyebrow text-eyebrow uppercase text-text-muted tracking-wider font-semibold'>Total Sakit &amp; Izin</span>
            <div className='w-9 h-9 rounded-xl bg-amber-surface text-amber-dark flex items-center justify-center'>
              <span className='material-symbols-outlined text-[20px]'>medical_services</span>
            </div>
          </div>
          <div className='flex items-baseline gap-3'>
            <span className='font-headline-sm text-3xl font-bold text-text-primary tracking-tight'>
              {students.reduce((acc, s) => acc + s.total_sakit, 0)} <span className='text-base font-normal text-text-muted'>Sakit</span>
            </span>
            <span className='font-headline-sm text-3xl font-bold text-text-primary tracking-tight'>
              {students.reduce((acc, s) => acc + s.total_izin, 0)} <span className='text-base font-normal text-text-muted'>Izin</span>
            </span>
          </div>

        </div>

        <div className='bg-surface-card rounded-2xl p-5 border border-border-subtle shadow-[0_4px_16px_rgba(23,63,54,0.03)] flex flex-col justify-between'>
          <div className='flex items-center justify-between mb-3'>
            <span className='font-eyebrow text-eyebrow uppercase text-text-muted tracking-wider font-semibold'>Total Alpa Kelas</span>
            <div className='w-9 h-9 rounded-xl bg-error-container text-error flex items-center justify-center'>
              <span className='material-symbols-outlined text-[20px]'>error</span>
            </div>
          </div>
          <div className='flex items-baseline gap-2'>
            <span className='font-headline-sm text-3xl font-bold text-error tracking-tight'>
              {students.reduce((acc, s) => acc + s.total_alpa, 0)} <span className='text-base font-normal text-text-muted'>kejadian</span>
            </span>
          </div>
          <p className='font-caption text-caption text-text-muted mt-2'>Perlu perhatian wali kelas</p>
        </div>

        <div className='bg-surface-card rounded-2xl p-5 border border-border-subtle shadow-[0_4px_16px_rgba(23,63,54,0.03)] flex flex-col justify-between'>
          <div className='flex items-center justify-between mb-3'>
            <span className='font-eyebrow text-eyebrow uppercase text-text-muted tracking-wider font-semibold'>Siswa Perlu Perhatian</span>
            <div className='w-9 h-9 rounded-xl bg-error-container text-error flex items-center justify-center'>
              <span className='material-symbols-outlined text-[20px]'>warning</span>
            </div>
          </div>
          <div className='flex items-baseline gap-2'>
            <span className='font-headline-sm text-3xl font-bold text-error tracking-tight'>{attentionCount} <span className='text-base font-normal text-text-muted'>siswa</span></span>
            <span className='text-error bg-error-container/60 text-[11px] font-semibold px-2 py-0.5 rounded-full'>Alpa &gt; 1x</span>
          </div>

        </div>
      </div>

      {/* Main Students Table Section */}
      <div className='bg-surface-card rounded-2xl border border-border-subtle shadow-[0_8px_24px_rgba(23,63,54,0.04)] overflow-hidden'>
        <div className='px-6 py-4 border-b border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
          <div className='flex items-center gap-3'>
            <h2 className='font-headline-sm text-lg font-bold text-text-primary tracking-tight'>{t('table_title')}</h2>
            <span className='px-2.5 py-0.5 rounded-full bg-canvas-base text-text-muted font-caption text-caption font-semibold'>{filteredStudents.length} Siswa</span>
          </div>
          <div className='flex items-center gap-2'>
            <button className='px-3 py-1.5 rounded-xl bg-canvas-base hover:bg-border-subtle text-text-primary font-label-md text-label-md font-medium transition-colors flex items-center gap-1.5' type='button'>
              <span className='material-symbols-outlined text-[16px]'>filter_list</span>
              Urutkan: Absensi Terendah
            </button>
          </div>
        </div>

        <div className='overflow-x-auto'>
          {tableBody}
        </div>

        {!isLoading && filteredStudents.length > 0 && (
          <div className='flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border-subtle px-6 py-4'>
            <p className='font-caption text-caption text-text-muted'>
              Menampilkan {pageStart + 1}–{Math.min(pageStart + RECAP_PAGE_SIZE, filteredStudents.length)} dari {filteredStudents.length} siswa
            </p>
            <Pagination className='mx-0 w-auto justify-end'>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    aria-disabled={safePage === 1}
                    className={safePage === 1 ? 'pointer-events-none opacity-50' : undefined}
                    onClick={() => {
                      setPage(Math.max(1, safePage - 1));
                    }}
                    text='Sebelumnya'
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
                    className={safePage === totalPages ? 'pointer-events-none opacity-50' : undefined}
                    onClick={() => {
                      setPage(Math.min(totalPages, safePage + 1));
                    }}
                    text='Berikutnya'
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
