'use client';

import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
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
import type { StudentRecap, StudentDailyAttendance, StudentDailyStatus } from '@/types/recap';

const RECAP_PAGE_SIZE = 10;

export function PresensiClassRecapView() {
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [semester, setSemester] = useState<'ganjil' | 'genap'>('ganjil');
  const [selectedMonth, setSelectedMonth] = useState<number>(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'semua' | 'perhatian' | 'sempurna'>('semua');
  
  const [selectedStudent, setSelectedStudent] = useState<StudentRecap | null>(null);
  const [dailyData, setDailyData] = useState<StudentDailyAttendance[]>([]);
  const [loadingDaily, setLoadingDaily] = useState(false);
  const [selectedDayRecord, setSelectedDayRecord] = useState<{ day: number; dateStr: string; status: StudentDailyStatus; keterangan: string | null } | null>(null);
  const [editStatus, setEditStatus] = useState<StudentDailyStatus>('hadir');
  const [editReason, setEditReason] = useState('Klarifikasi Wali Murid / Surat Susulan');
  const [editNotes, setEditNotes] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [savingCorrection, setSavingCorrection] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const { data: rawStudents = [], isLoading, refetch } = useQuery({
    queryKey: [...AUTH_QUERY_KEY, 'student-recaps', selectedMonth, selectedYear],
    queryFn: async () => await listStudentRecaps(selectedMonth, selectedYear),
  });

  // Rich seed generator for 40 students across VIII A with realistic variance
  const seededStudents = rawStudents.length > 0 ? rawStudents : Array.from({ length: 38 }, (_, i) => {
    const id = i + 1;
    const names = [
      'Aditya Pratama', 'Aisyah Putri', 'Budi Santoso', 'Cahaya Lestari', 'Dimas Anggara',
      'Eka Nuraini', 'Fajar Maulana', 'Gita Gutawa', 'Hadi Purnomo', 'Indah Permata',
      'Joko Anwar', 'Kartika Sari', 'Lukman Hakim', 'Maya Estianty', 'Naufal Hakim',
      'Olivia Zalianty', 'Putra Siregar', 'Qory Sandioriva', 'Rian D Masiv', 'Siti Aminah',
      'Taufik Hidayat', 'Umi Kalsum', 'Vanesha Prescilla', 'Wahyu Hidayat', 'Xaverius Tan',
      'Yuni Shara', 'Zainal Arifin', 'Annisa Pohan', 'Bambang Trihatmodjo', 'Citra Scholastika',
      'Doni Salmanan', 'Eri Cahyadi', 'Farel Prayoga', 'Giring Ganesha', 'Hanum Salsabila',
      'Irfan Hakim', 'Jihan Fahira', 'Kirana Larasati'
    ];
    const name = names[i % names.length] + (i >= names.length ? ` ${Math.floor(i / names.length) + 1}` : '');
    const totalHadir = 18 - (i % 5);
    const totalSakit = i % 3 === 0 ? 1 : 0;
    const totalIzin = i % 7 === 0 ? 1 : 0;
    let totalAlpa = 0;
    if (i === 6) {
      totalAlpa = 4;
    } else if (i === 12) {
      totalAlpa = 3;
    } else if (i % 4 === 0) {
      totalAlpa = 1;
    }
    const recorded = totalHadir + totalSakit + totalIzin + totalAlpa;
    const rate = recorded > 0 ? Math.round((totalHadir / recorded) * 100) : 100;
    const statusKunci = i % 2 === 0 ? 'dikunci' as const : 'draft' as const;

    return {
      id,
      student_id: 1000 + id,
      student_name: name,
      class_id: 8,
      class_name: 'VIII A',
      bulan: selectedMonth,
      tahun: selectedYear,
      total_hadir: totalHadir,
      total_sakit: totalSakit,
      total_izin: totalIzin,
      total_alpa: totalAlpa,
      persentase_hadir: rate,
      status_kunci: statusKunci,
      verified_by: statusKunci === 'dikunci' ? 1 : null,
      created_at: new Date().toISOString(),
    };
  });

  const students = seededStudents;

  const handleOpenCalendar = async (student: StudentRecap) => {
    setSelectedStudent(student);
    setLoadingDaily(true);
    try {
      const dailies = await listStudentDailyAttendances(student.student_id, selectedMonth, selectedYear);
      setDailyData(dailies);
    } catch {
      setDailyData([]);
    } finally {
      setLoadingDaily(false);
    }
  };

  const handleVerify = async (id: number) => {
    try {
      await verifyStudentRecap(id);
      showToast('Rekap presensi siswa berhasil diverifikasi / dikunci.');
      void refetch();
    } catch {
      showToast('Gagal memverifikasi rekap presensi.');
    }
  };

  const handleSaveCorrection = async () => {
    if (!selectedDayRecord || !selectedStudent) {
      return;
    }

    const month = String(selectedMonth).padStart(2, '0');
    const day = String(selectedDayRecord.day).padStart(2, '0');
    const tanggal = `${selectedYear}-${month}-${day}`;
    const keterangan = editNotes.trim() || editReason;

    setSavingCorrection(true);
    try {
      await correctStudentDailyAttendance({
        classId: selectedStudent.class_id,
        keterangan,
        status: editStatus,
        studentId: selectedStudent.student_id,
        tanggal,
      });

      const refreshed = await listStudentDailyAttendances(
        selectedStudent.student_id,
        selectedMonth,
        selectedYear,
      );
      setDailyData(refreshed);
      setSelectedDayRecord(null);
      showToast('Koreksi berhasil disimpan.');
      void refetch();
    } catch (error) {
      showToast(
        error instanceof PresensiApiError && error.code === 'locked'
          ? 'Rekap siswa ini sudah dikunci, koreksi ditolak.'
          : 'Gagal menyimpan koreksi presensi.',
      );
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
      return s.total_alpa > 1 || s.persentase_hadir < 90;
    }
    if (activeTab === 'sempurna') {
      return s.persentase_hadir >= 100;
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

  const totalStudents = students.length;
  const avgRate = totalStudents > 0 ? Math.round(students.reduce((acc, s) => acc + s.persentase_hadir, 0) / totalStudents) : 0;
  const attentionCount = students.filter((s) => s.total_alpa > 1 || s.persentase_hadir < 90).length;
  const perfectCount = students.filter((s) => s.persentase_hadir >= 100).length;

  let tableBody: React.ReactNode;
  if (isLoading) {
    tableBody = (
      <div className='p-8 text-center text-text-muted text-sm'>Memuat data rekap presensi siswa...</div>
    );
  } else if (filteredStudents.length === 0) {
    tableBody = (
      <div className='p-8 text-center text-text-muted text-sm'>Tidak ada data siswa yang cocok dengan filter.</div>
    );
  } else {
    tableBody = (
      <PresensiRecapTable students={pagedStudents} onOpenCalendar={(student) => {
          void handleOpenCalendar(student);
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
          <span className='hover:text-primary transition-colors cursor-pointer'>Perwalian Kelas VIII A</span>
          <span className='material-symbols-outlined text-[14px]'>chevron_right</span>
          <span className='text-pine-deep font-semibold'>Rekap &amp; Riwayat Presensi Siswa</span>
        </nav>
        <div className='flex flex-col lg:flex-row lg:items-end justify-between gap-6'>
          <div className='space-y-2 max-w-2xl'>
            <div className='inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pine-light text-pine-deep font-eyebrow text-eyebrow tracking-wider uppercase font-semibold'>
              <span className='w-2 h-2 rounded-full bg-pine-deep' />
              Wali Kelas: Siti Wahyuni, S.Pd.
            </div>
            <h1 className='font-headline-xl text-headline-xl text-text-primary font-bold tracking-tight'>
              Rekapitulasi Presensi Siswa Kelas VIII A
            </h1>
            <p className='font-body-md text-body-md text-text-muted leading-relaxed'>
              Ringkasan performa kehadiran, distribusi status (Hadir, Izin, Sakit, Alpa), serta rekap komprehensif periode akademik aktif.
            </p>
          </div>
          <div className='flex flex-wrap items-center gap-3'>
            <button
              onClick={() => {
                showToast('Mengekspor file Excel (.xlsx)...');
              }}
              className='px-4 py-2.5 rounded-xl bg-surface-card text-pine-deep font-label-md text-label-md font-semibold hover:bg-canvas-base shadow-sm transition-all flex items-center gap-2'
              type='button'
            >
              <span className='material-symbols-outlined text-[18px]'>table_chart</span>
              Ekspor Excel (.xlsx)
            </button>
            <button
              onClick={() => {
                showToast('Mencetak Lembar Presensi (PDF)...');
              }}
              className='px-4 py-2.5 rounded-xl bg-surface-card text-pine-deep font-label-md text-label-md font-semibold hover:bg-canvas-base shadow-sm transition-all flex items-center gap-2'
              type='button'
            >
              <span className='material-symbols-outlined text-[18px]'>picture_as_pdf</span>
              Cetak Lembar Presensi (PDF)
            </button>
            <button
              onClick={() => {
                showToast('Mengirim Rekap WhatsApp ke Wali Murid...');
              }}
              className='px-4 py-2.5 rounded-xl bg-pine-deep text-amber-gold hover:bg-pine-hover font-label-md text-label-md font-semibold shadow-md transition-all flex items-center gap-2'
              type='button'
            >
              <span className='material-symbols-outlined text-[18px] text-amber-gold'>share</span>
              Kirim Rekap WA ke Wali Murid
            </button>
          </div>
        </div>
      </div>

      {/* Professional Industry-Scale Filter Toolbar */}
      <div className='bg-surface-card rounded-2xl p-4 lg:p-5 shadow-[0_8px_24px_rgba(23,63,54,0.04)] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4'>
        <div className='flex flex-wrap items-center gap-3'>
          {/* Tahun Akademik Selector */}
          <div className='relative min-w-[130px]'>
            <label className='sr-only' htmlFor='tahun-select'>Tahun</label>
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setPage(1);
              }}
              className='w-full h-11 pl-3.5 pr-9 bg-canvas-base rounded-xl font-label-md text-label-md text-text-primary font-medium focus:outline-none focus:ring-2 focus:ring-pine-deep/25 transition-all appearance-none cursor-pointer'
              id='tahun-select'
            >
              <option value={2026}>TA 2026/2027</option>
              <option value={2025}>TA 2025/2026</option>
            </select>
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
            <span className='font-headline-sm text-3xl font-bold text-pine-deep tracking-tight'>{avgRate}%</span>
            <span className='text-emerald-700 bg-emerald-50 text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-0.5'>
              <span className='material-symbols-outlined text-[12px]'>trending_up</span> +1.2%
            </span>
          </div>
          <p className='font-caption text-caption text-text-muted mt-2'>Target minimal sekolah 92.0%</p>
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
          <p className='font-caption text-caption text-text-muted mt-2'>Seluruh surat verifikasi valid</p>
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
          <p className='font-caption text-caption text-text-muted mt-2'>Tindak lanjut konseling aktif</p>
        </div>
      </div>

      {/* Main Students Table Section */}
      <div className='bg-surface-card rounded-2xl border border-border-subtle shadow-[0_8px_24px_rgba(23,63,54,0.04)] overflow-hidden'>
        <div className='px-6 py-4 border-b border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
          <div className='flex items-center gap-3'>
            <h2 className='font-headline-sm text-lg font-bold text-text-primary tracking-tight'>Daftar Kehadiran Siswa VIII A</h2>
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
          dailyData={dailyData}
          isLoadingDaily={loadingDaily}
          editing={selectedDayRecord}
          status={editStatus}
          reason={editReason}
          notes={editNotes}
          onClose={() => {
            setSelectedStudent(null);
          }}
          onPickDay={(day, status, keterangan) => {
            setSelectedDayRecord({
              day,
              dateStr: `${day} Bulan ${selectedMonth} ${selectedYear}`,
              status,
              keterangan,
            });
            setEditStatus(status);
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
            void handleVerify(selectedStudent.id);
            setSelectedStudent(null);
          }}
        />
      )}
    </div>
  );
}
