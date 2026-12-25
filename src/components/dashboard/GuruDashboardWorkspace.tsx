'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import {
  attendanceNotes,
  classAttendanceState,
  filterHomeroomStudents,
  kpiCaption,
  kpiValue,
  parseHomeroomFilter,
  schoolDate,
  semesterLabel,
  shortName,
  shortSpStatus,
  summarizeHomeroomRecaps,
  whatsappNumber,
} from '@/components/dashboard/guruDashboardData';
import type { HomeroomFilter, HomeroomTotals } from '@/components/dashboard/guruDashboardData';
import { Link } from '@/libs/I18nNavigation';
import { fetchWatchlist } from '@/services/disciplineApi';
import type { WatchlistStudentRecord } from '@/services/disciplineApi';
import { getClasses, getHomeroomStudents } from '@/services/presensiApi';
import type { ClassRecord, HomeroomStudent } from '@/services/presensiApi';
import { listStudentRecaps } from '@/services/recapApi';
import type { StudentRecap } from '@/types/recap';

const CARD_SHADOW = 'shadow-sm';

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}

function formatShortDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) {
    return value;
  }
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(year, month - 1, day),
  );
}

function studentAvatarTone(points: number) {
  if (points >= 30) {
    return 'bg-error-container text-on-error-container';
  }
  if (points > 0) {
    return 'bg-amber-surface text-amber-dark';
  }
  return 'bg-pine-light text-pine-deep';
}

function pendingLabel(recap?: StudentRecap) {
  if (recap === undefined) {
    return '—';
  }
  if (recap.total_belum_tercatat > 0) {
    return `${recap.total_belum_tercatat} sesi`;
  }
  return 'Lengkap';
}

function StatusChips(props: { recap?: StudentRecap }) {
  const { recap } = props;
  if (recap === undefined) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-3 py-1 font-caption text-[12px] font-medium text-text-muted">
        Belum ada rekap
      </span>
    );
  }
  const chips = [
    { count: recap.total_hadir, icon: 'check', label: 'Hadir', tone: 'bg-status-present' },
    { count: recap.total_sakit, icon: 'add', label: 'Sakit', tone: 'bg-status-sick' },
    { count: recap.total_izin, icon: 'add', label: 'Izin', tone: 'bg-status-permission' },
    { count: recap.total_alpa, icon: 'priority_high', label: 'Alpa', tone: 'bg-status-absent' },
  ].filter((chip) => chip.count > 0);

  if (chips.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-3 py-1 font-caption text-[12px] font-medium text-text-muted">
        Belum diabsen
      </span>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((chip) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-caption text-[12px] font-semibold whitespace-nowrap text-text-primary ${chip.tone}`}
          key={chip.label}
        >
          <MasterIcon className="text-[13px]" name={chip.icon} />
          {chip.label} {chip.count}
        </span>
      ))}
    </div>
  );
}

function PointsCell(props: { pending: boolean; error: boolean; item?: WatchlistStudentRecord }) {
  if (props.pending) {
    return <span className="font-caption text-[12px] text-text-muted">…</span>;
  }
  if (props.error) {
    return <span className="font-caption text-[12px] text-text-muted">—</span>;
  }
  const points = props.item?.total_points ?? 0;
  if (points === 0) {
    return (
      <span className="font-caption text-[12px] font-medium text-text-muted tabular-nums">
        0 Poin (Disiplin)
      </span>
    );
  }
  const tone =
    points >= 30
      ? 'bg-error-container text-on-error-container'
      : 'bg-amber-surface text-amber-dark';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-caption text-[12px] font-semibold tabular-nums ${tone}`}
      title={props.item?.status_sp}
    >
      <MasterIcon className="text-[13px]" name="priority_high" />
      {points} Poin ({shortSpStatus(props.item?.status_sp)})
    </span>
  );
}

function ErrorNotice(props: { message: string; onRetry: () => void }) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-error/20 bg-error-container/35 px-4 py-3 font-caption text-[12px] text-on-error-container"
      role="alert"
    >
      <span>{props.message}</span>
      <button
        className="font-semibold underline underline-offset-2 hover:text-error focus-visible:outline-none"
        onClick={props.onRetry}
        type="button"
      >
        Coba lagi
      </button>
    </div>
  );
}

function HeroSection(props: {
  displayName: string;
  school?: string | null;
  period?: string | null;
  dateLabel: string;
  className?: string;
}) {
  const subtitle = [
    props.className
      ? `Wali Kelas ${props.className} (${props.period ?? 'tahun ajaran aktif'})`
      : 'Portal Guru & Wali Kelas',
    props.school,
  ]
    .filter((part) => part !== null && part !== undefined && part !== '')
    .join(' • ');

  return (
    <section className="relative w-full pb-space-xl">
      <div className="flex flex-col justify-between gap-space-lg xl:flex-row xl:items-end">
        <div className="flex max-w-3xl flex-col gap-space-xs">
          <div className="flex flex-wrap items-center gap-space-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-pine-deep/10 bg-pine-light px-3 py-1 font-caption text-caption font-semibold text-pine-deep">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pine-deep" />
              {props.dateLabel} • {semesterLabel(props.period)} Aktif
            </span>
            {props.school ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-gold/30 bg-amber-surface px-3 py-1 font-caption text-caption font-semibold text-amber-dark">
                <MasterIcon className="text-[14px]" name="school" />
                {props.school}
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 font-headline-lg text-[32px] leading-[1.15] font-extrabold tracking-tight text-text-primary sm:text-[36px]">
            Selamat Datang, {props.displayName}
          </h1>
          <p className="mt-1 font-body-md text-[15px] leading-relaxed text-text-muted">{subtitle}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-space-sm sm:flex-nowrap">
          <Link
            className="group flex min-h-[44px] items-center gap-2 rounded-xl border border-border-control bg-surface-card px-space-md py-2.5 font-label-md text-[13px] font-semibold whitespace-nowrap text-pine-deep shadow-sm transition-all hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-pine-deep/30 focus-visible:outline-none active:scale-[0.98]"
            href="/dashboard/presensi/histori"
          >
            <MasterIcon
              className="text-[18px] text-text-muted transition-colors group-hover:text-pine-deep"
              name="print"
            />
            Cetak Rekap Bulanan{props.className ? ` Kelas ${props.className}` : ''}
          </Link>
          <Link
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-pine-deep px-space-lg py-2.5 font-label-md text-[13px] font-semibold whitespace-nowrap text-on-primary shadow-sm transition-all hover:bg-pine-hover hover:shadow-md focus-visible:ring-2 focus-visible:ring-amber-gold/60 focus-visible:outline-none active:scale-[0.98]"
            href="/dashboard/presensi"
          >
            <MasterIcon className="text-[18px] text-amber-gold" name="fact_check" />
            + Mulai Input Absensi Kelas Hari Ini
          </Link>
        </div>
      </div>
    </section>
  );
}

function KpiCards(props: {
  studentCount: number;
  homeroomPending: boolean;
  recapsPending: boolean;
  recapsError: boolean;
  recapsCount: number;
  recapsLocked: boolean;
  totals: HomeroomTotals;
  notes: string[];
  watchPending: boolean;
  watchError: boolean;
  watchItems: WatchlistStudentRecord[];
}) {
  const recapsState = { pending: props.recapsPending, error: props.recapsError };
  const pendingLabelText = kpiValue({
    pending: props.homeroomPending || props.recapsPending,
    error: props.recapsError,
    value: props.totals.incompleteStudents,
  });
  const recapNote =
    props.recapsCount === 0
      ? 'Belum ada rekap bulan ini'
      : `${props.recapsLocked ? 'Rekap bulan ini telah dikunci' : 'Rekap bulan ini masih draft'} • ${props.totals.belum} catatan`;
  const sickText =
    props.notes.length > 0
      ? props.notes.join(' • ')
      : 'Tidak ada catatan sakit atau izin';
  const watchText =
    props.watchItems.length === 0
      ? 'Tidak ada catatan pelanggaran'
      : props.watchItems
          .slice(0, 2)
          .map(
            (item) =>
              `${shortName(item.student_name)} (${item.total_points} Poin ${shortSpStatus(item.status_sp)})`,
          )
          .join(' • ');

  return (
    <section className="mb-space-2xl grid grid-cols-1 gap-space-md sm:grid-cols-2 xl:grid-cols-4">
      <div
        className={`group relative flex min-h-[164px] flex-col justify-between overflow-hidden rounded-2xl border border-pine-hover bg-pine-deep p-space-lg text-on-primary ${CARD_SHADOW}`}
      >
        <div className="pointer-events-none absolute -right-6 -bottom-6 h-28 w-28 rounded-full bg-pine-hover/70 transition-transform duration-300 group-hover:scale-110" />
        <div className="z-10 flex items-center justify-between">
          <span className="font-eyebrow text-[11px] font-semibold tracking-wider text-primary-fixed-dim uppercase">
            Kehadiran Bulan Ini
          </span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pine-hover text-amber-gold">
            <MasterIcon className="text-[18px]" name="how_to_reg" />
          </span>
        </div>
        <div className="z-10 mt-space-md">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-headline-lg text-[34px] leading-none font-extrabold text-on-primary tabular-nums">
              {kpiValue({ ...recapsState, value: `${props.totals.rate}%` })}
            </span>
            <span className="font-caption text-[12px] font-medium whitespace-nowrap text-primary-fixed-dim">
              / 100% Target
            </span>
          </div>
          <p className="mt-2.5 flex items-center gap-1.5 font-caption text-[12px] text-surface-container-high">
            <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-status-present" />
            {kpiCaption({
              ...recapsState,
              pendingText: 'Memuat rekap bulan ini…',
              errorText: 'Rekap bulan ini belum dapat dimuat',
              value: `${props.totals.hadir} Hadir dari ${props.totals.scheduled} kesempatan • ${props.studentCount} Siswa`,
            })}
          </p>
        </div>
      </div>

      <div
        className={`flex min-h-[164px] flex-col justify-between rounded-2xl border border-border-subtle/80 bg-surface-card p-space-lg ${CARD_SHADOW}`}
      >
        <div className="flex items-center justify-between">
          <span className="font-eyebrow text-[11px] font-semibold tracking-wider text-text-muted uppercase">
            Siswa Belum Diabsen
          </span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pine-light text-pine-deep">
            <MasterIcon className="text-[18px]" name="task_alt" />
          </span>
        </div>
        <div className="mt-space-md">
          <div className="flex items-baseline gap-2">
            <span className="font-headline-lg text-[34px] leading-none font-extrabold text-pine-deep tabular-nums">
              {pendingLabelText}
            </span>
            <span className="font-caption text-[12px] font-medium text-text-muted">
              Siswa Tertunda
            </span>
          </div>
          <p className="mt-2.5 flex items-center gap-1.5 font-caption text-[12px] font-medium text-pine-deep">
            <MasterIcon className="shrink-0 text-[15px] text-pine-deep" name="verified" />
            <span>{recapNote}</span>
          </p>
        </div>
      </div>

      <div
        className={`flex min-h-[164px] flex-col justify-between rounded-2xl border border-border-subtle/80 bg-surface-card p-space-lg ${CARD_SHADOW}`}
      >
        <div className="flex items-center justify-between">
          <span className="font-eyebrow text-[11px] font-semibold tracking-wider text-text-muted uppercase">
            Catatan Izin &amp; Sakit
          </span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-amber-dark">
            <MasterIcon className="text-[18px]" name="medical_services" />
          </span>
        </div>
        <div className="mt-space-md">
          <div className="flex items-baseline gap-2">
            <span className="font-headline-lg text-[34px] leading-none font-extrabold text-text-primary tabular-nums">
              {kpiValue({ ...recapsState, value: props.totals.sakit + props.totals.izin })}
            </span>
            <span className="font-caption text-[12px] font-medium text-text-muted">
              Siswa Sakit &amp; Izin
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5">
            <span className="h-2 w-2 shrink-0 rounded-full bg-status-sick" />
            <span className="font-caption text-[12px] leading-snug font-medium text-text-primary">
              {kpiCaption({
                ...recapsState,
                pendingText: 'Memuat catatan…',
                errorText: 'Rekap bulan ini belum dapat dimuat',
                value: sickText,
              })}
            </span>
          </div>
        </div>
      </div>

      <div
        className={`flex min-h-[164px] flex-col justify-between rounded-2xl border border-amber-gold/40 bg-amber-surface p-space-lg ${CARD_SHADOW}`}
      >
        <div className="flex items-center justify-between">
          <span className="font-eyebrow text-[11px] font-bold tracking-wider text-amber-dark uppercase">
            Pantauan Perilaku &amp; Poin
          </span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-gold/30 text-amber-dark">
            <MasterIcon className="text-[18px]" name="warning" />
          </span>
        </div>
        <div className="mt-space-md">
          <div className="flex items-baseline gap-2">
            <span className="font-headline-lg text-[34px] leading-none font-extrabold text-amber-dark tabular-nums">
              {kpiValue({
                pending: props.watchPending,
                error: props.watchError,
                value: props.watchItems.length,
              })}
            </span>
            <span className="font-caption text-[12px] font-semibold text-amber-dark">
              Siswa Butuh Evaluasi
            </span>
          </div>
          <p className="mt-2.5 font-caption text-[12px] leading-snug text-amber-dark">
            {kpiCaption({
              pending: props.watchPending,
              error: props.watchError,
              pendingText: 'Memuat pantauan…',
              errorText: 'Pantauan belum dapat dimuat',
              value: watchText,
            })}
          </p>
        </div>
      </div>
    </section>
  );
}

function markerFor(state: ReturnType<typeof classAttendanceState>, belum: number) {
  if (state === 'needs') {
    return {
      icon: 'timelapse',
      tone: 'bg-amber-gold/45 text-pine-deep',
      label: `${belum} Belum Tercatat`,
    };
  }
  if (state === 'complete') {
    return {
      icon: 'check_circle',
      tone: 'bg-status-present text-text-primary',
      label: 'Rekap Lengkap',
    };
  }
  return {
    icon: 'schedule',
    tone: 'bg-surface-container text-text-muted',
    label: 'Belum Ada Sesi',
  };
}

function roleToneFor(isHomeroom: boolean, needsAttendance: boolean) {
  if (!isHomeroom) {
    return 'bg-surface-variant text-text-primary';
  }
  return needsAttendance
    ? 'bg-surface-card text-pine-deep shadow-sm'
    : 'bg-pine-deep text-on-primary';
}

function ClassRow(props: {
  classItem: ClassRecord;
  classRecaps: StudentRecap[];
  isHomeroom: boolean;
}) {
  const classTotals = summarizeHomeroomRecaps(props.classRecaps);
  const state = classAttendanceState(classTotals.scheduled, classTotals.belum);
  const needsAttendance = state === 'needs';
  const complete = state === 'complete';
  const marker = markerFor(state, classTotals.belum);
  const roleTone = roleToneFor(props.isHomeroom, needsAttendance);
  const attendanceText =
    classTotals.scheduled > 0
      ? ` • ${classTotals.hadir}/${classTotals.scheduled} hadir (${classTotals.rate}%)`
      : ' • Belum ada sesi absensi bulan ini';

  return (
    <div
      className={`relative flex flex-col justify-between gap-space-md rounded-xl border p-space-md transition-all sm:flex-row sm:items-center ${
        needsAttendance
          ? 'border-pine-deep/15 bg-pine-light'
          : 'border-border-subtle/50 bg-surface-container-low hover:bg-surface-container'
      }`}
    >
      {needsAttendance ? (
        <div className="absolute top-0 bottom-0 left-0 w-1.5 rounded-l-xl bg-pine-deep" />
      ) : null}
      <div className="flex min-w-0 items-start gap-space-md pl-1.5 sm:items-center">
        <div
          className={`min-w-[116px] shrink-0 rounded-lg px-3 py-2 text-center shadow-sm ${
            needsAttendance
              ? 'bg-pine-deep text-amber-gold'
              : 'border border-border-subtle/60 bg-surface-card text-pine-deep'
          }`}
        >
          <span className="block font-label-md text-[15px] leading-tight font-bold whitespace-nowrap tabular-nums">
            {props.classItem.nama_kelas}
          </span>
          <span
            className={`mt-0.5 block font-caption text-[11px] ${
              needsAttendance ? 'text-surface-container-high' : 'text-text-muted'
            }`}
          >
            Tingkat {props.classItem.tingkat}
          </span>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`font-label-md text-[15px] font-bold ${
                needsAttendance ? 'text-pine-deep' : 'text-text-primary'
              }`}
            >
              Kelas {props.classItem.nama_kelas}
            </h3>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 font-caption text-[11px] font-semibold whitespace-nowrap ${roleTone}`}
            >
              {props.isHomeroom ? 'Wali Kelas' : 'Pengampu'}
            </span>
          </div>
          <p
            className={`mt-1 font-caption text-[12px] ${
              needsAttendance ? 'text-pine-deep/80' : 'text-text-muted'
            }`}
          >
            {props.classItem.wali_kelas
              ? `Wali Kelas: ${props.classItem.wali_kelas}`
              : 'Belum ada wali kelas'}
            {attendanceText}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-space-sm self-end sm:self-center">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-caption text-[12px] font-semibold whitespace-nowrap ${marker.tone}`}
        >
          <MasterIcon className="text-[14px]" name={marker.icon} />
          {marker.label}
        </span>
        <Link
          className={
            needsAttendance
              ? 'flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-gold px-4 py-2 font-label-md text-[13px] font-bold whitespace-nowrap text-pine-deep shadow-sm transition-all hover:bg-amber-hover focus-visible:ring-2 focus-visible:ring-amber-gold/60 focus-visible:outline-none active:scale-[0.98]'
              : 'flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border-control bg-surface-card px-3.5 py-2 font-label-md text-[13px] font-semibold whitespace-nowrap text-pine-deep shadow-sm transition-all hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-pine-deep/30 focus-visible:outline-none active:scale-[0.98]'
          }
          href={
            needsAttendance || !complete ? '/dashboard/presensi' : '/dashboard/presensi/histori'
          }
        >
          <MasterIcon
            className="text-[16px]"
            name={needsAttendance || !complete ? 'edit_calendar' : 'summarize'}
          />
          {needsAttendance || !complete ? 'Buka Lembar Absen' : 'Lihat Rekap'}
        </Link>
      </div>
    </div>
  );
}

function AssignedClassesSection(props: {
  pending: boolean;
  error: boolean;
  classes: ClassRecord[];
  allRecaps: StudentRecap[];
  homeroomClassIds: Set<number>;
  displayName: string;
  onRetry: () => void;
}) {
  return (
    <section
      className={`rounded-2xl border border-border-subtle/80 bg-surface-card p-space-xl ${CARD_SHADOW}`}
    >
      <div className="mb-space-lg flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-space-sm">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pine-light text-pine-deep">
            <MasterIcon className="text-[20px]" name="schedule" />
          </span>
          <h2 className="font-headline-sm text-[20px] font-bold tracking-tight text-pine-deep sm:text-[22px]">
            Kelas yang Diampu
          </h2>
        </div>
        <span className="rounded-full border border-border-subtle/60 bg-surface-container-low px-3 py-1 font-caption text-[12px] font-semibold whitespace-nowrap text-text-muted tabular-nums">
          {props.pending ? 'Memuat kelas…' : `${props.classes.length} Kelas Diampu`}
        </span>
      </div>

      {props.error ? (
        <ErrorNotice message="Kelas yang diampu belum dapat dimuat." onRetry={props.onRetry} />
      ) : null}
      {props.pending ? (
        <div className="flex items-center gap-2 rounded-xl border border-border-subtle/50 bg-surface-container-low p-4 font-caption text-[12px] text-text-muted">
          <MasterIcon className="animate-spin text-[18px]" name="progress_activity" />
          Memuat kelas yang diampu…
        </div>
      ) : null}
      {!props.pending && !props.error && props.classes.length === 0 ? (
        <p className="rounded-xl border border-border-subtle/50 bg-surface-container-low p-4 font-caption text-[12px] text-text-muted">
          Belum ada kelas yang ditugaskan pada tahun ajaran aktif.
        </p>
      ) : null}

      <div className="flex flex-col gap-space-md">
        {props.classes.map((classItem) => (
          <ClassRow
            classItem={classItem}
            classRecaps={props.allRecaps.filter((recap) => recap.class_id === classItem.id)}
            isHomeroom={
              props.homeroomClassIds.has(classItem.id) ||
              (classItem.wali_kelas !== null && classItem.wali_kelas === props.displayName)
            }
            key={classItem.id}
          />
        ))}
      </div>
    </section>
  );
}

function RosterRow(props: {
  student: HomeroomStudent;
  recap?: StudentRecap;
  recapsError: boolean;
  watchPending: boolean;
  watchError: boolean;
  watchItem?: WatchlistStudentRecord;
}) {
  const points = props.watchItem?.total_points ?? 0;
  return (
    <tr className="transition-colors hover:bg-surface-container-low/70">
      <td aria-label="Siswa" className="px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${studentAvatarTone(points)}`}
          >
            {initialsOf(props.student.nama)}
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-bold text-text-primary">{props.student.nama}</span>
            <span className="font-caption text-[11px] text-text-muted tabular-nums">
              NISN: {props.student.nisn ?? '—'} • NIS {props.student.nis ?? '—'}
            </span>
          </div>
        </div>
      </td>
      <td className="px-4 py-3.5">
        <StatusChips recap={props.recapsError ? undefined : props.recap} />
      </td>
      <td className="px-4 py-3.5 font-caption text-[12px] whitespace-nowrap text-text-muted tabular-nums">
        {pendingLabel(props.recap)}
      </td>
      <td className="px-4 py-3.5">
        <PointsCell
          error={props.watchError}
          item={props.watchItem}
          pending={props.watchPending}
        />
      </td>
      <td className="px-4 py-3.5 text-right">
        <div className="flex items-center justify-end gap-1">
          <Link
            aria-label={`Catat presensi ${props.student.nama}`}
            className="rounded-lg p-1.5 text-text-muted transition-all hover:bg-pine-light hover:text-pine-deep focus-visible:ring-2 focus-visible:ring-pine-deep/30 focus-visible:outline-none active:scale-[0.96]"
            href="/dashboard/presensi"
            title="Catat presensi"
          >
            <MasterIcon className="text-[18px]" name="checklist" />
          </Link>
          <Link
            aria-label={`Lihat data ${props.student.nama}`}
            className="rounded-lg p-1.5 text-text-muted transition-all hover:bg-pine-light hover:text-pine-deep focus-visible:ring-2 focus-visible:ring-pine-deep/30 focus-visible:outline-none active:scale-[0.96]"
            href="/dashboard/siswa-kelas"
            title="Lihat data siswa"
          >
            <MasterIcon className="text-[18px]" name="open_in_new" />
          </Link>
        </div>
      </td>
    </tr>
  );
}

function RosterBody(props: {
  homeroomPending: boolean;
  homeroomError: boolean;
  students: HomeroomStudent[];
  visibleStudents: HomeroomStudent[];
  recaps: StudentRecap[];
  recapsError: boolean;
  watchByStudent: Map<number, WatchlistStudentRecord>;
  watchPending: boolean;
  watchError: boolean;
  onRetry: () => void;
}) {
  if (props.homeroomPending) {
    return (
      <tr>
        <td className="px-4 py-6 text-center font-caption text-[12px] text-text-muted" colSpan={5}>
          <MasterIcon className="mr-1 align-middle text-[18px]" name="progress_activity" />
          Memuat data siswa…
        </td>
      </tr>
    );
  }
  if (props.homeroomError) {
    return (
      <tr>
        <td
          className="px-4 py-6 text-center font-caption text-[12px] text-on-error-container"
          colSpan={5}
        >
          <span className="mr-2">Daftar siswa belum dapat dimuat.</span>
          <button
            className="font-semibold underline underline-offset-2"
            onClick={props.onRetry}
            type="button"
          >
            Coba lagi
          </button>
        </td>
      </tr>
    );
  }
  if (props.students.length === 0) {
    return (
      <tr>
        <td className="px-4 py-6 text-center font-caption text-[12px] text-text-muted" colSpan={5}>
          Belum ada siswa aktif di kelas perwalian Anda.
        </td>
      </tr>
    );
  }
  if (props.visibleStudents.length === 0) {
    return (
      <tr>
        <td className="px-4 py-6 text-center font-caption text-[12px] text-text-muted" colSpan={5}>
          Tidak ada siswa yang cocok dengan pencarian atau filter.
        </td>
      </tr>
    );
  }
  return (
    <>
      {props.visibleStudents.map((student) => (
        <RosterRow
          key={student.id}
          recap={props.recaps.find((item) => item.student_id === student.id)}
          recapsError={props.recapsError}
          student={student}
          watchError={props.watchError}
          watchItem={props.watchByStudent.get(student.id)}
          watchPending={props.watchPending}
        />
      ))}
    </>
  );
}

function RosterSection(props: {
  className?: string;
  homeroomPending: boolean;
  homeroomError: boolean;
  students: HomeroomStudent[];
  visibleStudents: HomeroomStudent[];
  allVisibleCount: number;
  recaps: StudentRecap[];
  recapsError: boolean;
  watchByStudent: Map<number, WatchlistStudentRecord>;
  watchPending: boolean;
  watchError: boolean;
  search: string;
  filter: HomeroomFilter;
  onSearch: (value: string) => void;
  onFilter: (value: string) => void;
  onRecapsRetry: () => void;
  onRosterRetry: () => void;
}) {
  let subtitle = `Menampilkan ${props.visibleStudents.length} siswa aktif dari total ${props.students.length} siswa kelas perwalian`;
  if (props.homeroomPending) {
    subtitle = 'Memuat daftar siswa…';
  } else if (props.homeroomError) {
    subtitle = 'Daftar siswa belum dapat dimuat';
  }

  return (
    <section
      className={`flex flex-col rounded-2xl border border-border-subtle/80 bg-surface-card p-space-xl ${CARD_SHADOW}`}
    >
      <div className="mb-space-lg flex flex-col justify-between gap-space-md md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-space-sm">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pine-light text-pine-deep">
              <MasterIcon className="text-[20px]" name="groups" />
            </span>
            <div>
              <h2 className="font-headline-sm text-[20px] font-bold tracking-tight text-pine-deep sm:text-[22px]">
                Daftar Siswa Perwalian{props.className ? ` Kelas ${props.className}` : ''}
              </h2>
              <p className="mt-1 font-caption text-[12px] text-text-muted">{subtitle}</p>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-space-xs">
          <label className="relative">
            <span className="sr-only">Cari siswa</span>
            <MasterIcon
              className="absolute top-2.5 left-3 text-[18px] text-text-muted"
              name="search"
            />
            <input
              aria-label="Cari siswa"
              className="h-10 w-48 rounded-xl border border-border-subtle/70 bg-surface-container-low pr-3 pl-9 font-label-md text-[13px] transition-all placeholder:text-text-muted focus:border-pine-deep focus:bg-surface-card focus:outline-none sm:w-56"
              onChange={(event) => {
                props.onSearch(event.target.value);
              }}
              placeholder="Cari nama siswa..."
              type="search"
              value={props.search}
            />
          </label>
          <label className="relative">
            <span className="sr-only">Filter kehadiran</span>
            <MasterIcon
              className="pointer-events-none absolute top-2.5 left-3 text-[16px] text-text-primary"
              name="filter_list"
            />
            <select
              aria-label="Filter kehadiran"
              className="h-10 appearance-none rounded-xl border border-border-subtle/70 bg-surface-container-low pr-3 pl-8 font-caption text-[12px] font-semibold whitespace-nowrap text-text-primary transition-colors hover:bg-surface-container focus:border-pine-deep focus:outline-none"
              onChange={(event) => {
                props.onFilter(event.target.value);
              }}
              value={props.filter}
            >
              <option value="all">Filter</option>
              <option value="incomplete">Belum lengkap</option>
              <option value="alpa">Ada alpa</option>
            </select>
          </label>
        </div>
      </div>

      {props.recapsError ? (
        <div className="mb-space-md">
          <ErrorNotice message="Rekap bulan ini belum dapat dimuat." onRetry={props.onRecapsRetry} />
        </div>
      ) : null}

      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[660px] border-collapse text-left">
          <thead>
            <tr className="bg-surface-container-low font-eyebrow text-[11px] tracking-wider text-text-muted uppercase">
              <th className="rounded-l-xl px-4 py-3 font-semibold">Siswa</th>
              <th className="px-4 py-3 font-semibold">Status Kehadiran</th>
              <th className="px-4 py-3 font-semibold">Belum Tercatat</th>
              <th className="px-4 py-3 font-semibold">Akumulasi Poin</th>
              <th className="rounded-r-xl px-4 py-3 text-right font-semibold">Aksi Cepat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle/50 font-label-md text-[13px] text-text-primary">
            <RosterBody
              homeroomError={props.homeroomError}
              homeroomPending={props.homeroomPending}
              onRetry={props.onRosterRetry}
              recaps={props.recaps}
              recapsError={props.recapsError}
              students={props.students}
              visibleStudents={props.visibleStudents}
              watchByStudent={props.watchByStudent}
              watchError={props.watchError}
              watchPending={props.watchPending}
            />
          </tbody>
        </table>
      </div>
      <div className="mt-space-sm flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle/50 pt-space-md">
        <span className="font-caption text-[12px] text-text-muted">
          Menampilkan {props.allVisibleCount} dari {props.students.length} data siswa perwalian aktif
        </span>
        <Link
          className="flex items-center gap-1 font-label-md text-[13px] font-semibold text-pine-deep hover:underline focus-visible:outline-none"
          href="/dashboard/presensi/histori"
        >
          Lihat Rekap Absensi {props.students.length} Siswa Selengkapnya
          <MasterIcon className="text-[16px]" name="arrow_forward" />
        </Link>
      </div>
    </section>
  );
}

function WatchlistBadge(props: { pending: boolean; error: boolean; count: number }) {
  if (props.pending) {
    return (
      <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-caption text-[11px] font-bold whitespace-nowrap text-text-muted">
        Memuat…
      </span>
    );
  }
  if (props.error) {
    return (
      <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-caption text-[11px] font-bold whitespace-nowrap text-text-muted">
        Gagal dimuat
      </span>
    );
  }
  if (props.count > 0) {
    return (
      <span className="rounded-full bg-error-container px-2.5 py-0.5 font-caption text-[11px] font-bold whitespace-nowrap text-on-error-container">
        Perlu Tindakan
      </span>
    );
  }
  return (
    <span className="rounded-full bg-status-present px-2.5 py-0.5 font-caption text-[11px] font-bold whitespace-nowrap text-pine-deep">
      Aman
    </span>
  );
}

function WatchlistItem(props: { item: WatchlistStudentRecord }) {
  const severe = props.item.total_points >= 30;
  return (
    <div
      className={`flex flex-col gap-space-xs rounded-xl border p-space-md ${
        severe ? 'border-error/15 bg-error-container/35' : 'border-amber-gold/30 bg-amber-surface'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`font-label-md text-[13px] font-bold ${
            severe ? 'text-on-error-container' : 'text-amber-dark'
          }`}
        >
          {props.item.student_name} ({props.item.total_points} Poin)
        </span>
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 font-caption text-[10px] font-bold tracking-wider whitespace-nowrap uppercase ${
            severe ? 'bg-error text-on-primary' : 'bg-amber-gold/40 text-amber-dark'
          }`}
        >
          {shortSpStatus(props.item.status_sp)}
        </span>
      </div>
      <p className="mt-0.5 font-caption text-[12px] leading-relaxed text-text-primary">
        {props.item.total_incidents} pelanggaran tercatat
        {props.item.nama_kelas ? ` di kelas ${props.item.nama_kelas}` : ''}. Terakhir{' '}
        {formatShortDate(props.item.last_violation_date)}. Status: {props.item.status_sp}.
      </p>
      <div
        className={`mt-1 flex items-center justify-between border-t pt-1.5 ${
          severe ? 'border-error/10' : 'border-amber-gold/20'
        }`}
      >
        <span
          className={`font-caption text-[11px] ${
            severe ? 'text-text-muted' : 'font-medium text-amber-dark'
          }`}
        >
          NIS {props.item.nis ?? '—'} • {props.item.total_incidents} insiden
        </span>
        <Link
          className="font-caption text-[12px] font-bold whitespace-nowrap text-pine-deep hover:underline focus-visible:outline-none"
          href="/dashboard/siswa-kelas"
        >
          Lihat Data Siswa →
        </Link>
      </div>
    </div>
  );
}

function WatchlistSection(props: {
  pending: boolean;
  error: boolean;
  items: WatchlistStudentRecord[];
  onRetry: () => void;
}) {
  const contact = props.items.find((item) => whatsappNumber(item.no_hp_ortu) !== null);
  return (
    <section
      className={`flex flex-col rounded-2xl border border-border-subtle/80 bg-surface-card p-space-xl ${CARD_SHADOW}`}
    >
      <div className="mb-space-md flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-space-xs">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              props.items.length > 0 ? 'bg-error' : 'bg-status-present'
            }`}
          />
          <h2 className="font-headline-sm text-[19px] font-bold tracking-tight text-pine-deep">
            Pantauan Khusus &amp; BK
          </h2>
        </div>
        <WatchlistBadge count={props.items.length} error={props.error} pending={props.pending} />
      </div>

      {props.error ? (
        <ErrorNotice message="Pantauan kedisiplinan belum dapat dimuat." onRetry={props.onRetry} />
      ) : null}
      {props.pending ? (
        <p className="rounded-xl border border-border-subtle/60 bg-surface-container-low p-4 font-caption text-[12px] text-text-muted">
          <MasterIcon className="mr-1 align-middle text-[16px]" name="progress_activity" />
          Memuat pantauan khusus…
        </p>
      ) : null}
      {!props.pending && !props.error && props.items.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border-subtle/60 bg-surface-container-low p-4">
          <p className="flex items-center gap-1.5 font-label-md text-[13px] font-semibold text-pine-deep">
            <MasterIcon className="text-[17px]" name="verified" />
            Tidak ada siswa yang memerlukan tindakan khusus.
          </p>
          <p className="font-caption text-[12px] leading-relaxed text-text-muted">
            Belum ada catatan pelanggaran dengan poin untuk siswa kelas perwalian Anda.
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-space-md">
        {props.items.slice(0, 3).map((item) => (
          <WatchlistItem item={item} key={item.student_id} />
        ))}
      </div>

      {props.items.length > 0 ? (
        <div className="mt-space-lg flex flex-col gap-space-sm rounded-xl border border-border-subtle/60 bg-surface-container-low p-space-md">
          <span className="px-1 font-eyebrow text-[10px] font-bold tracking-wider text-text-muted uppercase">
            Rekomendasi Tindak Lanjut
          </span>
          {contact && whatsappNumber(contact.no_hp_ortu) !== null ? (
            <a
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-pine-deep px-4 py-2.5 text-center font-label-md text-[13px] leading-snug font-semibold text-on-primary shadow-sm transition-all hover:bg-pine-hover focus-visible:ring-2 focus-visible:ring-amber-gold/60 focus-visible:outline-none active:scale-[0.98]"
              href={`https://wa.me/${whatsappNumber(contact.no_hp_ortu)}`}
              rel="noreferrer noopener"
              target="_blank"
            >
              <MasterIcon className="shrink-0 text-[18px] text-amber-gold" name="chat" />
              Kirim Pesan WhatsApp ke Wali Murid
            </a>
          ) : null}
          <Link
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border-control bg-surface-card px-4 py-2.5 text-center font-label-md text-[13px] leading-snug font-semibold text-pine-deep shadow-sm transition-all hover:bg-surface-container focus-visible:ring-2 focus-visible:ring-pine-deep/30 focus-visible:outline-none active:scale-[0.98]"
            href="/dashboard/presensi/histori"
          >
            <MasterIcon className="shrink-0 text-[18px]" name="summarize" />
            Lihat Rekap Absensi Kelas
          </Link>
        </div>
      ) : null}
    </section>
  );
}

function AcademicInfoSection(props: {
  displayName: string;
  school?: string | null;
  period?: string | null;
  className?: string;
  studentCount: number;
  recapsCount: number;
  recapsError: boolean;
  rate: number;
}) {
  const classLine = props.className
    ? `Wali Kelas ${props.className} • ${props.studentCount} siswa aktif`
    : 'Belum ada kelas perwalian aktif pada tahun ajaran ini.';
  const rateLine =
    props.recapsCount > 0 && !props.recapsError ? ` • Kehadiran bulan ini ${props.rate}%` : '';
  const bannerText = props.className
    ? `Ruang Kelas ${props.className} • ${props.studentCount} Siswa Aktif`
    : `${props.school ?? 'Sekolah'} • ${props.period ?? 'Tahun ajaran aktif'}`;

  return (
    <section
      className={`flex flex-col rounded-2xl border border-border-subtle/80 bg-surface-card p-space-xl ${CARD_SHADOW}`}
    >
      <div className="mb-space-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-space-sm">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-pine-deep">
            <MasterIcon className="text-[18px]" name="campaign" />
          </span>
          <h2 className="font-headline-sm text-[19px] font-bold tracking-tight text-pine-deep">
            Informasi Akademik
          </h2>
        </div>
        <span className="font-caption text-[12px] font-medium whitespace-nowrap text-text-muted">
          {props.school ?? 'Sekolah'}
        </span>
      </div>
      <div className="flex flex-col gap-space-md">
        <div className="flex flex-col gap-1.5 rounded-xl border border-border-subtle/50 bg-surface-container-low p-space-md">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label-md text-[13px] font-bold text-pine-deep">
              {props.period ?? 'Tahun ajaran aktif'}
            </span>
            <span className="shrink-0 rounded-full bg-pine-light px-2 py-0.5 font-caption text-[10px] font-bold whitespace-nowrap text-pine-deep">
              {semesterLabel(props.period)}
            </span>
          </div>
          <p className="font-caption text-[12px] leading-relaxed text-text-primary">
            {classLine}
            {rateLine}
          </p>
          <div className="mt-1 flex items-center gap-1.5 font-caption text-[11px] text-text-muted">
            <MasterIcon className="text-[14px]" name="person" />
            <span>
              {props.displayName}
              {props.school ? ` • ${props.school}` : ''}
            </span>
          </div>
        </div>
        <div className="relative flex h-36 flex-col justify-end overflow-hidden rounded-xl border border-border-subtle/50 bg-pine-deep p-space-md shadow-sm">
          <MasterIcon
            className="pointer-events-none absolute -top-4 -right-2 text-[120px] text-pine-hover/70"
            name="school"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-pine-deep via-pine-deep/40 to-transparent" />
          <span className="relative font-caption text-[12px] font-semibold text-on-primary">
            {bannerText}
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * Stitch screen "Dashboard Guru & Wali Kelas" (#01): greeting hero, monthly attendance KPIs,
 * assigned classes, homeroom roster with search/filter, discipline watchlist, and academic info
 * backed by real backend data.
 *
 * @param props - Signed-in teacher profile fields.
 * @returns The teacher dashboard workspace.
 */
export function GuruDashboardWorkspace(props: {
  displayName: string;
  school?: string | null;
  period?: string | null;
  timeZone?: string | null;
}) {
  const date = schoolDate(props.timeZone);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<HomeroomFilter>('all');

  const homeroom = useQuery({
    queryKey: ['homeroom-students'],
    queryFn: getHomeroomStudents,
    retry: false,
  });
  const recapsQuery = useQuery({
    queryKey: ['guru-recap', date.month, date.year],
    queryFn: async () => await listStudentRecaps(date.month, date.year),
    retry: false,
  });
  const classesQuery = useQuery({
    queryKey: ['guru-assigned-classes'],
    queryFn: async () => await getClasses(true),
    retry: false,
  });
  const watchlistQuery = useQuery({
    queryKey: ['guru-watchlist'],
    queryFn: async () => await fetchWatchlist(1),
    retry: false,
  });

  const students = homeroom.data ?? [];
  const homeroomIds = new Set(students.map((student) => student.id));
  const homeroomClassIds = new Set(students.map((student) => student.class_id));
  const allRecaps = recapsQuery.data ?? [];
  const recaps = allRecaps.filter((recap) => homeroomIds.has(recap.student_id));
  const totals = summarizeHomeroomRecaps(recaps);
  const notes = attendanceNotes(recaps, 2);
  const className = students[0]?.nama_kelas;
  const watchItems =
    students.length === 0
      ? []
      : (watchlistQuery.data ?? [])
          .filter((item) => homeroomIds.has(item.student_id))
          .toSorted(
            (left, right) =>
              right.total_points - left.total_points ||
              left.student_name.localeCompare(right.student_name),
          );
  const watchByStudent = new Map(watchItems.map((item) => [item.student_id, item]));
  const filteredStudents = filterHomeroomStudents({ students, recaps, query: search, filter });
  const visibleStudents = filteredStudents.slice(0, 5);
  const recapsLocked = recaps.length > 0 && recaps.every((recap) => recap.status_kunci === 'dikunci');

  return (
    <div className="attendly text-body-md text-on-surface">
      <div className="flex w-full flex-col">
        <HeroSection
          className={className}
          dateLabel={date.label}
          displayName={props.displayName}
          period={props.period}
          school={props.school}
        />

        <KpiCards
          homeroomPending={homeroom.isPending}
          notes={notes}
          recapsCount={recaps.length}
          recapsError={recapsQuery.isError}
          recapsLocked={recapsLocked}
          recapsPending={recapsQuery.isPending}
          studentCount={students.length}
          totals={totals}
          watchError={watchlistQuery.isError}
          watchItems={watchItems}
          watchPending={watchlistQuery.isPending}
        />

        <div className="grid grid-cols-1 items-start gap-space-xl lg:grid-cols-12">
          <div className="flex flex-col gap-space-xl lg:col-span-8">
            <AssignedClassesSection
              allRecaps={allRecaps}
              classes={classesQuery.data ?? []}
              displayName={props.displayName}
              error={classesQuery.isError}
              homeroomClassIds={homeroomClassIds}
              onRetry={() => {
                void classesQuery.refetch();
              }}
              pending={classesQuery.isPending}
            />

            <RosterSection
              allVisibleCount={filteredStudents.length}
              className={className}
              filter={filter}
              homeroomError={homeroom.isError}
              homeroomPending={homeroom.isPending}
              onFilter={(value) => {
                setFilter(parseHomeroomFilter(value));
              }}
              onRecapsRetry={() => {
                void recapsQuery.refetch();
              }}
              onRosterRetry={() => {
                void homeroom.refetch();
                void recapsQuery.refetch();
              }}
              onSearch={setSearch}
              recaps={recaps}
              recapsError={recapsQuery.isError}
              search={search}
              students={students}
              visibleStudents={visibleStudents}
              watchByStudent={watchByStudent}
              watchError={watchlistQuery.isError}
              watchPending={watchlistQuery.isPending}
            />
          </div>

          <div className="flex flex-col gap-space-xl lg:col-span-4">
            <WatchlistSection
              error={watchlistQuery.isError}
              items={watchItems}
              onRetry={() => {
                void watchlistQuery.refetch();
              }}
              pending={watchlistQuery.isPending}
            />

            <AcademicInfoSection
              className={className}
              displayName={props.displayName}
              period={props.period}
              rate={totals.rate}
              recapsCount={recaps.length}
              recapsError={recapsQuery.isError}
              school={props.school}
              studentCount={students.length}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
