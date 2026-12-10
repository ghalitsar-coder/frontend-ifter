'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { MaterialIcon } from '@/components/landing/MaterialIcon';
import { isUnauthorized } from '@/components/presensi/presensiErrors';
import { RecapMetricCards } from '@/components/rekap/RecapMetricCards';
import type { RecapMetric } from '@/components/rekap/RecapMetricCards';
import { RecapPeriodFilter } from '@/components/rekap/RecapPeriodFilter';
import { RecapStatusBadge } from '@/components/rekap/RecapStatusBadge';
import { exportRecapToExcel, exportRecapToPdf } from '@/components/rekap/recapExport';
import type { RecapExportMode } from '@/components/rekap/recapExport';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Link } from '@/libs/I18nNavigation';
import { AUTH_QUERY_KEY } from '@/services/presensiApi';
import {
  generateStaffRecaps,
  generateStudentRecaps,
  listStaffRecaps,
  listStudentDailyAttendances,
  listStudentRecaps,
  listTeacherAttendanceSessions,
  syncStudentRecaps,
  toClassSummaries,
  verifyStaffRecap,
  verifyStudentRecap,
} from '@/services/recapApi';
import type {
  ClassRecapSummary,
  StaffRecap,
  StudentDailyAttendance,
  StudentRecap,
  TeacherAttendanceSession,
} from '@/types/recap';

const PAGE_SIZE = 10;
const SOURCES_QUERY_KEY = ['recaps', 'sources'] as const;

type RecapMode = RecapExportMode;

function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

function formatPercentage(value: number): string {
  return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value)}%`;
}

function formatPeriodLabel(bulan: number, tahun: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(tahun, bulan - 1, 1));
}

function collectAvailablePeriods(sources: TeacherAttendanceSession[]) {
  const map = new Map<string, { bulan: number; tahun: number; count: number }>();
  for (const session of sources) {
    const key = `${session.tahun}-${session.bulan}`;
    const existing = map.get(key);
    if (existing === undefined) {
      map.set(key, { bulan: session.bulan, count: 1, tahun: session.tahun });
    } else {
      existing.count += 1;
    }
  }
  return [...map.values()].toSorted(
    (left, right) => right.tahun - left.tahun || right.bulan - left.bulan,
  );
}

function collectClassOptions(
  summaries: ClassRecapSummary[],
  sources: TeacherAttendanceSession[],
  mode: RecapMode,
) {
  const map = new Map<number, string>();
  for (const summary of summaries) {
    map.set(summary.class_id, summary.class_name);
  }
  if (mode === 'sources') {
    for (const session of sources) {
      map.set(session.class_id, session.class_name);
    }
  }
  return [...map.entries()]
    .map(([id, name]) => ({ id, name }))
    .toSorted((left, right) => left.name.localeCompare(right.name));
}

function filterRecapDataset(params: {
  studentRows: StudentRecap[];
  classSummaries: ClassRecapSummary[];
  staffRows: StaffRecap[];
  sourceRows: TeacherAttendanceSession[];
  classFilter: number | 'all';
  search: string;
}) {
  const normalizedSearch = params.search.trim().toLocaleLowerCase('id-ID');
  const matchesClass = (id: number) => params.classFilter === 'all' || id === params.classFilter;
  const matchesSearch = (text: string) =>
    text.toLocaleLowerCase('id-ID').includes(normalizedSearch);

  return {
    filteredClasses: params.classSummaries.filter(
      (row) => matchesClass(row.class_id) && matchesSearch(row.class_name),
    ),
    filteredSources: params.sourceRows.filter(
      (row) =>
        matchesClass(row.class_id) &&
        matchesSearch(`${row.class_name} ${row.teacher_name} ${row.subject_name} ${row.tanggal}`),
    ),
    filteredStaff: params.staffRows.filter((row) =>
      matchesSearch(`${row.nama_pegawai} ${row.nip ?? ''}`),
    ),
    filteredStudents: params.studentRows.filter(
      (row) => matchesClass(row.class_id) && matchesSearch(`${row.student_name} ${row.class_name}`),
    ),
    normalizedSearch,
  };
}

function ExportHeaderActions(props: {
  disabled: boolean;
  exporting: 'excel' | 'pdf' | null;
  labels: {
    excel: string;
    excelBusy: string;
    pdf: string;
    pdfBusy: string;
    print: string;
  };
  onExport: (kind: 'excel' | 'pdf') => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <button
        className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 shadow-sm transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={props.disabled}
        onClick={() => {
          props.onExport('excel');
        }}
        type="button"
      >
        <MaterialIcon className="text-[18px]" name="table_chart" />
        {props.exporting === 'excel' ? props.labels.excelBusy : props.labels.excel}
      </button>
      <button
        className="inline-flex items-center gap-2 rounded-xl bg-pine-deep px-4 py-2.5 text-sm font-semibold text-amber-gold shadow-sm transition hover:bg-pine-hover disabled:cursor-not-allowed disabled:opacity-60"
        disabled={props.disabled}
        onClick={() => {
          props.onExport('pdf');
        }}
        type="button"
      >
        <MaterialIcon className="text-[18px]" name="picture_as_pdf" />
        {props.exporting === 'pdf' ? props.labels.pdfBusy : props.labels.pdf}
      </button>
      <button
        className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-pine-deep shadow-sm transition hover:bg-stone-50"
        onClick={() => {
          window.print();
        }}
        type="button"
      >
        <MaterialIcon className="text-[18px]" name="print" />
        {props.labels.print}
      </button>
    </div>
  );
}

function RecapModeTabs(props: {
  mode: RecapMode;
  readOnly?: boolean;
  labels: Record<RecapMode, string>;
  onSelect: (mode: RecapMode) => void;
}) {
  const tabs: [RecapMode, string][] = [
    ['students', props.labels.students],
    ['classes', props.labels.classes],
    ['staff', props.labels.staff],
    ...(props.readOnly ? [] : ([['sources', props.labels.sources]] as [RecapMode, string][])),
  ];

  return (
    <div
      aria-label="Jenis rekap"
      className="inline-flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-[#f0ede3] p-1 print:hidden"
      role="tablist"
    >
      {tabs.map(([value, label]) => (
        <button
          aria-selected={props.mode === value}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            props.mode === value
              ? 'bg-white text-pine-deep shadow-sm'
              : 'text-stone-600 hover:bg-white/60'
          }`}
          key={value}
          onClick={() => {
            props.onSelect(value);
          }}
          role="tab"
          type="button"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function AvailablePeriodsBar(props: {
  availablePeriods: { bulan: number; tahun: number; count: number }[];
  bulan: number;
  tahun: number;
  label: string;
  onSelect: (bulan: number, tahun: number) => void;
}) {
  if (props.availablePeriods.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-[#faf8f2] px-4 py-2.5 text-xs print:hidden">
      <span className="font-semibold text-text-muted">{props.label}</span>
      {props.availablePeriods.map((period) => {
        const active = period.bulan === props.bulan && period.tahun === props.tahun;
        return (
          <button
            className={`rounded-full px-3 py-1 font-semibold transition ${
              active
                ? 'bg-pine-deep text-amber-gold'
                : 'bg-white text-pine-deep ring-1 ring-stone-200 hover:bg-pine-light'
            }`}
            key={`${period.tahun}-${period.bulan}`}
            onClick={() => {
              props.onSelect(period.bulan, period.tahun);
            }}
            type="button"
          >
            {formatPeriodLabel(period.bulan, period.tahun)} ({period.count} sesi)
          </button>
        );
      })}
    </div>
  );
}

function RecapNoticeBanner(props: {
  notice: { kind: 'error' | 'success'; text: string } | null;
}) {
  if (props.notice === null) {
    return null;
  }

  return (
    <div
      className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium print:hidden ${
        props.notice.kind === 'error'
          ? 'border-rose-200 bg-rose-50 text-rose-800'
          : 'border-green-200 bg-green-50 text-green-800'
      }`}
      role={props.notice.kind === 'error' ? 'alert' : 'status'}
    >
      <MaterialIcon
        className="text-[18px]"
        name={props.notice.kind === 'error' ? 'error' : 'check_circle'}
      />
      {props.notice.text}
    </div>
  );
}

function RecapPagination(props: {
  summaryText: string;
  activePage: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-stone-200 pt-3 text-sm text-text-muted sm:flex-row sm:items-center sm:justify-between">
      <span>{props.summaryText}</span>
      <div className="flex items-center gap-2 print:hidden">
        <button
          className="rounded-lg border border-stone-200 px-3 py-2 font-semibold text-pine-deep hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={props.activePage <= 1}
          onClick={() => {
            props.onPageChange(props.activePage - 1);
          }}
          type="button"
        >
          Sebelumnya
        </button>
        <span className="px-2 font-semibold text-pine-deep">
          {props.activePage} / {props.pageCount}
        </span>
        <button
          className="rounded-lg border border-stone-200 px-3 py-2 font-semibold text-pine-deep hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={props.activePage >= props.pageCount}
          onClick={() => {
            props.onPageChange(props.activePage + 1);
          }}
          type="button"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}

function averageRate(present: number, total: number): number {
  return total === 0 ? 0 : Math.round((present / total) * 100);
}

function attendanceTotal(row: StudentRecap): number {
  return row.total_hadir + row.total_sakit + row.total_izin + row.total_alpa;
}

function getStudentMetrics(
  rows: StudentRecap[],
  summaries: ClassRecapSummary[],
  t: ReturnType<typeof useTranslations<'RecapPage'>>,
): RecapMetric[] {
  const present = rows.reduce((total, row) => total + row.total_hadir, 0);
  const recorded = rows.reduce((total, row) => total + attendanceTotal(row), 0);
  const absent = rows.reduce((total, row) => total + row.total_alpa, 0);
  const [bestClass] = summaries.toSorted(
    (left, right) =>
      right.persentase_hadir - left.persentase_hadir ||
      left.class_name.localeCompare(right.class_name),
  );

  return [
    {
      label: t('metric_student_count'),
      value: rows.length === 0 ? '—' : formatNumber(rows.length),
      accent: 'blue',
    },
    {
      label: t('metric_avg_attendance'),
      value: recorded === 0 ? '—' : formatPercentage(averageRate(present, recorded)),
      accent: 'green',
    },
    {
      label: t('metric_total_absent'),
      value: rows.length === 0 ? '—' : formatNumber(absent),
      accent: 'orange',
    },
    {
      label: t('metric_best_class'),
      value:
        bestClass === undefined
          ? '—'
          : `${bestClass.class_name} (${formatPercentage(bestClass.persentase_hadir)})`,
      accent: 'amber',
    },
  ];
}

function getStaffMetrics(
  rows: StaffRecap[],
  t: ReturnType<typeof useTranslations<'RecapPage'>>,
): RecapMetric[] {
  const attended = rows.reduce((total, row) => total + row.total_hadir + row.total_terlambat, 0);
  const workdays = rows.reduce((total, row) => total + row.total_hari_kerja, 0);
  const absent = rows.reduce((total, row) => total + row.total_alpa, 0);

  return [
    {
      label: t('metric_staff_count'),
      value: rows.length === 0 ? '—' : formatNumber(rows.length),
      accent: 'blue',
    },
    {
      label: t('metric_avg_attendance'),
      value: workdays === 0 ? '—' : formatPercentage(averageRate(attended, workdays)),
      accent: 'green',
    },
    {
      label: t('metric_total_absent'),
      value: rows.length === 0 ? '—' : formatNumber(absent),
      accent: 'orange',
    },
    {
      label: t('metric_workdays'),
      value: rows.length === 0 ? '—' : formatNumber(rows[0]?.total_hari_kerja ?? 0),
      accent: 'amber',
    },
  ];
}

function getSourceMetrics(
  rows: TeacherAttendanceSession[],
  t: ReturnType<typeof useTranslations<'RecapPage'>>,
): RecapMetric[] {
  const present = rows.reduce((total, row) => total + row.total_hadir, 0);
  const recorded = rows.reduce((total, row) => total + row.total_recorded, 0);
  const absent = rows.reduce((total, row) => total + row.total_alpa, 0);
  const uniqueClasses = new Set(rows.map((row) => row.class_id)).size;

  return [
    {
      label: 'Sesi dari guru',
      value: rows.length === 0 ? '—' : formatNumber(rows.length),
      accent: 'blue',
    },
    {
      label: t('metric_avg_attendance'),
      value: recorded === 0 ? '—' : formatPercentage(averageRate(present, recorded)),
      accent: 'green',
    },
    {
      label: t('metric_total_absent'),
      value: rows.length === 0 ? '—' : formatNumber(absent),
      accent: 'orange',
    },
    {
      label: 'Kelas terdata',
      value: rows.length === 0 ? '—' : formatNumber(uniqueClasses),
      accent: 'amber',
    },
  ];
}

function buildDashboardViewData(params: {
  mode: RecapMode;
  selectedClass: number | 'all';
  search: string;
  page: number;
  studentRows: StudentRecap[];
  staffRows: StaffRecap[];
  sourceRows: TeacherAttendanceSession[];
  allClassesLabel: string;
  t: ReturnType<typeof useTranslations<'RecapPage'>>;
}) {
  const classSummaries = toClassSummaries(params.studentRows);
  const availablePeriods = collectAvailablePeriods(params.sourceRows);
  const classOptions = collectClassOptions(classSummaries, params.sourceRows, params.mode);
  const classFilter = classOptions.some((option) => option.id === params.selectedClass)
    ? params.selectedClass
    : 'all';

  const {
    filteredClasses,
    filteredSources,
    filteredStaff,
    filteredStudents,
    normalizedSearch,
  } = filterRecapDataset({
    classFilter,
    classSummaries,
    search: params.search,
    sourceRows: params.sourceRows,
    staffRows: params.staffRows,
    studentRows: params.studentRows,
  });

  const activeCount = {
    classes: filteredClasses.length,
    sources: filteredSources.length,
    staff: filteredStaff.length,
    students: filteredStudents.length,
  }[params.mode];
  const pageCount = Math.max(1, Math.ceil(activeCount / PAGE_SIZE));
  const activePage = Math.min(params.page, pageCount);
  const firstItem = activeCount === 0 ? 0 : (activePage - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(activePage * PAGE_SIZE, activeCount);

  const metrics = {
    classes: getStudentMetrics(filteredStudents, toClassSummaries(filteredStudents), params.t),
    sources: getSourceMetrics(filteredSources, params.t),
    staff: getStaffMetrics(filteredStaff, params.t),
    students: getStudentMetrics(filteredStudents, toClassSummaries(filteredStudents), params.t),
  }[params.mode];

  const selectedClassName =
    classFilter === 'all'
      ? params.allClassesLabel
      : (classOptions.find((option) => option.id === classFilter)?.name ?? params.allClassesLabel);

  return {
    activeCount,
    activePage,
    availablePeriods,
    canShowGenerateHint:
      normalizedSearch === '' &&
      (params.mode === 'staff' || params.mode === 'sources' || classFilter === 'all'),
    classFilter,
    classOptions,
    filteredClasses,
    filteredSources,
    filteredStaff,
    filteredStudents,
    firstItem,
    lastItem,
    metrics,
    pageCount,
    selectedClassName,
    visibleClasses: filteredClasses.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE),
    visibleSources: filteredSources.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE),
    visibleStaff: filteredStaff.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE),
    visibleStudents: filteredStudents.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE),
  };
}

function RateCell(props: { rate: number }) {
  const rate = Math.max(0, Math.min(100, props.rate));

  return (
    <div className="flex min-w-24 items-center gap-2">
      <div aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-stone-100">
        <div className="h-full rounded-full bg-[#2fa36b]" style={{ width: `${rate}%` }} />
      </div>
      <span className="w-10 text-right text-xs font-semibold text-pine-deep">
        {formatPercentage(rate)}
      </span>
    </div>
  );
}

function VerifyButton(props: {
  disabled: boolean;
  label: string;
  loading: boolean;
  loadingLabel: string;
  onClick: () => void;
}) {
  return (
    <button
      className="rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:text-stone-400"
      disabled={props.disabled || props.loading}
      onClick={props.onClick}
      type="button"
    >
      {props.loading ? props.loadingLabel : props.label}
    </button>
  );
}

function TeacherSourcesTable(props: {
  sources: TeacherAttendanceSession[];
  page: number;
  onOpenPeriod: (session: TeacherAttendanceSession) => void;
  labels: {
    action: string;
    alpa: string;
    class: string;
    date: string;
    hadir: string;
    izin: string;
    openPeriod: string;
    recorded: string;
    sakit: string;
    status: string;
    subject: string;
    teacher: string;
  };
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] border-collapse text-left text-sm">
        <thead className="text-xs font-semibold text-text-muted">
          <tr>
            <th className="px-3 py-3" scope="col">
              No
            </th>
            <th className="px-3 py-3" scope="col">
              {props.labels.date}
            </th>
            <th className="px-3 py-3" scope="col">
              {props.labels.class}
            </th>
            <th className="px-3 py-3" scope="col">
              {props.labels.teacher}
            </th>
            <th className="px-3 py-3" scope="col">
              {props.labels.subject}
            </th>
            <th className="px-3 py-3 text-center" scope="col">
              {props.labels.hadir}
            </th>
            <th className="px-3 py-3 text-center" scope="col">
              {props.labels.izin}
            </th>
            <th className="px-3 py-3 text-center" scope="col">
              {props.labels.sakit}
            </th>
            <th className="px-3 py-3 text-center" scope="col">
              {props.labels.alpa}
            </th>
            <th className="px-3 py-3 text-center" scope="col">
              {props.labels.recorded}
            </th>
            <th className="px-3 py-3" scope="col">
              {props.labels.status}
            </th>
            <th className="px-3 py-3 print:hidden" scope="col">
              {props.labels.action}
            </th>
          </tr>
        </thead>
        <tbody>
          {props.sources.map((row, index) => (
            <tr className="border-t border-stone-200 text-text-primary" key={row.session_id}>
              <td className="px-3 py-3 text-text-muted">
                {(props.page - 1) * PAGE_SIZE + index + 1}
              </td>
              <td className="px-3 py-3 whitespace-nowrap font-medium">{row.tanggal}</td>
              <th className="px-3 py-3 font-semibold" scope="row">
                {row.class_name}
              </th>
              <td className="px-3 py-3">{row.teacher_name}</td>
              <td className="px-3 py-3 text-text-muted">{row.subject_name}</td>
              <td className="px-3 py-3 text-center">{formatNumber(row.total_hadir)}</td>
              <td className="px-3 py-3 text-center">{formatNumber(row.total_izin)}</td>
              <td className="px-3 py-3 text-center">{formatNumber(row.total_sakit)}</td>
              <td className="px-3 py-3 text-center font-semibold text-[#e55332]">
                {formatNumber(row.total_alpa)}
              </td>
              <td className="px-3 py-3 text-center font-semibold">{formatNumber(row.total_recorded)}</td>
              <td className="px-3 py-3">
                <RecapStatusBadge status={row.is_locked ? 'dikunci' : 'draft'} />
              </td>
              <td className="px-3 py-3 print:hidden">
                <button
                  className="rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-pine-deep transition hover:bg-pine-light"
                  onClick={() => {
                    props.onOpenPeriod(row);
                  }}
                  type="button"
                >
                  {props.labels.openPeriod}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RecapTable(props: {
  canManage: boolean;
  mode: RecapMode;
  students: StudentRecap[];
  classes: ClassRecapSummary[];
  staff: StaffRecap[];
  sources: TeacherAttendanceSession[];
  page: number;
  verifying: boolean;
  verifyingId?: number;
  verifyingKind?: 'student' | 'staff';
  onVerify: (kind: 'student' | 'staff', id: number) => void;
  onInspectStudent: (student: StudentRecap) => void;
  onOpenSourcePeriod: (session: TeacherAttendanceSession) => void;
  labels: {
    action: string;
    alpa: string;
    class: string;
    date: string;
    hadir: string;
    izin: string;
    name: string;
    nip: string;
    openPeriod: string;
    rate: string;
    recorded: string;
    sakit: string;
    staff: string;
    status: string;
    students: string;
    subject: string;
    teacher: string;
    terlambat: string;
    verify: string;
    verifying: string;
    workdays: string;
  };
}) {
  if (props.mode === 'sources') {
    return (
      <TeacherSourcesTable
        labels={{
          action: props.labels.action,
          alpa: props.labels.alpa,
          class: props.labels.class,
          date: props.labels.date,
          hadir: props.labels.hadir,
          izin: props.labels.izin,
          openPeriod: props.labels.openPeriod,
          recorded: props.labels.recorded,
          sakit: props.labels.sakit,
          status: props.labels.status,
          subject: props.labels.subject,
          teacher: props.labels.teacher,
        }}
        onOpenPeriod={props.onOpenSourcePeriod}
        page={props.page}
        sources={props.sources}
      />
    );
  }

  if (props.mode === 'classes') {
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead className="text-xs font-semibold text-text-muted">
            <tr>
              <th className="px-3 py-3" scope="col">
                No
              </th>
              <th className="px-3 py-3" scope="col">
                {props.labels.class}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.students}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.hadir}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.izin}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.sakit}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.alpa}
              </th>
              <th className="px-3 py-3" scope="col">
                {props.labels.rate}
              </th>
            </tr>
          </thead>
          <tbody>
            {props.classes.map((row, index) => (
              <tr className="border-t border-stone-200 text-text-primary" key={row.class_id}>
                <td className="px-3 py-3 text-text-muted">
                  {(props.page - 1) * PAGE_SIZE + index + 1}
                </td>
                <th className="px-3 py-3 font-semibold" scope="row">
                  {row.class_name}
                </th>
                <td className="px-3 py-3 text-center">{formatNumber(row.student_count)}</td>
                <td className="px-3 py-3 text-center">{formatNumber(row.total_hadir)}</td>
                <td className="px-3 py-3 text-center">{formatNumber(row.total_izin)}</td>
                <td className="px-3 py-3 text-center">{formatNumber(row.total_sakit)}</td>
                <td className="px-3 py-3 text-center font-semibold text-[#e55332]">
                  {formatNumber(row.total_alpa)}
                </td>
                <td className="px-3 py-3">
                  <RateCell rate={row.persentase_hadir} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (props.mode === 'staff') {
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
          <thead className="text-xs font-semibold text-text-muted">
            <tr>
              <th className="px-3 py-3" scope="col">
                No
              </th>
              <th className="px-3 py-3" scope="col">
                {props.labels.staff}
              </th>
              <th className="px-3 py-3" scope="col">
                {props.labels.nip}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.workdays}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.hadir}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.terlambat}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.izin}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.sakit}
              </th>
              <th className="px-3 py-3 text-center" scope="col">
                {props.labels.alpa}
              </th>
              <th className="px-3 py-3" scope="col">
                {props.labels.rate}
              </th>
              <th className="px-3 py-3" scope="col">
                {props.labels.status}
              </th>
              {props.canManage ? (
                <th className="px-3 py-3 print:hidden" scope="col">
                  {props.labels.action}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {props.staff.map((row, index) => (
              <tr className="border-t border-stone-200 text-text-primary" key={row.id}>
                <td className="px-3 py-3 text-text-muted">
                  {(props.page - 1) * PAGE_SIZE + index + 1}
                </td>
                <th className="px-3 py-3 font-semibold" scope="row">
                  {row.nama_pegawai}
                </th>
                <td className="px-3 py-3">{row.nip ?? '—'}</td>
                <td className="px-3 py-3 text-center">{formatNumber(row.total_hari_kerja)}</td>
                <td className="px-3 py-3 text-center">{formatNumber(row.total_hadir)}</td>
                <td className="px-3 py-3 text-center">{formatNumber(row.total_terlambat)}</td>
                <td className="px-3 py-3 text-center">{formatNumber(row.total_izin)}</td>
                <td className="px-3 py-3 text-center">{formatNumber(row.total_sakit)}</td>
                <td className="px-3 py-3 text-center font-semibold text-[#e55332]">
                  {formatNumber(row.total_alpa)}
                </td>
                <td className="px-3 py-3">
                  <RateCell rate={row.persentase_hadir} />
                </td>
                <td className="px-3 py-3">
                  <RecapStatusBadge status={row.status_kunci} />
                </td>
                {props.canManage ? (
                  <td className="px-3 py-3 print:hidden">
                    <VerifyButton
                      disabled={row.id <= 0 || row.status_kunci === 'dikunci' || props.verifying}
                      label={props.labels.verify}
                      loading={
                        props.verifying &&
                        props.verifyingId === row.id &&
                        props.verifyingKind === 'staff'
                      }
                      loadingLabel={props.labels.verifying}
                      onClick={() => {
                        props.onVerify('staff', row.id);
                      }}
                    />
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[920px] border-collapse text-left text-sm">
        <thead className="text-xs font-semibold text-text-muted">
          <tr>
            <th className="px-3 py-3" scope="col">
              No
            </th>
            <th className="px-3 py-3" scope="col">
              {props.labels.name}
            </th>
            <th className="px-3 py-3" scope="col">
              {props.labels.class}
            </th>
            <th className="px-3 py-3 text-center" scope="col">
              {props.labels.hadir}
            </th>
            <th className="px-3 py-3 text-center" scope="col">
              {props.labels.izin}
            </th>
            <th className="px-3 py-3 text-center" scope="col">
              {props.labels.sakit}
            </th>
            <th className="px-3 py-3 text-center" scope="col">
              {props.labels.alpa}
            </th>
            <th className="px-3 py-3" scope="col">
              {props.labels.rate}
            </th>
            <th className="px-3 py-3" scope="col">
              {props.labels.status}
            </th>
            <th className="px-3 py-3 print:hidden" scope="col">
              {props.labels.action}
            </th>
          </tr>
        </thead>
        <tbody>
          {props.students.map((row, index) => (
            <tr
              className="border-t border-stone-200 text-text-primary"
              key={`${row.student_id}-${row.class_id}`}
            >
              <td className="px-3 py-3 text-text-muted">
                {(props.page - 1) * PAGE_SIZE + index + 1}
              </td>
              <th className="px-3 py-3 font-semibold" scope="row">
                {row.student_name}
              </th>
              <td className="px-3 py-3">{row.class_name}</td>
              <td className="px-3 py-3 text-center">{formatNumber(row.total_hadir)}</td>
              <td className="px-3 py-3 text-center">{formatNumber(row.total_izin)}</td>
              <td className="px-3 py-3 text-center">{formatNumber(row.total_sakit)}</td>
              <td className="px-3 py-3 text-center font-semibold text-[#e55332]">
                {formatNumber(row.total_alpa)}
              </td>
              <td className="px-3 py-3">
                <RateCell rate={row.persentase_hadir} />
              </td>
              <td className="px-3 py-3">
                <RecapStatusBadge status={row.status_kunci} />
              </td>
              <td className="px-3 py-3 print:hidden">
                <div className="flex items-center gap-1">
                  <button
                    className="rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap text-pine-deep transition hover:bg-pine-light"
                    onClick={() => {
                      props.onInspectStudent(row);
                    }}
                    type="button"
                  >
                    Detail
                  </button>
                  {props.canManage ? (
                    <VerifyButton
                      disabled={row.id <= 0 || row.status_kunci === 'dikunci' || props.verifying}
                      label={props.labels.verify}
                      loading={
                        props.verifying &&
                        props.verifyingId === row.id &&
                        props.verifyingKind === 'student'
                      }
                      loadingLabel={props.labels.verifying}
                      onClick={() => {
                        props.onVerify('student', row.id);
                      }}
                    />
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StudentDailyModal(props: {
  student: StudentRecap | null;
  periodLabel: string;
  loading: boolean;
  items: StudentDailyAttendance[];
  onClose: () => void;
}) {
  if (props.student === null) {
    return null;
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) {
          props.onClose();
        }
      }}
    >
      <AlertDialogContent className="max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{props.student.student_name}</AlertDialogTitle>
          <AlertDialogDescription>
            Kelas {props.student.class_name} • {props.periodLabel}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="max-h-72 overflow-y-auto rounded-xl border border-stone-200">
          {props.loading ? (
            <div className="p-6 text-center text-sm text-text-muted">Memuat riwayat harian...</div>
          ) : null}
          {!props.loading && props.items.length === 0 ? (
            <div className="p-6 text-center text-sm text-text-muted">
              Belum ada catatan harian pada periode ini.
            </div>
          ) : null}
          {!props.loading && props.items.length > 0 ? (
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-stone-50 text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-3 py-2" scope="col">
                    Tanggal
                  </th>
                  <th className="px-3 py-2" scope="col">
                    Status
                  </th>
                  <th className="px-3 py-2" scope="col">
                    Keterangan
                  </th>
                </tr>
              </thead>
              <tbody>
                {props.items.map((item) => (
                  <tr className="border-t border-stone-200" key={item.tanggal}>
                    <td className="px-3 py-2 whitespace-nowrap font-medium">{item.tanggal}</td>
                    <td className="px-3 py-2 capitalize">{item.status}</td>
                    <td className="px-3 py-2 text-text-muted">{item.keterangan ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Tutup</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RecapConfirmation(props: {
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations('DisciplinePage');
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) {
          props.onCancel();
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{props.title}</AlertDialogTitle>
          <AlertDialogDescription>{props.message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('btn_cancel')}</AlertDialogCancel>
          <AlertDialogAction onClick={props.onConfirm}>{props.title}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RecapResults(props: {
  isPending: boolean;
  error: Error | null;
  isEmpty: boolean;
  emptyText: string;
  canShowGenerateHint: boolean;
  onRetry: () => Promise<void>;
  children: React.ReactNode;
}): React.ReactNode {
  const t = useTranslations('RecapPage');
  if (props.isPending) {
    return (
      <div className="flex min-h-44 items-center justify-center gap-3 text-sm text-text-muted">
        <span className="size-5 animate-spin rounded-full border-2 border-stone-200 border-t-pine-deep" />
        {t('loading')}
      </div>
    );
  }
  if (props.error !== null) {
    return (
      <div className="flex min-h-44 flex-col items-center justify-center gap-3 text-center">
        <MaterialIcon className="text-3xl text-rose-500" name="warning" />
        <p className="max-w-lg text-sm text-rose-800">
          {isUnauthorized(props.error) ? t('error_unauthorized') : t('error_load')}
        </p>
        {isUnauthorized(props.error) ? (
          <Link
            className="rounded-lg bg-pine-deep px-4 py-2 text-sm font-semibold text-white"
            href="/sign-in"
          >
            {t('btn_sign_in')}
          </Link>
        ) : (
          <button
            className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-pine-deep hover:bg-stone-50"
            onClick={props.onRetry}
            type="button"
          >
            {t('btn_retry')}
          </button>
        )}
      </div>
    );
  }
  if (props.isEmpty) {
    return (
      <div className="flex min-h-44 flex-col items-center justify-center gap-2 text-center">
        <MaterialIcon className="text-3xl text-text-muted" name="event_busy" />
        <p className="text-sm font-semibold text-pine-deep">
          {props.canShowGenerateHint ? props.emptyText : t('empty_search')}
        </p>
        {props.canShowGenerateHint ? (
          <p className="text-sm text-text-muted">{t('empty_generate_hint')}</p>
        ) : null}
      </div>
    );
  }
  return props.children;
}

export function RecapDashboard(props: { readOnly?: boolean }) {
  const t = useTranslations('RecapPage');
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<RecapMode>('students');
  const [bulan, setBulan] = useState(() => new Date().getMonth() + 1);
  const [tahun, setTahun] = useState(() => new Date().getFullYear());
  const [selectedClass, setSelectedClass] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null);
  const [dailyModal, setDailyModal] = useState<{
    student: StudentRecap | null;
    loading: boolean;
    items: StudentDailyAttendance[];
  }>({ items: [], loading: false, student: null });
  const [confirmation, setConfirmation] = useState<{
    title: string;
    message: string;
    confirm: () => void;
  } | null>(null);
  const [notice, setNotice] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const initialSyncAttempted = useRef(false);

  useEffect(() => {
    const timer = notice
      ? window.setTimeout(() => {
          setNotice(null);
        }, 4500)
      : undefined;

    return () => {
      window.clearTimeout(timer);
    };
  }, [notice]);

  const guard = async <T,>(request: Promise<T>): Promise<T> => {
    try {
      return await request;
    } catch (error) {
      if (isUnauthorized(error)) {
        void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
      }

      throw error;
    }
  };

  const studentQueryKey = ['recaps', 'students', bulan, tahun] as const;
  const staffQueryKey = ['recaps', 'staff', bulan, tahun] as const;

  const studentsQuery = useQuery({
    queryFn: async () => await guard(listStudentRecaps(bulan, tahun)),
    queryKey: studentQueryKey,
  });
  const staffQuery = useQuery({
    enabled: mode === 'staff',
    queryFn: async () => await guard(listStaffRecaps(bulan, tahun)),
    queryKey: staffQueryKey,
  });
  const sourcesQuery = useQuery({
    enabled: !props.readOnly,
    queryFn: async () => await guard(listTeacherAttendanceSessions()),
    queryKey: SOURCES_QUERY_KEY,
  });

  const syncTeachers = useMutation({
    mutationFn: async () => await guard(syncStudentRecaps()),
    onError: (error) => {
      setNotice({
        kind: 'error',
        text: isUnauthorized(error) ? t('error_unauthorized') : t('error_sync_teacher'),
      });
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['recaps', 'students'] });
      void queryClient.invalidateQueries({ queryKey: SOURCES_QUERY_KEY });
      if (result.total_synced >= 0 && initialSyncAttempted.current) {
        setNotice({
          kind: 'success',
          text: t('toast_synced_teacher', { count: result.total_synced }),
        });
      }
    },
  });

  // Automatically sync all teacher-recorded attendance when TU opens the recap workspace.
  useEffect(() => {
    if (props.readOnly || initialSyncAttempted.current) {
      return;
    }
    initialSyncAttempted.current = true;
    const syncInitial = async () => {
      try {
        await syncStudentRecaps();
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['recaps', 'students'] }),
          queryClient.invalidateQueries({ queryKey: SOURCES_QUERY_KEY }),
        ]);
      } catch {
        // Initial background sync errors are surfaced on the main queries or manual sync button.
      }
    };
    void syncInitial();
  }, [props.readOnly, queryClient]);

  const generate = useMutation({
    mutationFn: async (target: 'students' | 'staff') => {
      if (target === 'staff') {
        return await guard(generateStaffRecaps(bulan, tahun));
      }

      return await guard(generateStudentRecaps(bulan, tahun));
    },
    onError: (error) => {
      setNotice({
        kind: 'error',
        text: isUnauthorized(error) ? t('error_unauthorized') : t('error_generate'),
      });
    },
    onSuccess: (_data, target) => {
      void queryClient.invalidateQueries({
        queryKey: target === 'staff' ? staffQueryKey : studentQueryKey,
      });
      setNotice({ kind: 'success', text: t('toast_generated') });
    },
  });

  const verify = useMutation({
    mutationFn: async (input: { kind: 'student' | 'staff'; id: number }) =>
      await guard(
        input.kind === 'staff' ? verifyStaffRecap(input.id) : verifyStudentRecap(input.id),
      ),
    onError: (error) => {
      setNotice({
        kind: 'error',
        text: isUnauthorized(error) ? t('error_unauthorized') : t('error_verify'),
      });
    },
    onSuccess: (_data, input) => {
      void queryClient.invalidateQueries({
        queryKey: input.kind === 'staff' ? staffQueryKey : studentQueryKey,
      });
      setNotice({ kind: 'success', text: t('toast_verified') });
    },
  });

  const {
    activeCount,
    activePage,
    availablePeriods,
    canShowGenerateHint,
    classFilter,
    classOptions,
    filteredClasses,
    filteredSources,
    filteredStaff,
    filteredStudents,
    firstItem,
    lastItem,
    metrics,
    pageCount,
    selectedClassName,
    visibleClasses,
    visibleSources,
    visibleStaff,
    visibleStudents,
  } = buildDashboardViewData({
    allClassesLabel: t('filter_all_classes'),
    mode,
    page,
    search,
    selectedClass,
    sourceRows: sourcesQuery.data ?? [],
    staffRows: staffQuery.data ?? [],
    studentRows: studentsQuery.data ?? [],
    t,
  });

  const activeQuery = {
    classes: {
      error: studentsQuery.error,
      isPending: studentsQuery.isPending,
      refetch: async () => await studentsQuery.refetch(),
    },
    sources: {
      error: sourcesQuery.error,
      isPending: sourcesQuery.isPending,
      refetch: async () => await sourcesQuery.refetch(),
    },
    staff: {
      error: staffQuery.error,
      isPending: staffQuery.isPending,
      refetch: async () => await staffQuery.refetch(),
    },
    students: {
      error: studentsQuery.error,
      isPending: studentsQuery.isPending,
      refetch: async () => await studentsQuery.refetch(),
    },
  }[mode];

  const periodLabel = formatPeriodLabel(bulan, tahun);
  const generating = generate.isPending;

  const handleGenerate = () => {
    setConfirmation({
      title: t('btn_generate'),
      message: t('confirm_generate', { month: bulan, year: tahun }),
      confirm: () => {
        setNotice(null);
        generate.mutate(mode === 'staff' ? 'staff' : 'students');
      },
    });
  };

  const handleVerify = (kind: 'student' | 'staff', id: number) => {
    setConfirmation({
      title: t('btn_verify'),
      message: t('confirm_verify'),
      confirm: () => {
        setNotice(null);
        verify.mutate({ kind, id });
      },
    });
  };

  const handleInspectStudent = async (student: StudentRecap) => {
    setDailyModal({ items: [], loading: true, student });
    try {
      const items = await guard(listStudentDailyAttendances(student.student_id, bulan, tahun));
      setDailyModal({ items, loading: false, student });
    } catch {
      setDailyModal({ items: [], loading: false, student });
    }
  };

  const handleExport = async (kind: 'excel' | 'pdf') => {
    if (activeCount === 0) {
      setNotice({ kind: 'error', text: t('empty_export') });
      return;
    }

    setExporting(kind);
    try {
      const payload = {
        classLabel: selectedClassName,
        classes: filteredClasses,
        mode,
        periodLabel,
        sources: filteredSources,
        staff: filteredStaff,
        students: filteredStudents,
      };
      if (kind === 'excel') {
        await exportRecapToExcel(payload);
        setNotice({ kind: 'success', text: t('toast_exported_excel') });
      } else {
        await exportRecapToPdf(payload);
        setNotice({ kind: 'success', text: t('toast_exported_pdf') });
      }
    } catch {
      setNotice({ kind: 'error', text: t('error_export') });
    } finally {
      setExporting(null);
    }
  };

  const searchLabel = {
    classes: t('filter_search_class'),
    sources: t('filter_search_sources'),
    staff: t('filter_search_staff'),
    students: t('filter_search_student'),
  }[mode];

  return (
    <section className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 pb-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-pine-deep sm:text-3xl">
            Rekap absensi
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {mode === 'staff' ? t('tab_staff') : selectedClassName}, {periodLabel}
          </p>
        </div>
        <ExportHeaderActions
          disabled={exporting !== null || activeQuery.isPending}
          exporting={exporting}
          labels={{
            excel: t('btn_export_excel'),
            excelBusy: t('exporting_excel'),
            pdf: t('btn_export_pdf'),
            pdfBusy: t('exporting_pdf'),
            print: t('btn_print'),
          }}
          onExport={(kind) => {
            void handleExport(kind);
          }}
        />
      </header>

      <RecapModeTabs
        labels={{
          classes: t('tab_classes'),
          sources: t('tab_sources'),
          staff: t('tab_staff'),
          students: t('tab_students'),
        }}
        mode={mode}
        onSelect={(value) => {
          setMode(value);
          setPage(1);
          setSearch('');
        }}
        readOnly={props.readOnly}
      />

      <RecapPeriodFilter
        btnGenerateLabel={t('btn_generate')}
        btnSyncLabel={mode === 'staff' ? undefined : t('btn_sync_teacher')}
        bulan={bulan}
        classFilter={classFilter}
        classFilterDisabled={mode === 'staff'}
        classSearch={search}
        classes={classOptions}
        filterAllClassesLabel={t('filter_all_classes')}
        filterClassLabel={t('filter_class')}
        filterMonthLabel={t('filter_month')}
        filterSearchLabel={searchLabel}
        filterYearLabel={t('filter_year')}
        generateDisabled={activeQuery.isPending || verify.isPending}
        generating={generating}
        generatingLabel={t('generating')}
        onBulanChange={(value) => {
          setBulan(value);
          setPage(1);
          setNotice(null);
        }}
        onClassChange={(value) => {
          setSelectedClass(value);
          setPage(1);
        }}
        onClassSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        onGenerate={handleGenerate}
        onSync={
          mode === 'staff' || props.readOnly
            ? undefined
            : () => {
                setNotice(null);
                syncTeachers.mutate();
              }
        }
        onTahunChange={(value) => {
          setTahun(value);
          setPage(1);
          setNotice(null);
        }}
        showGenerate={!props.readOnly}
        syncing={syncTeachers.isPending}
        syncingLabel={t('syncing_teacher')}
        tahun={tahun}
      />

      {props.readOnly || mode === 'staff' ? null : (
        <AvailablePeriodsBar
          availablePeriods={availablePeriods}
          bulan={bulan}
          label={t('available_periods_label')}
          onSelect={(nextBulan, nextTahun) => {
            setBulan(nextBulan);
            setTahun(nextTahun);
            setPage(1);
            if (mode === 'sources') {
              setMode('students');
            }
          }}
          tahun={tahun}
        />
      )}

      {confirmation && (
        <RecapConfirmation
          title={confirmation.title}
          message={confirmation.message}
          onCancel={() => {
            setConfirmation(null);
          }}
          onConfirm={() => {
            setConfirmation(null);
            confirmation.confirm();
          }}
        />
      )}

      <StudentDailyModal
        items={dailyModal.items}
        loading={dailyModal.loading}
        onClose={() => {
          setDailyModal({ items: [], loading: false, student: null });
        }}
        periodLabel={periodLabel}
        student={dailyModal.student}
      />

      <RecapNoticeBanner notice={notice} />

      <RecapMetricCards metrics={metrics} />

      <section className="rounded-2xl border border-stone-200 bg-white p-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-pine-deep">
            {
              {
                classes: 'Rekap kehadiran per kelas',
                sources: 'Daftar sesi absensi dari guru',
                staff: 'Rekap kehadiran pegawai',
                students: 'Rekap kehadiran per siswa',
              }[mode]
            }
          </h2>
          {mode !== 'staff' && (
            <div className="flex items-center gap-3 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[#2fa36b]" /> H {t('col_hadir')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[#f5b82e]" /> I {t('col_izin')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-blue-500" /> S {t('col_sakit')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[#f05a35]" /> A {t('col_alpa')}
              </span>
            </div>
          )}
        </div>

        <RecapResults
          canShowGenerateHint={canShowGenerateHint}
          emptyText={mode === 'sources' ? t('empty_sources') : t('empty_state')}
          error={activeQuery.error}
          isEmpty={activeCount === 0}
          isPending={activeQuery.isPending}
          onRetry={async () => {
            await activeQuery.refetch();
          }}
        >
          <RecapTable
            canManage={!props.readOnly}
            classes={visibleClasses}
            labels={{
              action: t('col_action'),
              alpa: t('col_alpa'),
              class: t('col_class'),
              date: t('col_date'),
              hadir: t('col_hadir'),
              izin: t('col_izin'),
              name: t('col_name'),
              nip: t('col_nip'),
              openPeriod: t('btn_open_period'),
              rate: t('col_rate'),
              recorded: t('col_recorded'),
              sakit: t('col_sakit'),
              staff: t('col_staff'),
              status: t('col_status'),
              students: t('col_students'),
              subject: t('col_subject'),
              teacher: t('col_teacher'),
              terlambat: t('col_terlambat'),
              verify: t('btn_verify'),
              verifying: t('verifying'),
              workdays: t('col_workdays'),
            }}
            mode={mode}
            onInspectStudent={(student) => {
              void handleInspectStudent(student);
            }}
            onOpenSourcePeriod={(session) => {
              setBulan(session.bulan);
              setTahun(session.tahun);
              setSelectedClass(session.class_id);
              setMode('students');
              setPage(1);
            }}
            onVerify={handleVerify}
            page={activePage}
            sources={visibleSources}
            staff={visibleStaff}
            students={visibleStudents}
            verifying={verify.isPending}
            verifyingId={verify.variables?.id}
            verifyingKind={verify.variables?.kind}
          />
          <RecapPagination
            activePage={activePage}
            onPageChange={setPage}
            pageCount={pageCount}
            summaryText={t('results_count', {
              from: firstItem,
              to: lastItem,
              total: activeCount,
            })}
          />
        </RecapResults>
      </section>
    </section>
  );
}
