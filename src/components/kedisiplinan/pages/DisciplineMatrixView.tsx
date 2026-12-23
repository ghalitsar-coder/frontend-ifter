'use client';

import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Printer,
  Table2,
  TrendingDown,
  Users,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import {
  exportDisciplineClassExcel,
  exportDisciplineMatrixExcel,
} from '@/components/kedisiplinan/disciplineExcel';
import { Link } from '@/libs/I18nNavigation';
import { fetchSchoolStudents, fetchStudentViolations } from '@/services/disciplineApi';
import type { SchoolStudentRecord, StudentViolationRecord } from '@/services/disciplineApi';
import { getClasses } from '@/services/presensiApi';
import type { ClassRecord } from '@/services/presensiApi';
import { downloadCsv } from '@/utils/csv';
import { schoolDate } from '@/utils/schoolDate';
import {
  buildDisciplineMatrix,
  classDetailCsv,
  getStudentStatusLabel,
  matrixCsv,
} from './disciplineMatrix';
import type { ClassMatrixRow } from './disciplineMatrix';

function downloadMatrix(rows: ClassMatrixRow[]) {
  downloadCsv(matrixCsv(rows), `Matriks_Kedisiplinan_SD_Islam_Bakti_Asih_${Date.now()}.csv`);
}

function pointBadgeClass(points: number) {
  if (points >= 30) {
    return 'bg-red-100 text-red-700';
  }
  return points > 0 ? 'bg-amber-surface text-amber-dark' : 'bg-emerald-100 text-emerald-900';
}

/**
 * Dynamic per-class Discipline Matrix with clickable per-class student breakdown
 * and clean data-only printing for either the full matrix or a single class.
 *
 * @returns Rendered discipline matrix report page.
 */
export function DisciplineMatrixView() {
  const t = useTranslations('DisciplineMatrixPage');
  const [report, setReport] = useState<
    | {
        classes: ClassRecord[];
        students: SchoolStudentRecord[];
        violations: StudentViolationRecord[];
      }
    | 'loading'
    | 'error'
  >('loading');
  const [attempt, setAttempt] = useState(0);
  const [selectedTingkat, setSelectedTingkat] = useState<string>('all');
  const [selectedClassRow, setSelectedClassRow] = useState<ClassMatrixRow | null>(null);
  const [printScope, setPrintScope] = useState<'matrix' | 'class'>('matrix');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  useEffect(() => {
    let active = true;
    async function loadAll() {
      try {
        const [classes, students, violations] = await Promise.all([
          getClasses(),
          fetchSchoolStudents(),
          fetchStudentViolations(),
        ]);
        if (![classes, students, violations].every(Array.isArray)) {
          throw new Error('Incomplete discipline matrix');
        }
        if (active) {
          setReport({ classes, students, violations });
        }
      } catch {
        if (active) {
          setReport('error');
        }
      }
    }
    void loadAll();
    return () => {
      active = false;
    };
  }, [attempt]);

  if (report === 'loading' || report === 'error') {
    return (
      <section className="space-y-3">
        <h1 className="text-xl font-bold">{t('title')}</h1>
        {report === 'loading' ? (
          <output>{t('loading')}</output>
        ) : (
          <>
            <p role="alert">{t('load_failed')}</p>
            <button
              type="button"
              className="rounded border px-3 py-2 print:hidden"
              onClick={() => {
                setReport('loading');
                setAttempt((previous) => previous + 1);
              }}
            >
              {t('retry')}
            </button>
          </>
        )}
      </section>
    );
  }

  const rows = buildDisciplineMatrix({ ...report, unknownClass: t('unknown_class') }).filter(
    (row) => selectedTingkat === 'all' || String(row.grade) === selectedTingkat,
  );

  const triggerPrint = (scope: 'matrix' | 'class') => {
    setPrintScope(scope);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const handleExportCsv = () => {
    downloadMatrix(rows);
    showToast('Matriks kedisiplinan SD Islam Bakti Asih berhasil diekspor (.csv).');
  };

  const handleExportExcel = async () => {
    const filterLabel =
      selectedTingkat === 'all' ? 'Semua Tingkat (1–6)' : `Kelas ${selectedTingkat}`;
    await exportDisciplineMatrixExcel(rows, {
      exportDate: schoolDate(),
      filterLabel,
    });
    showToast('Matriks kedisiplinan SD Islam Bakti Asih berhasil diekspor (.xlsx).');
  };

  const handleExportClassExcel = async (row: ClassMatrixRow) => {
    await exportDisciplineClassExcel(row, {
      exportDate: schoolDate(),
    });
    showToast(`Laporan kedisiplinan Kelas ${row.className} berhasil diekspor (.xlsx).`);
  };

  const handleExportClassCsv = (row: ClassMatrixRow) => {
    downloadCsv(
      classDetailCsv(row),
      `Laporan_Kedisiplinan_Kelas_${row.className}_${Date.now()}.csv`,
    );
    showToast(`Data siswa Kelas ${row.className} berhasil diekspor (.csv).`);
  };

  const totalStudents = rows.reduce((s, r) => s + r.studentCount, 0);
  const totalIncidents = rows.reduce((s, r) => s + r.totalIncidents, 0);
  const totalPoints = rows.reduce((s, r) => s + r.totalPoints, 0);
  const populatedRows = rows.filter((r) => r.complianceRate !== null);
  const avgCompliance = populatedRows.length
    ? `${(populatedRows.reduce((sum, r) => sum + (r.complianceRate ?? 0), 0) / populatedRows.length).toFixed(1)}%`
    : '?';

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex animate-in items-center gap-2 rounded-xl bg-pine-deep px-4 py-3 text-sm font-semibold text-white shadow-xl duration-200 slide-in-from-top-4 print:hidden">
          <CheckCircle2 className="size-4.5 text-amber-gold" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Matrix View (hidden when printing a specific class detail) */}
      <div className={printScope === 'class' ? 'space-y-6 print:hidden' : 'space-y-6'}>
        {/* Header (not printed) */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/kedisiplinan"
              className="flex size-10 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted"
            >
              <ArrowLeft className="size-4.5" />
            </Link>
            <div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Link href="/dashboard/kedisiplinan" className="hover:text-pine-deep">
                  Tata Tertib Kesiswaan
                </Link>
                <span>/</span>
                <span>Matriks & Laporan Kelas</span>
              </div>
              <h1 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
                {t('title')}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                triggerPrint('matrix');
              }}
              disabled={rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-2xs hover:bg-muted"
            >
              <Printer className="size-3.5 text-pine-deep" />
              <span>Cetak Rekap Kelas</span>
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-2xs hover:bg-muted"
            >
              <FileSpreadsheet className="size-3.5 text-pine-deep" />
              <span>Ekspor CSV</span>
              <Download className="size-3.5" />
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => {
                void handleExportExcel();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-pine-deep px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-pine-hover"
            >
              <FileSpreadsheet className="size-3.5 text-amber-gold" />
              <span>Ekspor Excel (.xlsx)</span>
              <Download className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Summary Cards (hidden on print so only clean table data prints) */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 print:hidden">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
            <span className="text-xs font-medium text-muted-foreground">Total Kelas & Siswa</span>
            <p className="mt-1 text-2xl font-black text-foreground">
              {rows.length} Kelas ({totalStudents} Siswa)
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-xs">
            <span className="text-xs font-medium text-emerald-900">Rata-Rata Kepatuhan</span>
            <p className="mt-1 text-2xl font-black text-emerald-900">{avgCompliance}</p>
          </div>
          <div className="rounded-2xl border border-amber-gold/40 bg-amber-surface/40 p-5 shadow-xs">
            <span className="text-xs font-medium text-amber-900">Total Catatan Insiden</span>
            <p className="mt-1 text-2xl font-black text-amber-dark">{totalIncidents} Insiden</p>
          </div>
          <div className="rounded-2xl border border-red-200 bg-red-50/40 p-5 shadow-xs">
            <span className="text-xs font-medium text-red-900">Akumulasi Poin Sekolah</span>
            <p className="mt-1 text-2xl font-black text-red-700">{totalPoints} Poin</p>
          </div>
        </div>

        {/* Grade Level Filter (hidden on print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'Semua Tingkat (1–6)' },
              { id: '1', label: 'Kelas 1' },
              { id: '2', label: 'Kelas 2' },
              { id: '3', label: 'Kelas 3' },
              { id: '4', label: 'Kelas 4' },
              { id: '5', label: 'Kelas 5' },
              { id: '6', label: 'Kelas 6' },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSelectedTingkat(g.id);
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  selectedTingkat === g.id
                    ? 'bg-pine-deep text-white'
                    : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            Klik baris kelas untuk melihat daftar seluruh siswa & mencetak per kelas.
          </span>
        </div>

        {/* Clean Data-Only Print Header (only visible on print) */}
        <div className="hidden border-b-2 border-slate-800 pb-3 text-center print:block">
          <p className="text-xs font-bold tracking-wider uppercase">
            SD ISLAM BAKTI ASIH • BAGIAN KESISWAAN & TATA TERTIB
          </p>
          <h2 className="text-lg font-black uppercase">
            REKAPITULASI MATRIKS KEDISIPLINAN PER KELAS
          </h2>
          <p className="text-xs text-slate-600">
            Total: {rows.length} Kelas ({totalStudents} Siswa) • Total Insiden: {totalIncidents} •
            Total Poin: {totalPoints}
          </p>
        </div>

        {/* Matrix Table */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs print:rounded-none print:border-slate-300 print:shadow-none">
          <div className="flex items-center justify-between border-b border-border bg-surface-container-low px-6 py-4 print:hidden">
            <div className="flex items-center gap-2">
              <Table2 className="size-4 text-pine-deep" />
              <h2 className="text-sm font-bold text-foreground">
                Rekapitulasi Kedisiplinan Per Kelas
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <TrendingDown className="size-3.5 text-pine-deep" />
              Terhubung real-time dengan database
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-container-low text-[11px] font-bold text-muted-foreground uppercase print:bg-slate-100 print:text-slate-900">
                  <th className="px-6 py-3.5">Kelas & Wali Kelas</th>
                  <th className="px-4 py-3.5 text-center">Siswa</th>
                  <th className="px-4 py-3.5 text-center">Atribut</th>
                  <th className="px-4 py-3.5 text-center">Kerapihan</th>
                  <th className="px-4 py-3.5 text-center">Perilaku</th>
                  <th className="px-4 py-3.5 text-center">Total Insiden</th>
                  <th className="px-4 py-3.5 text-center">Akumulasi Poin</th>
                  <th className="px-4 py-3.5 text-right">Kepatuhan</th>
                  <th className="px-6 py-3.5 text-center print:hidden">Detail Kelas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr
                    key={r.key}
                    onClick={() => {
                      setSelectedClassRow(r);
                    }}
                    className="cursor-pointer transition-colors hover:bg-pine-light/40"
                  >
                    <td className="px-6 py-3.5">
                      <div className="font-bold text-foreground">
                        Kelas {r.className}
                        {r.archived && ` (${t('historical')})`}
                      </div>
                      <div className="text-[11px] text-muted-foreground">{r.waliKelas}</div>
                    </td>
                    <td className="px-4 py-3.5 text-center font-semibold">{r.studentCount}</td>
                    <td className="px-4 py-3.5 text-center">{r.atributCount}</td>
                    <td className="px-4 py-3.5 text-center">{r.kerapihanCount}</td>
                    <td className="px-4 py-3.5 text-center">{r.perilakuCount}</td>
                    <td className="px-4 py-3.5 text-center font-bold">{r.totalIncidents}</td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`rounded-md px-2 py-0.5 font-bold ${pointBadgeClass(
                          r.totalPoints,
                        )}`}
                      >
                        {r.totalPoints} Poin
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-pine-deep">
                      {r.complianceLabel}
                    </td>
                    <td className="px-6 py-3.5 text-center print:hidden">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedClassRow(r);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-pine-deep hover:bg-muted"
                      >
                        <Eye className="size-3.5" />
                        <span>Lihat Siswa</span>
                      </button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-muted-foreground">
                      Belum ada data kelas terdaftar.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Per-Class Student List Modal & Dedicated Print View */}
      {selectedClassRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs print:static print:block print:bg-white print:p-0">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl print:max-h-none print:max-w-none print:rounded-none print:border-0 print:shadow-none">
            {/* Screen Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-container-low px-6 py-4 print:hidden">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-pine-deep text-amber-gold">
                  <Users className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Daftar Seluruh Siswa — Kelas {selectedClassRow.className}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Wali Kelas: {selectedClassRow.waliKelas} • {selectedClassRow.studentCount} Siswa
                    • Kepatuhan {selectedClassRow.complianceLabel}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleExportClassCsv(selectedClassRow);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  <Download className="size-3.5 text-pine-deep" />
                  <span>Ekspor CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleExportClassExcel(selectedClassRow);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  <FileSpreadsheet className="size-3.5 text-pine-deep" />
                  <span>Ekspor Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerPrint('class');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-pine-deep px-3.5 py-1.5 text-xs font-bold text-white hover:bg-pine-hover"
                >
                  <Printer className="size-3.5 text-amber-gold" />
                  <span>Cetak Kelas {selectedClassRow.className}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClassRow(null);
                    setPrintScope('matrix');
                  }}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label="Tutup detail kelas"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Print-Only Header for Per-Class Student Data */}
            <div className="hidden border-b-2 border-slate-800 pb-3 text-center print:block">
              <p className="text-xs font-bold tracking-wider uppercase">
                SD ISLAM BAKTI ASIH • BAGIAN KESISWAAN & TATA TERTIB
              </p>
              <h2 className="text-lg font-black uppercase">
                LAPORAN KEDISIPLINAN SISWA KELAS {selectedClassRow.className}
              </h2>
              <p className="text-xs text-slate-600">
                Wali Kelas: {selectedClassRow.waliKelas} • Jumlah Siswa:{' '}
                {selectedClassRow.studentCount} • Akumulasi Poin: {selectedClassRow.totalPoints} •
                Kepatuhan: {selectedClassRow.complianceLabel}
              </p>
            </div>

            {/* Student Roster & Violation Table */}
            <div className="flex-1 overflow-y-auto p-5 print:overflow-visible print:p-0 print:pt-4">
              <table className="w-full border-collapse text-left text-xs print:border print:border-slate-300">
                <thead>
                  <tr className="border-b border-border bg-surface-container-low text-[11px] font-bold text-muted-foreground uppercase print:bg-slate-100 print:text-slate-900">
                    <th className="px-3 py-2.5 text-center">No</th>
                    <th className="px-3 py-2.5">NIS</th>
                    <th className="px-3 py-2.5">Nama Siswa</th>
                    <th className="px-3 py-2.5 text-center">L/P</th>
                    <th className="px-3 py-2.5 text-center">Jumlah Catatan</th>
                    <th className="px-3 py-2.5 text-center">Total Poin</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Rincian Pelanggaran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {selectedClassRow.details.map((stu, idx) => {
                    const stuViolations = stu.incidents;
                    const stuPoints = stu.points;
                    return (
                      <tr key={stu.id} className="hover:bg-surface-container-low/60">
                        <td className="px-3 py-3 text-center font-medium">{idx + 1}</td>
                        <td className="px-3 py-3 font-mono text-[11px]">{stu.nis ?? '-'}</td>
                        <td className="px-3 py-3 font-bold text-foreground">
                          {stu.nama}
                          {!stu.current && (
                            <span className="ml-2 font-normal text-muted-foreground">
                              {t('historical')}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center">{stu.jenis_kelamin}</td>
                        <td className="px-3 py-3 text-center">{stuViolations.length}</td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`rounded px-2 py-0.5 font-bold ${pointBadgeClass(
                              stuPoints,
                            )}`}
                          >
                            {stuPoints} Poin
                          </span>
                        </td>
                        <td className="px-3 py-3 font-semibold text-foreground">
                          {getStudentStatusLabel(stuPoints)}
                        </td>
                        <td className="px-3 py-3">
                          {stuViolations.length === 0 ? (
                            <span className="text-muted-foreground">
                              Tertib (Belum ada catatan)
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {stuViolations.map((v) => (
                                <span
                                  key={v.id}
                                  className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-800"
                                >
                                  {v.violation_code} ({v.tanggal}, +{v.poin})
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {selectedClassRow.details.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-muted-foreground">
                        Belum ada siswa aktif terdaftar di Kelas {selectedClassRow.className}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
