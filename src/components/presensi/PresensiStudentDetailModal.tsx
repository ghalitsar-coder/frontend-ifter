'use client';

import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { buildSeededDailyAttendances } from '@/components/presensi/presensiHistori';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Env } from '@/libs/Env';
import { listStudentDailyAttendances, listStudentRecaps } from '@/services/recapApi';
import type { StudentDailyAttendance, StudentDailyStatus, StudentRecap } from '@/types/recap';

type DailyStatusStyle = {
  badge: string;
  calendar: string;
  short: string;
  labelKey: 'legend_alpa' | 'legend_hadir' | 'legend_izin' | 'legend_sakit';
};

const STATUS_STYLE: Record<StudentDailyStatus, DailyStatusStyle> = {
  alpa: {
    badge: 'bg-rose-100 text-rose-900 border-rose-200',
    calendar: 'bg-rose-100 text-rose-950 font-semibold hover:bg-rose-200',
    labelKey: 'legend_alpa',
    short: 'A',
  },
  hadir: {
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    calendar: 'bg-emerald-100 text-emerald-950 font-semibold hover:bg-emerald-200',
    labelKey: 'legend_hadir',
    short: 'H',
  },
  izin: {
    badge: 'bg-blue-100 text-blue-900 border-blue-200',
    calendar: 'bg-blue-100 text-blue-950 font-semibold hover:bg-blue-200',
    labelKey: 'legend_izin',
    short: 'I',
  },
  sakit: {
    badge: 'bg-amber-100 text-amber-900 border-amber-200',
    calendar: 'bg-amber-100 text-amber-950 font-semibold hover:bg-amber-200',
    labelKey: 'legend_sakit',
    short: 'S',
  },
};

type TranslateFn = ReturnType<typeof useTranslations<'PresensiHistoriPage'>>;

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function groupByWeek(records: StudentDailyAttendance[]): {
  week: number;
  items: StudentDailyAttendance[];
}[] {
  const buckets = new Map<number, StudentDailyAttendance[]>();

  for (const record of records) {
    const day = Number(record.tanggal.slice(8, 10));
    const week = Math.ceil(day / 7);
    const list = buckets.get(week) ?? [];
    list.push(record);
    buckets.set(week, list);
  }

  return [...buckets.entries()]
    .toSorted(([left], [right]) => left - right)
    .map(([week, items]) => ({ items, week }));
}

function SummaryCards(props: { recap: StudentRecap; t: TranslateFn }) {
  return (
    <div className="grid grid-cols-4 gap-2.5">
      {(
        [
          ['hadir', props.recap.total_hadir],
          ['sakit', props.recap.total_sakit],
          ['izin', props.recap.total_izin],
          ['alpa', props.recap.total_alpa],
        ] as const
      ).map(([status, value]) => (
        <div
          className={`rounded-xl border px-3 py-2.5 text-center ${STATUS_STYLE[status].badge}`}
          key={status}
        >
          <p className="font-headline-sm text-headline-sm font-bold">{value}</p>
          <p className="font-caption text-caption font-semibold">
            {props.t(STATUS_STYLE[status].labelKey)}
          </p>
        </div>
      ))}
    </div>
  );
}

function SeedBanner(props: { isSeeded: boolean; onToggle: () => void; t: TranslateFn }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-amber-gold bg-amber-surface px-3.5 py-2.5">
      <span className="font-caption text-caption text-amber-dark">
        {props.isSeeded ? props.t('detail_seed_active') : props.t('detail_no_daily')}
      </span>
      <button
        className="rounded-lg border border-amber-gold bg-surface px-2.5 py-1 font-caption text-caption font-semibold text-amber-dark hover:bg-amber-gold/15"
        onClick={props.onToggle}
        type="button"
      >
        {props.isSeeded ? 'Reset' : props.t('detail_seed_toggle')}
      </button>
    </div>
  );
}

function TabMonthContent(props: {
  records: StudentDailyAttendance[];
  tahun: number;
  bulan: number;
  t: TranslateFn;
}) {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();

  const byDate = new Map(props.records.map((item) => [item.tanggal, item]));
  const modifierDates = {
    alpa: props.records
      .filter((item) => item.status === 'alpa')
      .map((item) => parseISO(item.tanggal)),
    hadir: props.records
      .filter((item) => item.status === 'hadir')
      .map((item) => parseISO(item.tanggal)),
    izin: props.records
      .filter((item) => item.status === 'izin')
      .map((item) => parseISO(item.tanggal)),
    sakit: props.records
      .filter((item) => item.status === 'sakit')
      .map((item) => parseISO(item.tanggal)),
  };

  const selectedKey = selectedDate ? format(selectedDate, 'yyyy-MM-dd') : null;
  const selectedRecord = selectedKey ? byDate.get(selectedKey) : undefined;

  return (
    <TabsContent className="mt-3 flex flex-col items-center gap-3" value="month">
      <Calendar
        className="rounded-xl border border-border-control bg-surface p-3"
        hideNavigation
        locale={idLocale}
        mode="single"
        modifiers={modifierDates}
        modifiersClassNames={{
          alpa: STATUS_STYLE.alpa.calendar,
          hadir: STATUS_STYLE.hadir.calendar,
          izin: STATUS_STYLE.izin.calendar,
          sakit: STATUS_STYLE.sakit.calendar,
        }}
        month={new Date(props.tahun, props.bulan - 1, 1)}
        onSelect={setSelectedDate}
        selected={selectedDate}
      />
      <div className="flex flex-wrap justify-center gap-3">
        {(['hadir', 'sakit', 'izin', 'alpa'] as const).map((status) => (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-caption text-caption font-medium ${STATUS_STYLE[status].badge}`}
            key={status}
          >
            {props.t(STATUS_STYLE[status].labelKey)}
          </span>
        ))}
      </div>
      {selectedRecord ? (
        <div className="w-full rounded-xl border border-border-control bg-canvas-base px-3.5 py-2.5">
          <p className="font-label-md text-label-md font-semibold text-on-surface">
            {props.t('detail_selected_day', {
              date: format(parseISO(selectedRecord.tanggal), 'dd MMM yyyy', {
                locale: idLocale,
              }),
              status: props.t(STATUS_STYLE[selectedRecord.status].labelKey),
            })}
          </p>
          <p className="mt-0.5 font-caption text-caption text-text-muted">
            {selectedRecord.keterangan ?? props.t('detail_note_empty')}
          </p>
        </div>
      ) : null}
    </TabsContent>
  );
}

function Tab10dContent(props: { records: StudentDailyAttendance[]; t: TranslateFn }) {
  const lastTen = props.records.slice(-10);

  if (lastTen.length === 0) {
    return (
      <TabsContent className="mt-3 space-y-2" value="10d">
        <p className="py-6 text-center font-caption text-caption text-text-muted">
          {props.t('detail_no_daily')}
        </p>
      </TabsContent>
    );
  }

  return (
    <TabsContent className="mt-3 space-y-2" value="10d">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {lastTen.map((item) => (
          <div
            className={`rounded-xl border px-3 py-2 text-center ${STATUS_STYLE[item.status].badge}`}
            key={item.tanggal}
            title={item.keterangan ?? undefined}
          >
            <p className="font-caption text-caption font-bold">
              {format(parseISO(item.tanggal), 'dd MMM', { locale: idLocale })}
            </p>
            <p className="font-label-md text-label-md font-semibold">
              {props.t(STATUS_STYLE[item.status].labelKey)}
            </p>
          </div>
        ))}
      </div>
    </TabsContent>
  );
}

function TabWeekContent(props: { records: StudentDailyAttendance[]; t: TranslateFn }) {
  const groups = groupByWeek(props.records);

  if (groups.length === 0) {
    return (
      <TabsContent className="mt-3 space-y-2.5" value="week">
        <p className="py-6 text-center font-caption text-caption text-text-muted">
          {props.t('detail_no_daily')}
        </p>
      </TabsContent>
    );
  }

  return (
    <TabsContent className="mt-3 space-y-2.5" value="week">
      {groups.map((group) => (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-control bg-canvas-base px-3.5 py-2.5"
          key={group.week}
        >
          <span className="font-label-md text-label-md font-bold text-on-surface">
            {props.t('detail_week_label', { week: group.week })}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {group.items.map((item) => (
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-caption text-caption font-semibold ${STATUS_STYLE[item.status].badge}`}
                key={item.tanggal}
                title={`${item.tanggal}${item.keterangan ? ` — ${item.keterangan}` : ''}`}
              >
                <span>{item.tanggal.slice(8, 10)}</span>
                <span>{STATUS_STYLE[item.status].short}</span>
              </span>
            ))}
          </div>
        </div>
      ))}
    </TabsContent>
  );
}

function ModalBody(props: {
  recap: StudentRecap;
  dailyRecords: StudentDailyAttendance[];
  isSeeded: boolean;
  showBanner: boolean;
  bulan: number;
  tahun: number;
  onToggleSeed: () => void;
  t: TranslateFn;
}) {
  return (
    <>
      <SummaryCards recap={props.recap} t={props.t} />

      {props.showBanner ? (
        <SeedBanner isSeeded={props.isSeeded} onToggle={props.onToggleSeed} t={props.t} />
      ) : null}

      <Tabs defaultValue="month">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="month">{props.t('detail_tab_month')}</TabsTrigger>
          <TabsTrigger value="10d">{props.t('detail_tab_10d')}</TabsTrigger>
          <TabsTrigger value="week">{props.t('detail_tab_week')}</TabsTrigger>
        </TabsList>

        <TabMonthContent
          bulan={props.bulan}
          records={props.dailyRecords}
          t={props.t}
          tahun={props.tahun}
        />
        <Tab10dContent records={props.dailyRecords} t={props.t} />
        <TabWeekContent records={props.dailyRecords} t={props.t} />
      </Tabs>
    </>
  );
}

/**
 * Modal showing a student's monthly attendance profile, period switcher, and
 * daily breakdown (30-day calendar, 10-day strip, and weekly groups).
 *
 * @param props - Selected student recap, initial period, month options, and close handler.
 * @returns Accessible dialog overlay.
 */
export function PresensiStudentDetailModal(props: {
  student: StudentRecap;
  initialBulan: number;
  initialTahun: number;
  months: readonly { value: number; label: string }[];
  years: number[];
  onClose: () => void;
}) {
  const t = useTranslations('PresensiHistoriPage');
  const [bulan, setBulan] = useState(props.initialBulan);
  const [tahun, setTahun] = useState(props.initialTahun);
  const [useSeedPreview, setUseSeedPreview] = useState(Env.NEXT_PUBLIC_DEMO_MODE === 'true');

  const isInitialPeriod = bulan === props.initialBulan && tahun === props.initialTahun;

  const dailyQuery = useQuery({
    queryFn: async () => {
      const res = await listStudentDailyAttendances(props.student.student_id, bulan, tahun);
      console.log(
        'DEBUG dailyQuery result:',
        res,
        'for student_id:',
        props.student.student_id,
        'bulan:',
        bulan,
        'tahun:',
        tahun,
      );
      return res;
    },
    queryKey: ['presensi', 'histori', 'student-daily', props.student.student_id, bulan, tahun],
    retry: false,
  });

  const periodRecapQuery = useQuery({
    enabled: !isInitialPeriod,
    queryFn: async () => {
      const rows = await listStudentRecaps(bulan, tahun);
      const found = rows.find((item) => item.student_id === props.student.student_id) ?? null;
      console.log('DEBUG periodRecapQuery result:', found, 'from rows:', rows);
      return found;
    },
    queryKey: ['presensi', 'histori', 'student-recap', props.student.student_id, bulan, tahun],
    retry: false,
  });

  const activeRecap = isInitialPeriod ? props.student : periodRecapQuery.data;
  const serverDaily = dailyQuery.data ?? [];
  const seededDaily = useSeedPreview && activeRecap ? buildSeededDailyAttendances(activeRecap) : [];
  const dailyRecords = serverDaily.length > 0 ? serverDaily : seededDaily;
  const isSeeded = serverDaily.length === 0 && seededDaily.length > 0;
  const showBanner = serverDaily.length === 0 && !dailyQuery.isPending;

  const statusBadgeClass =
    activeRecap?.status_kunci === 'dikunci'
      ? 'border-status-present bg-pine-light text-pine-deep'
      : 'border-amber-gold bg-amber-surface text-amber-dark';

  const statusLabel =
    activeRecap?.status_kunci === 'dikunci' ? t('detail_status_locked') : t('detail_status_draft');

  const isBodyReady = Boolean(activeRecap);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          props.onClose();
        }
      }}
      open
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-[1.5px] border-border-control bg-surface p-6 sm:max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-3 pr-6">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(145deg,#173F36_0%,#0F2E27_100%)] font-label-md text-label-md font-bold text-amber-gold">
              {initialsOf(props.student.student_name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle
                  aria-label={t('detail_title')}
                  className="font-headline-sm text-headline-sm font-bold text-on-surface"
                >
                  {props.student.student_name}
                </DialogTitle>
                <Badge variant="outline">{props.student.class_name}</Badge>
                {activeRecap ? (
                  <Badge className={statusBadgeClass} variant="outline">
                    {statusLabel}
                  </Badge>
                ) : null}
              </div>
              <DialogDescription className="mt-0.5 font-caption text-caption text-text-muted">
                {t('detail_subtitle')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-control bg-canvas-base p-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t('filter_month')}
              className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 font-label-md text-label-md font-semibold text-on-surface"
              onChange={(event) => {
                setBulan(Number(event.target.value));
              }}
              value={bulan}
            >
              {props.months.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
            <select
              aria-label={t('filter_year')}
              className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 font-label-md text-label-md font-semibold text-on-surface"
              onChange={(event) => {
                setTahun(Number(event.target.value));
              }}
              value={tahun}
            >
              {props.years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
          {activeRecap ? (
            <span className="rounded-full bg-pine-deep px-3 py-1 font-caption text-caption font-bold text-amber-gold">
              {activeRecap.persentase_hadir}% {t('legend_hadir')}
            </span>
          ) : null}
        </div>

        {periodRecapQuery.isPending || dailyQuery.isPending ? (
          <p className="py-4 text-center font-caption text-caption text-text-muted">
            {t('loading')}
          </p>
        ) : null}

        {!dailyQuery.isPending && isBodyReady && activeRecap ? (
          <ModalBody
            bulan={bulan}
            dailyRecords={dailyRecords}
            isSeeded={isSeeded}
            onToggleSeed={() => {
              setUseSeedPreview((current) => !current);
            }}
            recap={activeRecap}
            showBanner={showBanner}
            t={t}
            tahun={tahun}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
