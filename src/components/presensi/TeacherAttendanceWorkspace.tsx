'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { MaterialIcon } from '@/components/landing/MaterialIcon';
import { PresensiSpinner } from '@/components/presensi/PresensiSpinner';
import { PresensiToast } from '@/components/presensi/PresensiToast';
import { TeacherAttendanceCameraModal } from '@/components/presensi/TeacherAttendanceCameraModal';
import { TeacherAttendanceQrModal } from '@/components/presensi/TeacherAttendanceQrModal';
import {
  sortTeacherHistory,
  summarizeTeacherAttendance,
  teacherClock,
  teacherDateKey,
  teacherGreeting,
  teacherMonthLabel,
  teacherPeriodKey,
  teacherRecordDate,
  teacherTodayLabel,
  teacherTodayRecord,
  teacherScanClock,
  teacherScanTime,
  teacherTime,
} from '@/components/presensi/teacherAttendance';
import { Link } from '@/libs/I18nNavigation';
import { getClasses, getPersonalStaffAttendance } from '@/services/presensiApi';
import type {
  ClassRecord,
  StaffAttendanceRecord,
  StaffQrScanResult,
} from '@/services/presensiApi';

type AttendanceSummary = ReturnType<typeof summarizeTeacherAttendance>;

function teacherInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/u)
      .slice(0, 2)
      .map((part) => part[0] ?? '')
      .join('')
      .toUpperCase() || 'G'
  );
}

function todayStatus(
  pending: boolean,
  error: boolean,
  record: StaffAttendanceRecord | undefined,
) {
  if (pending) {
    return 'pending' as const;
  }
  if (error) {
    return 'error' as const;
  }
  if (record !== undefined && record.jam_pulang !== null) {
    return 'done' as const;
  }
  if (record !== undefined && record.jam_masuk !== null) {
    return 'checked-in' as const;
  }
  if (record !== undefined) {
    return 'leave' as const;
  }
  return 'none' as const;
}

type TodayState = ReturnType<typeof todayStatus>;

const TODAY_PILL_TONE: Record<TodayState, string> = {
  pending: 'border-amber-gold/50 bg-amber-surface text-amber-dark',
  error: 'border-status-absent bg-[#FFF9F9] text-error',
  done: 'border-pine-deep/15 bg-pine-light text-pine-deep',
  'checked-in': 'border-amber-gold/50 bg-amber-surface text-amber-dark',
  leave: 'border-amber-gold/50 bg-amber-surface text-amber-dark',
  none: 'border-amber-gold/50 bg-amber-surface text-amber-dark',
};

const TODAY_PILL_DOT: Record<TodayState, string> = {
  pending: 'animate-pulse bg-amber-gold',
  error: 'bg-error',
  done: 'bg-pine-deep',
  'checked-in': 'animate-pulse bg-amber-gold',
  leave: 'bg-amber-gold',
  none: 'animate-pulse bg-amber-gold',
};

function TodayStatusPill(props: { state: TodayState; statusLabel: string }) {
  const t = useTranslations('TeacherAttendancePage');
  const labels: Record<TodayState, string> = {
    pending: t('hero_loading'),
    error: t('hero_error'),
    done: t('hero_checkout_recorded'),
    'checked-in': t('hero_ready_checkout'),
    leave: t('hero_leave_recorded', { status: props.statusLabel }),
    none: t('hero_no_checkin'),
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1 font-caption text-caption font-bold ${TODAY_PILL_TONE[props.state]}`}
    >
      <span className={`size-2 rounded-full ${TODAY_PILL_DOT[props.state]}`} />
      {labels[props.state]}
    </span>
  );
}

function HeroSection(props: {
  displayName: string;
  period: string;
  school: string;
  timeZone: string;
  todayState: TodayState;
  statusLabel: string;
  now: Date | null;
}) {
  const t = useTranslations('TeacherAttendancePage');
  const reference = props.now ?? new Date();
  const greetings = {
    afternoon: t('greeting_afternoon', { name: props.displayName }),
    evening: t('greeting_evening', { name: props.displayName }),
    morning: t('greeting_morning', { name: props.displayName }),
    night: t('greeting_night', { name: props.displayName }),
  };
  const greeting = greetings[teacherGreeting(props.timeZone, reference)];
  const clock = teacherClock(reference, props.timeZone);
  const meta = [props.school, props.period].filter((value) => value !== '').join(' · ');
  const descriptions: Record<TodayState, string> = {
    pending: t('hero_description_loading'),
    error: t('hero_description_error'),
    done: t('hero_description_done'),
    'checked-in': t('hero_description_ready'),
    leave: t('hero_description_leave'),
    none: t('hero_description_no_checkin'),
  };

  return (
    <header className="flex flex-col justify-between gap-space-lg rounded-[28px] border border-border-subtle bg-surface-card p-space-xl shadow-sm lg:flex-row lg:items-end">
      <div className="flex max-w-2xl flex-col gap-space-xs">
        <div className="mb-space-xs flex flex-wrap items-center gap-space-sm">
          <TodayStatusPill state={props.todayState} statusLabel={props.statusLabel} />
          {meta === '' ? null : (
            <span className="font-eyebrow text-eyebrow font-semibold tracking-widest text-amber-dark uppercase">
              {meta}
            </span>
          )}
        </div>
        <h1 className="font-headline-lg text-3xl leading-tight font-bold tracking-tight text-pine-deep sm:text-4xl">
          {greeting}
        </h1>
        <p className="font-body-md text-body-md text-secondary">
          {descriptions[props.todayState]}
        </p>
      </div>
      <div className="flex items-center gap-space-md rounded-2xl border border-amber-gold/40 bg-amber-surface/70 p-space-md">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-pine-deep text-amber-gold shadow-sm">
          <MaterialIcon className="text-[24px]" name="logout" />
        </div>
        <div className="flex flex-col">
          <div className="flex items-baseline gap-2">
            <span className="font-headline-sm text-headline-sm font-bold tracking-tight text-pine-deep tabular-nums">
              {props.now === null ? '--:--:--' : clock.time}
            </span>
            <span className="font-caption text-caption font-semibold text-amber-dark">
              {clock.zone}
            </span>
          </div>
          <span className="font-caption text-caption text-secondary">
            {teacherTodayLabel(reference, props.timeZone)} · {t('clock_label')}
          </span>
        </div>
      </div>
    </header>
  );
}

function useCheckInPill(todayState: TodayState, statusLabel: string) {
  const t = useTranslations('TeacherAttendancePage');
  let label = t('checkin_missing');
  let tone = 'border-border-subtle bg-surface-container-low text-secondary';
  if (todayState === 'pending' || todayState === 'error') {
    label = t('checkin_loading');
  } else if (todayState === 'done') {
    label = t('checkin_done');
    tone = 'border-pine-deep/15 bg-pine-light text-pine-deep';
  } else if (todayState === 'checked-in') {
    label = t('checkin_ready');
    tone = 'border-amber-gold/40 bg-amber-surface text-amber-dark';
  } else if (todayState === 'leave') {
    label = statusLabel;
  }
  return { label, tone };
}

function useCheckInDetail(
  todayState: TodayState,
  checkInTime: string | null,
  statusLabel: string,
) {
  const t = useTranslations('TeacherAttendancePage');
  if (todayState === 'pending' || todayState === 'error') {
    return t('checkin_loading');
  }
  if (checkInTime !== null) {
    return t('checkin_time_in', { time: checkInTime });
  }
  if (todayState === 'leave') {
    return t('checkin_leave_note', { status: statusLabel });
  }
  return t('checkin_no_time_in');
}

function useTodayBadge(todayState: TodayState, statusLabel: string) {
  const t = useTranslations('TeacherAttendancePage');
  if (todayState === 'done') {
    return t('checkin_done');
  }
  if (todayState === 'checked-in' || todayState === 'leave') {
    return statusLabel;
  }
  if (todayState === 'pending' || todayState === 'error') {
    return t('loading_short');
  }
  return t('checkin_missing');
}

function useCheckInAction(
  todayState: TodayState,
  statusLabel: string,
  historyPending: boolean,
) {
  const t = useTranslations('TeacherAttendancePage');
  if (todayState === 'done') {
    return {
      disabled: true,
      icon: 'check_circle',
      label: t('checkin_button_done'),
    };
  }
  if (todayState === 'checked-in') {
    return {
      disabled: historyPending,
      icon: 'logout',
      label: t('checkin_button'),
    };
  }
  if (todayState === 'none') {
    return {
      disabled: historyPending,
      icon: 'qr_code_scanner',
      label: t('checkin_button_check_in'),
    };
  }
  if (todayState === 'leave') {
    return {
      disabled: true,
      icon: 'qr_code_scanner',
      label: t('checkin_button_leave', { status: statusLabel }),
    };
  }
  return {
    disabled: historyPending,
    icon: 'qr_code_scanner',
    label: t('checkin_button_scan_generic'),
  };
}

function CheckInCard(props: {
  displayName: string;
  historyPending: boolean;
  record: StaffAttendanceRecord | undefined;
  timeZone: string;
  todayState: TodayState;
  onOpenCamera: () => void;
  onOpenQr: () => void;
}) {
  const t = useTranslations('TeacherAttendancePage');
  const statusLabels = {
    hadir: t('status_hadir'),
    terlambat: t('status_terlambat'),
    izin: t('status_izin'),
    sakit: t('status_sakit'),
    alpa: t('status_alpa'),
  };
  const statusLabel =
    props.record === undefined ? '' : statusLabels[props.record.status];
  const checkInTime = teacherTime(props.record?.jam_masuk ?? null, props.timeZone);
  const checkOutTime = teacherTime(props.record?.jam_pulang ?? null, props.timeZone);
  const methodLabels = {
    qr: t('method_qr'),
    manual: t('method_manual'),
  };
  const methodLabel =
    props.record === undefined
      ? t('method_none')
      : methodLabels[props.record.metode];
  const cardPill = useCheckInPill(props.todayState, statusLabel);
  const detailLine = useCheckInDetail(props.todayState, checkInTime, statusLabel);
  const todayBadge = useTodayBadge(props.todayState, statusLabel);
  const action = useCheckInAction(props.todayState, statusLabel, props.historyPending);

  return (
    <div className="relative flex flex-col justify-between gap-space-lg overflow-hidden rounded-[28px] border-2 border-pine-deep/20 bg-surface-card p-space-xl shadow-sm">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-pine-deep" />
      <div className="flex items-start justify-between gap-space-md pt-1">
        <div className="flex items-center gap-space-md">
          <div className="relative flex size-16 shrink-0 items-center justify-center rounded-2xl bg-pine-light font-headline-sm text-2xl font-bold text-pine-deep ring-2 ring-pine-light">
            {teacherInitials(props.displayName)}
            <span className="absolute -right-1 -bottom-1 size-3.5 rounded-full bg-pine-deep ring-2 ring-surface" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label-md text-label-md font-semibold text-on-surface">
                {t('checkin_title')}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-caption text-caption font-semibold ${cardPill.tone}`}
              >
                <MaterialIcon className="text-[14px]" name="door_open" />
                {cardPill.label}
              </span>
            </div>
            <span className="font-body-md text-body-md text-secondary">{detailLine}</span>
            {checkOutTime === null ? null : (
              <span className="font-caption text-caption font-semibold text-pine-deep">
                {t('checkin_time_out', { time: checkOutTime })}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-space-sm sm:grid-cols-2">
        <div className="flex items-center gap-space-sm rounded-2xl border border-pine-deep/15 bg-pine-light/50 p-space-md">
          <MaterialIcon className="text-[20px] text-pine-deep" name="verified_user" />
          <div className="flex flex-col">
            <span className="font-caption text-caption text-secondary">
              {t('checkin_badge_status_label')}
            </span>
            <span className="font-label-md text-label-md font-bold text-pine-deep">
              {todayBadge}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-space-sm rounded-2xl border border-pine-deep/15 bg-pine-light/50 p-space-md">
          <MaterialIcon className="text-[20px] text-pine-deep" name="qr_code_2" />
          <div className="flex flex-col">
            <span className="font-caption text-caption text-secondary">
              {t('checkin_badge_method_label')}
            </span>
            <span className="font-label-md text-label-md font-bold text-pine-deep">
              {methodLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-space-sm pt-space-xs sm:flex-nowrap">
        {checkInTime === null ? null : (
          <div className="flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-container-low px-4 font-label-md text-label-md text-secondary sm:w-auto">
            <MaterialIcon className="text-[18px] text-pine-deep" name="check_circle" />
            <span>{t('checkin_masuk_badge', { time: checkInTime })}</span>
          </div>
        )}
        <button
          className="flex h-12 w-full flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-gold/30 bg-pine-deep px-6 font-label-md text-label-md font-bold text-white shadow-md transition-all hover:bg-pine-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:border-pine-deep/20 disabled:bg-pine-light disabled:text-pine-deep disabled:shadow-none"
          disabled={action.disabled}
          onClick={props.onOpenCamera}
          type="button"
        >
          <MaterialIcon
            className={`text-[20px] ${action.disabled ? 'text-pine-deep' : 'text-amber-gold'}`}
            name={action.icon}
          />
          <span>{action.label}</span>
        </button>
        {props.todayState === 'checked-in' ? (
          <button
            className="flex h-12 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-card px-4 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:bg-pine-light sm:w-auto"
            onClick={props.onOpenQr}
            type="button"
          >
            <MaterialIcon className="text-[20px] text-pine-deep" name="qr_code_scanner" />
            <span>{t('checkout_qr_button')}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

function MonthlySummaryBody(props: {
  summary: AttendanceSummary;
  pending: boolean;
  error: boolean;
}) {
  const t = useTranslations('TeacherAttendancePage');

  if (props.pending) {
    return (
      <div className="relative z-10 flex items-center gap-2 py-4 font-caption text-caption text-primary-fixed-dim">
        <PresensiSpinner className="size-4" />
        {t('monthly_loading')}
      </div>
    );
  }
  if (props.error) {
    return (
      <p className="relative z-10 py-4 font-caption text-caption text-primary-fixed-dim">
        {t('monthly_error')}
      </p>
    );
  }
  if (props.summary.total === 0) {
    return (
      <p className="relative z-10 py-4 font-caption text-caption text-primary-fixed-dim">
        {t('monthly_empty')}
      </p>
    );
  }

  return (
    <>
      <div className="relative z-10 grid grid-cols-2 gap-space-md pt-space-xs">
        <div className="flex flex-col">
          <span className="font-headline-lg text-4xl leading-none font-extrabold tracking-tight text-amber-gold sm:text-5xl">
            {props.summary.rate}%
          </span>
          <span className="mt-1 font-caption text-caption text-primary-fixed-dim">
            {t('monthly_rate_label')}
          </span>
        </div>
        <div className="flex flex-col justify-end">
          <div className="flex items-baseline gap-1">
            <span className="font-headline-sm text-headline-sm font-bold text-white">
              {props.summary.present}
            </span>
            <span className="font-body-md text-body-md text-primary-fixed-dim">
              / {props.summary.total}
            </span>
          </div>
          <span className="font-caption text-caption text-primary-fixed-dim">
            {t('monthly_recorded_days')}
          </span>
        </div>
      </div>
      <div className="relative z-10 grid grid-cols-2 gap-2 border-t border-pine-hover pt-space-sm">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-pine-hover/80 p-2">
          <span className="font-caption text-caption text-primary-fixed-dim">
            {t('monthly_leave_label')}
          </span>
          <span className="font-label-md text-label-md font-semibold text-white">
            {t('monthly_days_value', { count: props.summary.leave })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-pine-hover/80 p-2">
          <span className="font-caption text-caption text-primary-fixed-dim">
            {t('monthly_late_label')}
          </span>
          <span className="font-label-md text-label-md font-semibold text-amber-gold">
            {t('monthly_days_value', { count: props.summary.late })}
          </span>
        </div>
      </div>
    </>
  );
}

function MonthlySummaryCard(props: {
  summary: AttendanceSummary;
  monthLabel: string;
  pending: boolean;
  error: boolean;
}) {
  const t = useTranslations('TeacherAttendancePage');

  return (
    <div className="relative flex flex-col justify-between gap-space-md overflow-hidden rounded-[28px] border border-pine-hover bg-pine-deep p-space-xl text-on-primary shadow-md">
      <div className="pointer-events-none absolute -top-8 -right-8 size-32 rounded-full bg-amber-gold/10 blur-xl" />
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex flex-col">
          <span className="font-caption text-caption font-medium tracking-wider text-primary-fixed-dim uppercase">
            {t('monthly_title')}
          </span>
          <span className="font-headline-sm text-headline-sm font-semibold tracking-tight text-white">
            {props.monthLabel}
          </span>
        </div>
        <div className="flex size-10 items-center justify-center rounded-xl border border-amber-gold/20 bg-pine-hover text-amber-gold">
          <MaterialIcon className="text-[20px]" name="insights" />
        </div>
      </div>
      <MonthlySummaryBody
        error={props.error}
        pending={props.pending}
        summary={props.summary}
      />
    </div>
  );
}

function ClassesSection(props: {
  classes: ClassRecord[];
  error: boolean;
  pending: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations('TeacherAttendancePage');

  return (
    <section className="flex flex-col gap-space-lg">
      <div className="flex flex-col justify-between gap-space-md md:flex-row md:items-center">
        <div>
          <div className="mb-0.5 flex flex-wrap items-center gap-2">
            <h2 className="font-headline-sm text-headline-sm tracking-tight text-pine-deep">
              {t('classes_title')}
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-pine-deep/15 bg-pine-light px-2.5 py-0.5 font-caption text-caption font-bold text-pine-deep">
              <MaterialIcon className="text-[13px]" name="school" />
              {t('classes_count', { count: props.classes.length })}
            </span>
          </div>
          <p className="font-body-md text-body-md text-secondary">{t('classes_subtitle')}</p>
        </div>
      </div>

      {props.pending ? (
        <div className="flex items-center gap-2 rounded-2xl border border-border-subtle bg-surface-card p-4 font-caption text-caption text-secondary">
          <PresensiSpinner className="size-4" />
          {t('classes_loading')}
        </div>
      ) : null}
      {props.error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-absent bg-[#FFF9F9] p-4 font-caption text-caption text-error">
          <span>{t('classes_error')}</span>
          <button
            className="cursor-pointer rounded-lg border border-error/30 bg-white px-3 py-1.5 font-semibold text-error"
            onClick={props.onRetry}
            type="button"
          >
            {t('classes_retry')}
          </button>
        </div>
      ) : null}
      {!props.pending && !props.error && props.classes.length === 0 ? (
        <div className="rounded-2xl border border-border-subtle bg-surface-card p-4 font-caption text-caption text-secondary">
          {t('classes_empty')}
        </div>
      ) : null}

      {props.classes.length > 0 ? (
        <div className="grid grid-cols-1 gap-space-md md:grid-cols-2 lg:grid-cols-4">
          {props.classes.map((classItem) => (
            <div
              className="flex h-full flex-col justify-between gap-space-md rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-sm transition-transform hover:-translate-y-1"
              key={classItem.id}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface-container-low px-2.5 py-1 font-caption text-caption text-secondary">
                    <MaterialIcon className="text-[14px]" name="meeting_room" />
                    {t('classes_level', { level: classItem.tingkat })}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-pine-light px-2.5 py-1 font-caption text-caption font-semibold text-pine-deep">
                    <MaterialIcon className="text-[14px]" name="check" />
                    {classItem.nama_kelas}
                  </span>
                </div>
                <div className="mt-1">
                  <h3 className="font-label-md text-label-md font-bold tracking-tight text-pine-deep">
                    {classItem.nama_kelas}
                  </h3>
                  <p className="mt-1.5 font-caption text-caption leading-snug text-secondary">
                    {classItem.wali_kelas === null
                      ? t('classes_no_wali')
                      : t('classes_wali', { name: classItem.wali_kelas })}
                  </p>
                </div>
              </div>
              <Link
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-container-low px-3 py-2 font-caption text-caption font-semibold text-pine-deep transition-colors hover:bg-pine-light"
                href="/dashboard/presensi"
              >
                {t('classes_open')}
                <MaterialIcon className="text-[14px]" name="arrow_forward" />
              </Link>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function HistorySection(props: {
  error: boolean;
  monthLabel: string;
  onRetry: () => void;
  pending: boolean;
  records: StaffAttendanceRecord[];
  timeZone: string;
  today: string;
  todayState: TodayState;
}) {
  const t = useTranslations('TeacherAttendancePage');
  const statusLabels = {
    hadir: t('status_hadir'),
    terlambat: t('status_terlambat'),
    izin: t('status_izin'),
    sakit: t('status_sakit'),
    alpa: t('status_alpa'),
  };
  const statusTone = {
    hadir: 'bg-pine-light text-pine-deep',
    terlambat: 'border border-amber-gold/50 bg-amber-surface text-amber-dark',
    izin: 'bg-status-permission text-pine-deep',
    sakit: 'bg-status-sick text-pine-deep',
    alpa: 'bg-status-absent text-error',
  };

  return (
    <section className="flex flex-col gap-space-lg rounded-[28px] border border-border-subtle bg-surface-card p-space-xl shadow-sm">
      <div className="flex flex-col">
        <h2 className="font-headline-sm text-headline-sm tracking-tight text-pine-deep">
          {t('history_title')}
        </h2>
        <p className="font-body-md text-body-md text-secondary">
          {t('history_subtitle', { period: props.monthLabel })}
        </p>
      </div>

      {props.pending ? (
        <div className="flex items-center gap-2 font-caption text-caption text-secondary">
          <PresensiSpinner className="size-4" />
          {t('history_loading')}
        </div>
      ) : null}
      {props.error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-absent bg-[#FFF9F9] p-4 font-caption text-caption text-error">
          <span>{t('history_error')}</span>
          <button
            className="cursor-pointer rounded-lg border border-error/30 bg-white px-3 py-1.5 font-semibold text-error"
            onClick={props.onRetry}
            type="button"
          >
            {t('history_retry')}
          </button>
        </div>
      ) : null}
      {!props.pending && !props.error && props.records.length === 0 ? (
        <p className="font-caption text-caption text-secondary">{t('history_empty')}</p>
      ) : null}

      {props.records.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle">
                {[
                  t('history_date'),
                  t('history_in'),
                  t('history_out'),
                  t('history_method'),
                  t('history_status'),
                  t('history_note'),
                ].map((label) => (
                  <th
                    className="px-4 py-3 font-caption text-caption font-semibold tracking-wide text-secondary uppercase"
                    key={label}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {props.records.map((record) => {
                const isToday = record.tanggal === props.today;
                const timeIn = teacherTime(record.jam_masuk, props.timeZone);
                const timeOut = teacherTime(record.jam_pulang, props.timeZone);
                const awaitingCheckout =
                  isToday &&
                  props.todayState === 'checked-in' &&
                  record.jam_pulang === null;
                return (
                  <tr
                    className={`transition-colors hover:bg-pine-light/30 ${isToday ? 'bg-amber-surface/20' : ''}`}
                    key={record.tanggal}
                  >
                    <td className="px-4 py-4 font-label-md text-label-md font-semibold text-pine-deep">
                      {teacherRecordDate(record.tanggal)}
                      {isToday ? ` (${t('history_today')})` : ''}
                    </td>
                    <td className="px-4 py-4 font-label-md text-label-md font-medium text-on-surface">
                      {timeIn ?? t('history_unavailable')}
                    </td>
                    <td
                      className={`px-4 py-4 font-label-md text-label-md ${awaitingCheckout ? 'font-semibold text-amber-dark' : 'text-on-surface'}`}
                    >
                      {awaitingCheckout
                        ? t('history_ready_checkout')
                        : (timeOut ?? t('history_unavailable'))}
                    </td>
                    <td className="px-4 py-4 font-caption text-caption text-secondary">
                      {record.metode === 'qr' ? t('method_qr') : t('method_manual')}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-caption text-caption font-semibold ${statusTone[record.status]}`}
                      >
                        {record.status === 'hadir' || record.status === 'terlambat' ? (
                          <MaterialIcon className="text-[14px]" name="check" />
                        ) : null}
                        {statusLabels[record.status]}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-caption text-caption text-secondary">
                      {record.keterangan ?? t('history_unavailable')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

/**
 * Teacher attendance workspace at /dashboard/absen for guru accounts. Adapts the Stitch
 * ready-to-checkout page to real personal attendance history and assigned classes.
 *
 * @param props - Profile identity, school, period and time zone from the session.
 * @returns Attendance status, scan actions, summary, classes and history sections.
 */
export function TeacherAttendanceWorkspace(props: {
  displayName: string;
  period: string;
  school: string;
  timeZone: string;
}) {
  const t = useTranslations('TeacherAttendancePage');
  const scanT = useTranslations('StaffQrScanPage');
  const queryClient = useQueryClient();
  const [now, setNow] = useState<Date | null>(null);
  const [modal, setModal] = useState<'camera' | 'qr' | null>(null);
  const [toast, setToast] = useState<StaffQrScanResult | null>(null);
  const reference = now ?? new Date();
  const today = teacherDateKey(props.timeZone, reference);
  const period = teacherPeriodKey(props.timeZone, reference);

  useEffect(() => {
    const initial = window.setTimeout(() => {
      setNow(new Date());
    }, 0);
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 4000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [toast]);

  const historyQuery = useQuery({
    queryFn: async () => await getPersonalStaffAttendance(period),
    queryKey: ['staff-attendance', 'me', period],
    retry: false,
  });
  const classesQuery = useQuery({
    queryFn: async () => await getClasses(true),
    queryKey: ['presensi', 'classes', 'assigned'],
    retry: false,
  });

  const records = historyQuery.data?.records ?? [];
  const todayRecord = teacherTodayRecord(records, today);
  const todayState = todayStatus(historyQuery.isPending, historyQuery.isError, todayRecord);
  const statusLabels = {
    hadir: t('status_hadir'),
    terlambat: t('status_terlambat'),
    izin: t('status_izin'),
    sakit: t('status_sakit'),
    alpa: t('status_alpa'),
  };
  const todayStatusLabel =
    todayRecord === undefined ? '' : statusLabels[todayRecord.status];
  const summary = summarizeTeacherAttendance(records);
  const historyRows = sortTeacherHistory(records);
  const [year = '', month = ''] = period.split('-');
  const monthLabel = historyQuery.data
    ? teacherMonthLabel(historyQuery.data.bulan, historyQuery.data.tahun)
    : teacherMonthLabel(Number(month), Number(year));

  const handleScanned = (result: StaffQrScanResult) => {
    setModal(null);
    setToast(result);
    void queryClient.invalidateQueries({ queryKey: ['staff-attendance', 'me'] });
  };

  let toastTitle = '';
  let toastDescription = '';
  if (toast !== null) {
    if (toast.tipe_sesi === 'masuk') {
      toastTitle = toast.status === 'terlambat' ? scanT('status_late') : scanT('status_present');
      toastDescription = scanT('check_in_time', { time: teacherScanClock(toast) });
    } else {
      toastTitle = scanT('toast_check_out');
      toastDescription = teacherScanTime(toast);
    }
  }

  return (
    <section className="attendly flex w-full flex-col gap-space-xl text-body-md text-on-surface">
      {toast === null ? null : (
        <PresensiToast
          description={toastDescription}
          late={toast.status === 'terlambat'}
          title={toastTitle}
          visible
        />
      )}

      <HeroSection
        displayName={props.displayName}
        now={now}
        period={props.period}
        school={props.school}
        statusLabel={todayStatusLabel}
        timeZone={props.timeZone}
        todayState={todayState}
      />

      <div className="grid grid-cols-1 gap-space-lg lg:grid-cols-12">
        <div className="lg:col-span-7">
          <CheckInCard
            displayName={props.displayName}
            historyPending={historyQuery.isPending}
            record={todayRecord}
            timeZone={props.timeZone}
            todayState={todayState}
            onOpenCamera={() => {
              setModal('camera');
            }}
            onOpenQr={() => {
              setModal('qr');
            }}
          />
        </div>
        <div className="flex flex-col gap-space-md lg:col-span-5">
          <MonthlySummaryCard
            error={historyQuery.isError}
            monthLabel={monthLabel}
            pending={historyQuery.isPending}
            summary={summary}
          />
          <div className="flex items-center gap-space-md rounded-2xl border border-amber-gold/40 bg-amber-surface p-space-md shadow-xs">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-gold text-pine-deep">
              <MaterialIcon className="text-[20px]" name="task_alt" />
            </div>
            <div className="flex flex-col">
              <span className="font-caption text-caption font-bold tracking-wider text-amber-dark uppercase">
                {t('info_title')}
              </span>
              <span className="font-label-md text-label-md leading-snug font-semibold text-pine-deep">
                {t('info_description')}
              </span>
            </div>
          </div>
        </div>
      </div>

      <ClassesSection
        classes={classesQuery.data ?? []}
        error={classesQuery.isError}
        pending={classesQuery.isPending}
        onRetry={() => {
          void classesQuery.refetch();
        }}
      />

      <HistorySection
        error={historyQuery.isError}
        monthLabel={monthLabel}
        pending={historyQuery.isPending}
        records={historyRows}
        timeZone={props.timeZone}
        today={today}
        todayState={todayState}
        onRetry={() => {
          void historyQuery.refetch();
        }}
      />

      {modal === 'camera' ? (
        <TeacherAttendanceCameraModal
          onClose={() => {
            setModal(null);
          }}
          onScanned={handleScanned}
          onShowQr={() => {
            setModal('qr');
          }}
        />
      ) : null}
      {modal === 'qr' ? (
        <TeacherAttendanceQrModal
          name={props.displayName}
          school={props.school}
          onClose={() => {
            setModal(null);
          }}
          onSwitchToCamera={() => {
            setModal('camera');
          }}
        />
      ) : null}
    </section>
  );
}
