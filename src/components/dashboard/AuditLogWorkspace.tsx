'use client';

import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import { Link, usePathname } from '@/libs/I18nNavigation';
import { buildCsv, downloadCsv } from '@/utils/csv';

export type AuditEvent = {
  id: number;
  actor_id: number;
  action: string;
  resource_id: number | null;
  request_id: string;
  status: number | null;
  created_at: string;
};

type AuditView = 'audit' | 'requests';
type DateRange = '7d' | '14d' | '30d' | 'all';

type AuditFilter = {
  search: string;
  range: DateRange;
  action: string;
  module: string;
  status: 'all' | 'ok' | 'failed';
};

type ModuleMeta = {
  label: string;
  href?: string;
  barClass: string;
};

const PAGE_SIZE = 50;
const CARD_SHADOW = 'shadow-[0_8px_24px_rgba(23,63,54,0.05)]';

const PRESENSI_META: ModuleMeta = {
  label: 'Presensi & Regulasi',
  href: '/dashboard/rekap',
  barClass: 'bg-pine-deep',
};
const SISWA_META: ModuleMeta = {
  label: 'Master Data Siswa',
  href: '/dashboard/master-data/siswa',
  barClass: 'bg-pine-hover',
};
const GURU_META: ModuleMeta = {
  label: 'Guru & Penugasan',
  href: '/dashboard/master-data/guru-pegawai',
  barClass: 'bg-amber-gold',
};
const IMPORT_META: ModuleMeta = {
  label: 'Import/Export',
  href: '/dashboard/master-data/import-export',
  barClass: 'bg-on-primary-container',
};
const KEDISIPLINAN_META: ModuleMeta = {
  label: 'Kedisiplinan',
  href: '/dashboard/kedisiplinan',
  barClass: 'bg-status-permission',
};
const AUTH_META: ModuleMeta = {
  label: 'Autentikasi',
  barClass: 'bg-outline',
};
const SYSTEM_META: ModuleMeta = {
  label: 'Pengaturan Sistem',
  href: '/dashboard/master-data',
  barClass: 'bg-outline',
};

const MODULE_NAMES = [
  PRESENSI_META.label,
  SISWA_META.label,
  GURU_META.label,
  IMPORT_META.label,
  KEDISIPLINAN_META.label,
  AUTH_META.label,
  SYSTEM_META.label,
];

const MODULE_RULES: { keywords: string[]; meta: ModuleMeta }[] = [
  { keywords: ['auth', 'login', 'logout'], meta: AUTH_META },
  { keywords: ['attendance', 'recap', 'rekap', 'presensi', 'staff'], meta: PRESENSI_META },
  { keywords: ['discipline', 'violation', 'pelanggaran'], meta: KEDISIPLINAN_META },
  { keywords: ['import', 'export', 'letter', 'surat'], meta: IMPORT_META },
  { keywords: ['subject', 'teacher', 'guru', 'mapel', 'academic'], meta: GURU_META },
  { keywords: ['master-data', 'student', 'siswa', 'rombel'], meta: SISWA_META },
];

const RANGE_DAYS: Record<Exclude<DateRange, 'all'>, number> = {
  '7d': 7,
  '14d': 14,
  '30d': 30,
};

const RANGE_LABELS: Record<DateRange, string> = {
  '7d': '7 Hari Terakhir',
  '14d': '14 Hari Terakhir',
  '30d': '30 Hari Terakhir',
  all: 'Semua Waktu',
};

function isFailed(event: AuditEvent) {
  return event.status !== null && event.status >= 400;
}

function isSuccessCode(code: number) {
  return code >= 200 && code < 300;
}

function isClientError(code: number) {
  return code >= 400 && code < 500;
}

function isServerError(code: number) {
  return code >= 500;
}

function rawActionKind(action: string) {
  const [verb = '', path = ''] = action.split(' ');
  const upperPath = path.toUpperCase();
  if (upperPath.includes('LOGIN') || upperPath.includes('LOGOUT') || upperPath.includes('AUTH')) {
    return 'LOGIN';
  }
  if (upperPath.includes('IMPORT') || upperPath.includes('EXPORT')) {
    return 'IMPORT';
  }
  if (verb === 'POST') {
    return 'CREATE';
  }
  if (verb === 'PUT' || verb === 'PATCH') {
    return 'UPDATE';
  }
  if (verb === 'DELETE') {
    return 'DELETE';
  }
  if (verb === 'GET') {
    return 'READ';
  }
  return verb || action;
}

function actionLabel(event: AuditEvent) {
  return isFailed(event) ? 'FAILED' : rawActionKind(event.action);
}

function actionBadgeClass(label: string) {
  if (label === 'UPDATE') {
    return 'bg-status-permission text-text-primary';
  }
  if (label === 'IMPORT') {
    return 'border border-amber-gold bg-amber-surface text-amber-dark';
  }
  if (label === 'CREATE') {
    return 'bg-status-present text-text-primary';
  }
  if (label === 'FAILED') {
    return 'bg-error-container text-on-error-container';
  }
  if (label === 'DELETE') {
    return 'bg-status-absent text-text-primary';
  }
  if (label === 'LOGIN') {
    return 'bg-surface-container-high text-text-primary';
  }
  return 'bg-surface-container text-text-primary';
}

function statusBadgeClass(code: number) {
  if (isSuccessCode(code)) {
    return 'bg-status-present text-text-primary';
  }
  if (isClientError(code)) {
    return 'bg-status-sick text-text-primary';
  }
  if (isServerError(code)) {
    return 'bg-status-absent text-text-primary';
  }
  return 'bg-surface-container text-text-primary';
}

function statusLabel(event: AuditEvent) {
  if (event.status === null) {
    return 'Tertunda';
  }
  return isFailed(event) ? 'Gagal' : 'Berhasil';
}

function eventCode(event: AuditEvent) {
  const date = new Date(event.created_at);
  if (Number.isNaN(date.getTime())) {
    return `EVT-${event.id}`;
  }
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `EVT-${yyyy}${mm}${dd}-${String(event.id).padStart(4, '0')}`;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function formatShortDay(date: Date) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(date);
}

function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatTimeOnly(timestamp: number) {
  if (!timestamp) {
    return 'Belum dimuat';
  }
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(timestamp));
}

function formatPercent(count: number, total: number) {
  if (total === 0) {
    return '0%';
  }
  return `${((count / total) * 100).toFixed(1).replace('.', ',')}%`;
}

function moduleOf(action: string): ModuleMeta {
  const path = (action.split(' ')[1] ?? '').toLowerCase();
  const match = MODULE_RULES.find((rule) =>
    rule.keywords.some((keyword) => path.includes(keyword)),
  );
  return match?.meta ?? SYSTEM_META;
}

function auditStatusTone(event: AuditEvent) {
  if (isFailed(event)) {
    return 'bg-status-absent text-text-primary';
  }
  if (event.status === null) {
    return 'bg-status-sick text-text-primary';
  }
  return 'bg-status-present text-text-primary';
}

function auditStatusIcon(event: AuditEvent) {
  if (isFailed(event)) {
    return 'close';
  }
  if (event.status === null) {
    return 'schedule';
  }
  return 'check';
}

function sparkBarClass(total: number, maxDaily: number) {
  if (total > 0 && total === maxDaily) {
    return 'bg-amber-gold';
  }
  if (total > 0) {
    return 'bg-on-primary-container/60';
  }
  return 'bg-on-primary-container/25';
}

function targetSubtitle(event: AuditEvent) {
  const reqId = event.request_id || `evt-${event.id}`;
  if (isFailed(event)) {
    return `HTTP ${event.status} • ${reqId}`;
  }
  if (event.resource_id === null) {
    return `Req: ${reqId}`;
  }
  return `ID ${event.resource_id} • ${reqId}`;
}

function latestEventTime(events: AuditEvent[], fallbackMs: number) {
  let latest = fallbackMs;
  for (const event of events) {
    const time = new Date(event.created_at).getTime();
    if (!Number.isNaN(time) && time > latest) {
      latest = time;
    }
  }
  return latest;
}

function targetTitle(action: string) {
  const [, path = action] = action.split(' ');
  const cleaned = path.replace(/^\/?(?:api\/)?v1\//u, '').replaceAll('/', ' • ');
  return cleaned || action;
}

function isModificationEvent(event: AuditEvent) {
  const kind = rawActionKind(event.action);
  return kind === 'CREATE' || kind === 'UPDATE' || kind === 'DELETE' || kind === 'IMPORT';
}

function isAuthEvent(event: AuditEvent) {
  return rawActionKind(event.action) === 'LOGIN';
}

function isInDateRange(event: AuditEvent, range: DateRange, referenceMs: number) {
  if (range === 'all') {
    return true;
  }
  const time = new Date(event.created_at).getTime();
  if (Number.isNaN(time)) {
    return true;
  }
  const windowMs = RANGE_DAYS[range] * 24 * 60 * 60 * 1000;
  return referenceMs - time <= windowMs;
}

type DailyBucket = {
  key: string;
  label: string;
  modCount: number;
  authCount: number;
  failCount: number;
  total: number;
};

function buildDailyBuckets(events: AuditEvent[], days: number, anchorMs: number): DailyBucket[] {
  const buckets = new Map<string, DailyBucket>();
  const start = new Date(anchorMs);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));

  for (let i = 0; i < days; i += 1) {
    const cursor = new Date(start);
    cursor.setDate(start.getDate() + i);
    const key = dayKey(cursor);
    buckets.set(key, {
      key,
      label: formatShortDay(cursor),
      modCount: 0,
      authCount: 0,
      failCount: 0,
      total: 0,
    });
  }

  for (const event of events) {
    const date = new Date(event.created_at);
    if (Number.isNaN(date.getTime())) {
      continue;
    }
    const bucket = buckets.get(dayKey(date));
    if (!bucket) {
      continue;
    }
    bucket.total += 1;
    if (isFailed(event)) {
      bucket.failCount += 1;
    } else if (isAuthEvent(event)) {
      bucket.authCount += 1;
    } else {
      bucket.modCount += 1;
    }
  }

  return [...buckets.values()];
}

function buildModuleDistribution(events: AuditEvent[]) {
  const counts = new Map<string, { meta: ModuleMeta; count: number }>();
  for (const event of events) {
    const meta = moduleOf(event.action);
    const current = counts.get(meta.label);
    if (current) {
      current.count += 1;
    } else {
      counts.set(meta.label, { meta, count: 1 });
    }
  }
  return [...counts.values()].toSorted((a, b) => b.count - a.count).slice(0, 5);
}

function AuditTabs(props: { view: AuditView }) {
  const tabs: { key: AuditView; label: string; href: string }[] = [
    { key: 'audit', label: 'Audit Log', href: '/dashboard/audit-log' },
    { key: 'requests', label: 'Request Log', href: '/dashboard/audit-log/request-log' },
  ];
  return (
    <nav
      aria-label="Navigasi Audit"
      className="flex items-center gap-1 border-b border-border-subtle"
    >
      {tabs.map((tab) => (
        <Link
          aria-current={props.view === tab.key ? 'page' : undefined}
          className={`-mb-px border-b-2 px-4 py-3 font-label-md text-label-md transition-colors ${
            props.view === tab.key
              ? 'border-pine-deep font-semibold text-pine-deep'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
          href={tab.href}
          key={tab.key}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

function EventDetailDrawer(props: {
  event: AuditEvent;
  onClose: () => void;
  onFilterActor: (actorId: number) => void;
}) {
  const [showJson, setShowJson] = useState(false);
  const { event } = props;
  const label = actionLabel(event);
  const mod = moduleOf(event.action);
  const code = eventCode(event);
  const [httpMethod = '—', endpoint = event.action] = event.action.split(' ');
  const requestCorrelation = event.request_id || `evt-${event.id}`;

  const fields = [
    { name: 'action / endpoint', before: 'Request Masuk', after: event.action },
    {
      name: 'status_http',
      before: 'Tertunda (pending)',
      after:
        event.status === null ? 'Belum terkonfirmasi' : `${event.status} (${statusLabel(event)})`,
    },
  ];

  return (
    <dialog
      aria-label={`Detail event ${code}`}
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none justify-end bg-transparent p-0"
      open
    >
      <button
        aria-label="Tutup panel inspeksi"
        className="fixed inset-0 bg-primary/20 backdrop-blur-[2px] transition-opacity duration-200"
        onClick={props.onClose}
        type="button"
      />
      <aside className="relative z-10 flex h-full w-full max-w-[580px] flex-col justify-between border-l border-border-control bg-surface-card shadow-[0_16px_40px_rgba(17,24,22,0.12)]">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border-subtle bg-surface-card px-6 py-6">
          <div>
            <p className="mb-1 font-eyebrow text-eyebrow text-text-muted uppercase">
              INSPEKSI EVENT AUDIT • READ-ONLY
            </p>
            <h2 className="mb-2 font-headline-sm text-headline-sm text-text-primary">
              Detail Perubahan Data
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-border-subtle bg-canvas-base px-2.5 py-1 font-caption text-caption text-text-muted tabular-nums">
                Event ID: {code}
              </span>
              <span
                className={`rounded-full px-2.5 py-1 font-caption text-caption font-semibold ${actionBadgeClass(label)}`}
              >
                {label}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-caption text-caption ${auditStatusTone(event)}`}
              >
                <MasterIcon className="text-[14px]" name={auditStatusIcon(event)} />
                {statusLabel(event)}
              </span>
            </div>
          </div>
          <button
            aria-label="Tutup Inspector"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-control bg-surface-card text-text-muted transition-colors hover:bg-canvas-base hover:text-text-primary active:scale-[0.98]"
            onClick={props.onClose}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto bg-canvas-base/50 px-6 py-6">
          <section>
            <h3 className="mb-2 font-eyebrow text-eyebrow text-text-muted uppercase">
              Identitas Event &amp; Aktor
            </h3>
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border-subtle bg-surface-card p-4 sm:grid-cols-2">
              <div>
                <p className="mb-0.5 font-caption text-caption text-text-muted">Waktu Kejadian</p>
                <p className="font-label-md text-label-md font-semibold text-text-primary">
                  {formatDate(event.created_at)} WIB
                </p>
              </div>
              <div>
                <p className="mb-0.5 font-caption text-caption text-text-muted">Aktor</p>
                <p className="font-label-md text-label-md font-semibold text-text-primary">
                  Akun #{event.actor_id}
                </p>
                <p className="font-caption text-caption text-text-muted">ID Aktor Sistem</p>
              </div>
              <div>
                <p className="mb-0.5 font-caption text-caption text-text-muted">Modul</p>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-label-md text-label-md font-semibold text-text-primary">
                    {mod.label}
                  </p>
                  {mod.href ? (
                    <Link
                      className="inline-flex items-center gap-0.5 font-caption text-caption font-semibold text-pine-deep hover:underline"
                      href={mod.href}
                    >
                      Buka
                      <MasterIcon className="text-[13px]" name="arrow_forward" />
                    </Link>
                  ) : null}
                </div>
              </div>
              <div>
                <p className="mb-0.5 font-caption text-caption text-text-muted">Target Entitas</p>
                <p className="font-label-md text-label-md font-semibold text-text-primary">
                  {targetTitle(event.action)}
                  {event.resource_id === null ? '' : ` (ID: ${event.resource_id})`}
                </p>
              </div>
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-eyebrow text-eyebrow text-text-muted uppercase">
                Perbandingan Perubahan
              </h3>
              <span className="rounded-full bg-pine-light px-2.5 py-0.5 font-caption text-caption text-pine-deep">
                {fields.length} Field Tercatat
              </span>
            </div>
            <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-card">
              <div className="flex items-center justify-between border-b border-border-subtle bg-surface-container-low px-4 py-3">
                <span className="font-label-md text-label-md font-semibold text-text-primary">
                  Ringkasan Eksekusi ({httpMethod})
                </span>
                <span className="font-mono text-caption text-text-muted">{endpoint}</span>
              </div>
              <div className="divide-y divide-border-subtle">
                {fields.map((field) => (
                  <div className="space-y-2 p-4" key={field.name}>
                    <div className="font-caption text-caption text-text-muted">{field.name}</div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-xl border border-status-absent/60 bg-status-absent/25 px-3 py-2">
                        <span className="mb-0.5 block font-caption text-caption text-on-error-container">
                          SEBELUM (BEFORE)
                        </span>
                        <span className="font-label-md text-label-md text-text-primary">
                          {field.before}
                        </span>
                      </div>
                      <div className="rounded-xl border border-status-present bg-status-present/40 px-3 py-2">
                        <span className="mb-0.5 block font-caption text-caption text-pine-deep">
                          SESUDAH (AFTER)
                        </span>
                        <span className="font-label-md text-label-md font-semibold break-all text-text-primary">
                          {field.after}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-border-subtle bg-surface-container-low">
                <button
                  aria-expanded={showJson}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left transition-colors hover:bg-surface-container"
                  onClick={() => {
                    setShowJson((prev) => !prev);
                  }}
                  type="button"
                >
                  <span className="flex items-center gap-1.5 font-caption text-caption font-semibold text-pine-deep">
                    <MasterIcon className="text-[16px]" name="code" />
                    Raw JSON Payload
                  </span>
                  <MasterIcon
                    className={`text-[18px] text-text-muted transition-transform duration-150 ${showJson ? 'rotate-180' : ''}`}
                    name="expand_more"
                  />
                </button>
                {showJson ? (
                  <div className="px-4 pb-4">
                    <pre className="overflow-x-auto rounded-xl bg-pine-deep p-3 font-mono text-caption leading-relaxed text-on-primary">
                      {JSON.stringify(
                        {
                          event_id: code,
                          action: label,
                          raw_action: event.action,
                          actor_id: event.actor_id,
                          module: mod.label,
                          resource_id: event.resource_id,
                          request_id: requestCorrelation,
                          status: event.status,
                          created_at: event.created_at,
                        },
                        null,
                        2,
                      )}
                    </pre>
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          <section>
            <h3 className="mb-2 font-eyebrow text-eyebrow text-text-muted uppercase">
              Metadata Tambahan
            </h3>
            <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface-card p-4">
              <div>
                <p className="mb-1 font-caption text-caption text-text-muted">
                  Alasan / Keterangan
                </p>
                <p className="font-label-md text-label-md text-text-primary">
                  Tindakan {label} tercatat otomatis pada modul {mod.label}.
                  {event.resource_id === null
                    ? ' Tidak ada ID entitas spesifik.'
                    : ` Menargetkan entitas ID ${event.resource_id}.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2">
                <span className="font-caption text-caption text-text-muted">
                  Correlation / Request ID:{' '}
                  <span className="font-mono font-semibold text-text-primary">
                    {requestCorrelation}
                  </span>
                </span>
                <Link
                  className="font-caption text-caption font-semibold text-pine-deep hover:underline"
                  href={`/dashboard/audit-log/request-log?q=${encodeURIComponent(requestCorrelation)}`}
                >
                  Lihat di Request Log →
                </Link>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-gold bg-amber-surface px-3.5 py-2.5">
                <MasterIcon className="mt-0.5 shrink-0 text-[18px] text-amber-dark" name="lock" />
                <p className="font-caption text-caption text-amber-dark">
                  Catatan audit ini bersifat permanen dan tidak dapat diubah atau dihapus.
                </p>
              </div>
            </div>
          </section>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-card px-6 py-4">
          <button
            className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:bg-canvas-base active:scale-[0.98]"
            onClick={() => {
              props.onFilterActor(event.actor_id);
              props.onClose();
            }}
            type="button"
          >
            Filter Aktivitas Aktor Ini
          </button>
          <button
            className="h-11 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary transition-colors hover:bg-pine-hover active:scale-[0.98]"
            onClick={props.onClose}
            type="button"
          >
            Tutup Inspector
          </button>
        </div>
      </aside>
    </dialog>
  );
}

function filterAuditEvents(events: AuditEvent[], filter: AuditFilter) {
  const query = filter.search.trim().toLowerCase();
  return events
    .filter((event) => filter.action === 'all' || actionLabel(event) === filter.action)
    .filter((event) => filter.module === 'all' || moduleOf(event.action).label === filter.module)
    .filter((event) => {
      if (filter.status === 'all') {
        return true;
      }
      return filter.status === 'failed' ? isFailed(event) : !isFailed(event);
    })
    .filter(
      (event) =>
        query.length === 0 ||
        `${eventCode(event)} ${event.action} ${event.request_id} ${event.actor_id} ${event.resource_id ?? ''} ${moduleOf(event.action).label}`
          .toLowerCase()
          .includes(query),
    );
}

function ActivityAnalyticsSection(props: {
  dailyBuckets: DailyBucket[];
  maxDaily: number;
  chartDays: number;
  rangeSummary: string;
  uniqueTickIndices: number[];
  moduleDistribution: { meta: ModuleMeta; count: number }[];
  totalCount: number;
}) {
  return (
    <section className="grid grid-cols-1 gap-gutter lg:grid-cols-12">
      <div
        className={`rounded-[20px] border border-border-subtle bg-surface-card p-space-lg lg:col-span-8 ${CARD_SHADOW}`}
      >
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-headline-sm text-headline-sm text-text-primary">
              Volume Aktivitas Harian
            </h2>
            <p className="mt-0.5 font-caption text-caption text-text-muted">
              Distribusi {props.chartDays} hari ({props.rangeSummary})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-caption text-caption text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-pine-deep" />
              Modifikasi Data
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-gold" />
              Autentikasi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-status-absent" />
              Gagal
            </span>
          </div>
        </div>

        <div
          className="grid h-44 items-end gap-2 border-b border-border-subtle pt-4 pb-2"
          style={{ gridTemplateColumns: `repeat(${props.dailyBuckets.length}, minmax(0, 1fr))` }}
        >
          {props.dailyBuckets.map((bucket) => {
            const modH =
              bucket.modCount > 0
                ? Math.max(8, Math.round((bucket.modCount / props.maxDaily) * 100))
                : 0;
            const authH =
              bucket.authCount > 0
                ? Math.max(8, Math.round((bucket.authCount / props.maxDaily) * 100))
                : 0;
            const failH =
              bucket.failCount > 0
                ? Math.max(6, Math.round((bucket.failCount / props.maxDaily) * 100))
                : 0;
            return (
              <div
                className="flex h-full flex-col items-center justify-end gap-0.5"
                key={bucket.key}
                title={`${bucket.label}: ${bucket.total} event`}
              >
                {bucket.total === 0 ? (
                  <div className="h-1 w-full max-w-[20px] rounded-sm bg-surface-container" />
                ) : (
                  <>
                    {failH > 0 ? (
                      <div
                        className="w-full max-w-[20px] rounded-t-sm bg-status-absent"
                        style={{ height: `${failH}%` }}
                      />
                    ) : null}
                    {authH > 0 ? (
                      <div
                        className={`w-full max-w-[20px] bg-amber-gold ${failH === 0 ? 'rounded-t-sm' : ''} ${modH === 0 ? 'rounded-b-sm' : ''}`}
                        style={{ height: `${authH}%` }}
                      />
                    ) : null}
                    {modH > 0 ? (
                      <div
                        className={`w-full max-w-[20px] rounded-b-sm bg-pine-deep ${failH === 0 && authH === 0 ? 'rounded-t-sm' : ''}`}
                        style={{ height: `${modH}%` }}
                      />
                    ) : null}
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between font-caption text-caption text-text-muted">
          {props.uniqueTickIndices.map((idx) => (
            <span key={props.dailyBuckets[idx]?.key ?? idx}>{props.dailyBuckets[idx]?.label}</span>
          ))}
        </div>
      </div>

      <div
        className={`flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-space-lg lg:col-span-4 ${CARD_SHADOW}`}
      >
        <div>
          <h2 className="font-headline-sm text-headline-sm text-text-primary">
            Distribusi per Modul
          </h2>
          <p className="mt-0.5 font-caption text-caption text-text-muted">
            Proporsi aktivitas berdasarkan domain
          </p>
        </div>
        {props.moduleDistribution.length === 0 ? (
          <p className="py-8 text-center font-caption text-caption text-text-muted">
            Belum ada aktivitas pada rentang ini.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {props.moduleDistribution.map((entry) => {
              const pct =
                props.totalCount === 0 ? 0 : Math.round((entry.count / props.totalCount) * 100);
              return (
                <div key={entry.meta.label}>
                  <div className="mb-1.5 flex justify-between font-caption text-caption">
                    <span className="font-medium text-text-primary">{entry.meta.label}</span>
                    <span className="font-semibold text-pine-deep tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-low">
                    <div
                      className={`h-full rounded-full ${entry.meta.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function AuditLogView(props: {
  events: AuditEvent[];
  loading: boolean;
  error: boolean;
  updatedAt: number;
  pageNumber: number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onRefresh: () => void;
}) {
  const [filter, setFilter] = useState<AuditFilter>({
    action: 'all',
    module: 'all',
    range: '14d',
    search: '',
    status: 'all',
  });
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const referenceMs = latestEventTime(props.events, props.updatedAt);

  const rangeEvents = props.events.filter((event) =>
    isInDateRange(event, filter.range, referenceMs),
  );
  const filtered = filterAuditEvents(rangeEvents, filter);

  const totalCount = rangeEvents.length;
  const modCount = rangeEvents.filter(
    (event) => !isFailed(event) && isModificationEvent(event),
  ).length;
  const authCount = rangeEvents.filter((event) => !isFailed(event) && isAuthEvent(event)).length;
  const failCount = rangeEvents.filter((event) => isFailed(event)).length;

  const chartDays = filter.range === 'all' ? 14 : RANGE_DAYS[filter.range];
  const dailyBuckets = buildDailyBuckets(rangeEvents, chartDays, referenceMs);
  const maxDaily = Math.max(1, ...dailyBuckets.map((bucket) => bucket.total));
  const tickIndices = [
    0,
    Math.floor((dailyBuckets.length - 1) * 0.25),
    Math.floor((dailyBuckets.length - 1) * 0.5),
    Math.floor((dailyBuckets.length - 1) * 0.75),
    dailyBuckets.length - 1,
  ];
  const uniqueTickIndices = [...new Set(tickIndices.filter((idx) => idx >= 0))];

  const moduleDistribution = buildModuleDistribution(rangeEvents);
  const dateRangeStart = dailyBuckets[0]?.label ?? '';
  const dateRangeEnd = dailyBuckets.at(-1)?.label ?? '';
  const rangeSummary =
    dateRangeStart && dateRangeEnd
      ? `${dateRangeStart}–${dateRangeEnd}`
      : RANGE_LABELS[filter.range];

  const exportCsv = () => {
    const header = [
      'EVENT ID',
      'WAKTU',
      'AKTOR',
      'ACTION',
      'MODUL',
      'TARGET',
      'REQUEST ID',
      'STATUS',
    ];
    const rows = filtered.map((event) => [
      eventCode(event),
      formatDate(event.created_at),
      `Akun #${event.actor_id}`,
      actionLabel(event),
      moduleOf(event.action).label,
      event.resource_id === null ? event.action : `${event.action} (ID: ${event.resource_id})`,
      event.request_id || `evt-${event.id}`,
      statusLabel(event),
    ]);
    downloadCsv(buildCsv([header, ...rows]), 'Audit_Log_Attendly.csv');
  };

  return (
    <div className="space-y-8">
      {/* 1. Page Introduction */}
      <section className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl space-y-2">
          <div className="font-eyebrow text-eyebrow tracking-widest text-text-muted uppercase">
            GOVERNANCE &amp; ROOT • AUDIT LOG
          </div>
          <h1 className="font-headline-lg text-headline-lg text-text-primary">Audit Log</h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Telusuri aktivitas, perubahan data, dan tindakan administratif yang terjadi di seluruh
            sistem Attendly.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-card px-3.5 py-2">
            <MasterIcon className="text-[18px] text-pine-deep" name="date_range" />
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              {RANGE_LABELS[filter.range]}
            </span>
          </div>
          <button
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-caption text-caption text-text-muted transition-colors hover:bg-surface-container-low hover:text-text-primary"
            onClick={props.onRefresh}
            title="Muat ulang data audit"
            type="button"
          >
            <MasterIcon className="text-[15px]" name="refresh" />
            Terakhir diperbarui: {formatTimeOnly(props.updatedAt)}
          </button>
          <button
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary transition-all hover:-translate-y-0.5 hover:bg-pine-hover active:scale-[0.98]"
            onClick={exportCsv}
            type="button"
          >
            <MasterIcon className="text-[18px]" name="download" />
            <span>Ekspor Audit (CSV)</span>
          </button>
        </div>
      </section>

      {/* 2. Asymmetric Audit Overview */}
      <section className="grid grid-cols-1 gap-gutter lg:grid-cols-12">
        <div
          className={`relative flex flex-col justify-between overflow-hidden rounded-[20px] bg-pine-deep p-space-lg text-on-primary lg:col-span-5 ${CARD_SHADOW}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-eyebrow text-eyebrow text-on-primary-container uppercase">
                Total Aktivitas Tercatat
              </span>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-headline-xl text-headline-xl text-on-primary tabular-nums">
                  {props.loading ? '…' : totalCount.toLocaleString('id-ID')}
                </span>
                <span className="font-headline-sm text-headline-sm text-amber-gold">Event</span>
              </div>
              <p className="mt-1 font-label-md text-label-md text-on-primary-container">
                {RANGE_LABELS[filter.range]} • Halaman {props.pageNumber}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-hover text-amber-gold">
              <MasterIcon className="text-[22px]" name="shield_lock" />
            </div>
          </div>

          <div className="my-6">
            <div aria-hidden="true" className="flex h-12 items-end gap-1.5">
              {dailyBuckets.slice(-14).map((bucket) => {
                const heightPct =
                  bucket.total === 0
                    ? 12
                    : Math.max(20, Math.round((bucket.total / maxDaily) * 100));
                return (
                  <div
                    className={`flex-1 rounded-t-sm transition-colors ${sparkBarClass(bucket.total, maxDaily)}`}
                    key={bucket.key}
                    style={{ height: `${heightPct}%` }}
                    title={`${bucket.label}: ${bucket.total} event`}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-on-primary-container/25 pt-3">
            <span className="inline-flex items-center gap-1.5 font-caption text-caption text-amber-gold">
              <MasterIcon className="text-[15px]" name="lock" />
              Catatan Imutabel • Read-Only
            </span>
            <span className="font-caption text-caption text-on-primary-container">
              {props.events.length} event dimuat
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-gutter sm:grid-cols-3 lg:col-span-7">
          <div
            className={`flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pine-light text-pine-deep">
                <MasterIcon className="text-[20px]" name="edit_document" />
              </span>
              <span className="rounded-full bg-pine-light px-2.5 py-0.5 font-caption text-caption text-pine-deep tabular-nums">
                {formatPercent(modCount, totalCount)}
              </span>
            </div>
            <div className="mt-4">
              <div className="font-label-md text-label-md text-text-muted">Modifikasi Data</div>
              <div className="mt-1 font-headline-sm text-headline-sm text-text-primary tabular-nums">
                {props.loading ? '…' : `${modCount} event`}
              </div>
              <div className="mt-1 font-caption text-caption text-text-muted">
                CREATE / UPDATE / DELETE
              </div>
            </div>
          </div>

          <div
            className={`flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-surface text-amber-dark">
                <MasterIcon className="text-[20px]" name="passkey" />
              </span>
              <span className="rounded-full bg-amber-surface px-2.5 py-0.5 font-caption text-caption text-amber-dark tabular-nums">
                {formatPercent(authCount, totalCount)}
              </span>
            </div>
            <div className="mt-4">
              <div className="font-label-md text-label-md text-text-muted">Autentikasi</div>
              <div className="mt-1 font-headline-sm text-headline-sm text-text-primary tabular-nums">
                {props.loading ? '…' : `${authCount} event`}
              </div>
              <div className="mt-1 font-caption text-caption text-text-muted">LOGIN / LOGOUT</div>
            </div>
          </div>

          <div
            className={`flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-space-lg ${CARD_SHADOW}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-error-container text-on-error-container">
                <MasterIcon className="text-[20px]" name="error" />
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-error-container px-2.5 py-0.5 font-caption text-caption text-on-error-container tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-error" />
                {formatPercent(failCount, totalCount)}
              </span>
            </div>
            <div className="mt-4">
              <div className="font-label-md text-label-md text-text-muted">Event Gagal</div>
              <div className="mt-1 font-headline-sm text-headline-sm text-error tabular-nums">
                {props.loading ? '…' : `${failCount} event`}
              </div>
              <div className="mt-1 font-caption text-caption text-text-muted">
                Status HTTP 4xx / 5xx
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Activity Analytics */}
      <ActivityAnalyticsSection
        chartDays={chartDays}
        dailyBuckets={dailyBuckets}
        maxDaily={maxDaily}
        moduleDistribution={moduleDistribution}
        rangeSummary={rangeSummary}
        totalCount={totalCount}
        uniqueTickIndices={uniqueTickIndices}
      />

      {/* 4. Filter Workspace & Audit Event Explorer */}
      <section
        className={`overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card ${CARD_SHADOW}`}
      >
        <div className="space-y-4 border-b border-border-subtle p-space-lg">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-headline-sm text-headline-sm text-text-primary">
                Audit Event Explorer
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-gold bg-amber-surface px-3 py-1 font-caption text-caption text-amber-dark">
                <MasterIcon className="text-[14px]" name="verified" />
                Log bersifat imutabel (hanya-baca)
              </span>
            </div>
            <button
              className="self-start font-label-md text-label-md text-pine-deep hover:underline sm:self-auto"
              onClick={() => {
                setFilter({
                  action: 'all',
                  module: 'all',
                  range: '14d',
                  search: '',
                  status: 'all',
                });
              }}
              type="button"
            >
              Reset Filter
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative sm:col-span-2 lg:col-span-4">
              <MasterIcon
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-text-muted"
                name="search"
              />
              <input
                className="h-11 w-full rounded-xl border border-border-control bg-surface-card pr-4 pl-9 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
                onChange={(event) => {
                  const { value } = event.currentTarget;
                  setFilter((prev) => ({ ...prev, search: value }));
                }}
                placeholder="Cari aktor, target entitas, atau event ID..."
                type="text"
                value={filter.search}
              />
            </div>
            <select
              aria-label="Filter Rentang Waktu"
              className="h-11 rounded-xl border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none lg:col-span-2"
              onChange={(event) => {
                const { value } = event.currentTarget;
                if (value === '7d' || value === '14d' || value === '30d' || value === 'all') {
                  setFilter((prev) => ({ ...prev, range: value }));
                }
              }}
              value={filter.range}
            >
              <option value="14d">14 Hari Terakhir</option>
              <option value="7d">7 Hari Terakhir</option>
              <option value="30d">30 Hari Terakhir</option>
              <option value="all">Semua Waktu</option>
            </select>
            <select
              aria-label="Filter Action"
              className="h-11 rounded-xl border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none lg:col-span-2"
              onChange={(event) => {
                const { value } = event.currentTarget;
                setFilter((prev) => ({ ...prev, action: value }));
              }}
              value={filter.action}
            >
              <option value="all">Semua Action</option>
              <option value="UPDATE">UPDATE</option>
              <option value="CREATE">CREATE</option>
              <option value="IMPORT">IMPORT</option>
              <option value="LOGIN">LOGIN</option>
              <option value="DELETE">DELETE</option>
              <option value="READ">READ</option>
              <option value="FAILED">FAILED</option>
            </select>
            <select
              aria-label="Filter Modul"
              className="h-11 rounded-xl border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none lg:col-span-2"
              onChange={(event) => {
                const { value } = event.currentTarget;
                setFilter((prev) => ({ ...prev, module: value }));
              }}
              value={filter.module}
            >
              <option value="all">Semua Modul</option>
              {MODULE_NAMES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter Status"
              className="h-11 rounded-xl border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none lg:col-span-2"
              onChange={(event) => {
                const { value } = event.currentTarget;
                setFilter((prev) => ({
                  ...prev,
                  status: value === 'ok' || value === 'failed' ? value : 'all',
                }));
              }}
              value={filter.status}
            >
              <option value="all">Semua Status</option>
              <option value="ok">Berhasil</option>
              <option value="failed">Gagal</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-container-low font-eyebrow text-eyebrow text-text-muted uppercase">
                <th className="px-6 py-3.5">WAKTU</th>
                <th className="px-4 py-3.5">AKTOR</th>
                <th className="px-4 py-3.5">ACTION</th>
                <th className="px-4 py-3.5">MODUL</th>
                <th className="px-4 py-3.5">TARGET ENTITAS</th>
                <th className="px-4 py-3.5">STATUS</th>
                <th className="px-6 py-3.5 text-right">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle font-label-md text-label-md">
              {props.loading ? (
                <tr>
                  <td className="px-6 py-8 text-center text-text-muted" colSpan={7}>
                    Memuat event audit…
                  </td>
                </tr>
              ) : null}
              {props.error ? (
                <tr>
                  <td className="px-6 py-8 text-center text-error" colSpan={7}>
                    Audit log gagal dimuat.
                  </td>
                </tr>
              ) : null}
              {!props.loading && !props.error && filtered.length === 0 ? (
                <tr>
                  <td className="px-6 py-8 text-center text-text-muted" colSpan={7}>
                    Tidak ada event yang cocok.
                  </td>
                </tr>
              ) : null}
              {!props.loading &&
                !props.error &&
                filtered.map((event) => {
                  const label = actionLabel(event);
                  const mod = moduleOf(event.action);
                  const failed = isFailed(event);
                  const isActive = selected?.id === event.id;
                  return (
                    <tr
                      className={`transition-colors duration-150 ${isActive ? 'bg-pine-light/70' : 'hover:bg-canvas-base'}`}
                      key={event.id}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-text-primary">
                          {formatDate(event.created_at)}
                        </div>
                        <div className="font-caption text-caption text-text-muted tabular-nums">
                          {eventCode(event)}
                        </div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="font-semibold text-text-primary">
                          Akun #{event.actor_id}
                        </div>
                        <div className="font-caption text-caption text-text-muted">ID Aktor</div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 font-caption text-caption font-medium ${actionBadgeClass(label)}`}
                        >
                          {label}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-on-surface-variant">
                        {mod.label}
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-medium text-text-primary">
                          {targetTitle(event.action)}
                        </div>
                        <div
                          className={`font-caption text-caption ${failed ? 'text-error' : 'text-text-muted'}`}
                        >
                          {targetSubtitle(event)}
                        </div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-caption text-caption ${auditStatusTone(event)}`}
                        >
                          <MasterIcon className="text-[14px]" name={auditStatusIcon(event)} />
                          {statusLabel(event)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <button
                          className="inline-flex items-center gap-1 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:text-pine-hover"
                          onClick={() => {
                            setSelected(event);
                          }}
                          type="button"
                        >
                          Inspeksi
                          <MasterIcon className="text-[16px]" name="chevron_right" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-border-subtle bg-surface-container-low px-6 py-4 sm:flex-row">
          <span className="font-label-md text-label-md text-text-muted">
            Menampilkan {filtered.length} dari {props.events.length} event pada halaman{' '}
            {props.pageNumber}
          </span>
          <div className="flex items-center gap-2">
            <button
              className="h-9 rounded-lg border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary transition-colors hover:bg-pine-light disabled:opacity-50"
              disabled={!props.canPrev}
              onClick={props.onPrev}
              type="button"
            >
              Sebelumnya
            </button>
            <span className="flex h-9 min-w-9 items-center justify-center rounded-lg bg-pine-deep px-2 font-label-md text-label-md font-semibold text-on-primary tabular-nums">
              {props.pageNumber}
            </span>
            <button
              className="h-9 rounded-lg border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary transition-colors hover:bg-pine-light disabled:opacity-50"
              disabled={!props.canNext}
              onClick={props.onNext}
              type="button"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>

      {selected ? (
        <EventDetailDrawer
          event={selected}
          onClose={() => {
            setSelected(null);
          }}
          onFilterActor={(actorId) => {
            setFilter((prev) => ({ ...prev, search: String(actorId) }));
          }}
        />
      ) : null}
    </div>
  );
}

function RequestLogView(props: { events: AuditEvent[]; loading: boolean; error: boolean }) {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [method, setMethod] = useState('all');
  const [status, setStatus] = useState('all');
  const query = search.trim().toLowerCase();
  const requests = props.events.map((event) => ({
    accountId: `USR-${event.actor_id}`,
    endpoint: event.action,
    event,
    method: event.action.split(' ')[0] ?? 'GET',
    requestId: event.request_id || `evt-${event.id}`,
    status: event.status,
  }));
  const filtered = requests
    .filter((item) => method === 'all' || item.method === method)
    .filter((item) => {
      if (status === 'all') {
        return true;
      }
      const code = item.status ?? 0;
      if (status === '2xx') {
        return isSuccessCode(code);
      }
      if (status === '4xx') {
        return isClientError(code);
      }
      return isServerError(code);
    })
    .filter(
      (item) =>
        query.length === 0 ||
        `${item.requestId} ${item.endpoint} ${item.accountId}`.toLowerCase().includes(query),
    );
  const success = requests.filter((item) => isSuccessCode(item.status ?? 0)).length;
  const errors = requests.length - success;

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <span className="mb-2 block font-eyebrow text-eyebrow tracking-widest text-pine-deep uppercase">
            GOVERNANCE &amp; ROOT • REQUEST LOG
          </span>
          <h1 className="font-headline-lg text-headline-lg text-text-primary">Request Log</h1>
          <p className="mt-2 font-body-md text-body-md text-text-muted">
            Pantau lalu lintas HTTP request, performa endpoint API, status respons, durasi, dan
            pelacakan error sistem secara terpisah dari Audit Log.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-4">
        <div className="flex flex-col justify-between gap-4 rounded-[20px] bg-pine-deep p-6 text-on-primary lg:col-span-2">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-on-primary-container uppercase">
              TOTAL HTTP REQUESTS
            </span>
            <MasterIcon className="text-[20px] text-amber-gold" name="monitoring" />
          </div>
          <span className="font-headline-xl text-headline-xl leading-none text-amber-gold tabular-nums">
            {props.loading ? '…' : requests.length}
          </span>
          <p className="font-caption text-caption text-on-primary-container">
            Request tercatat pada halaman ini
          </p>
        </div>
        <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-text-muted uppercase">2xx Sukses</span>
            <MasterIcon className="text-[20px] text-pine-deep" name="check_circle" />
          </div>
          <p className="mt-3 font-headline-sm text-headline-sm text-pine-deep tabular-nums">
            {success}
          </p>
          <p className="font-caption text-caption text-text-muted">request berhasil</p>
        </div>
        <div className="rounded-[20px] border border-amber-gold bg-amber-surface p-6">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-amber-dark uppercase">
              Error 4xx / 5xx
            </span>
            <MasterIcon className="text-[20px] text-amber-dark" name="error_outline" />
          </div>
          <p className="mt-3 font-headline-sm text-headline-sm text-amber-dark tabular-nums">
            {errors}
          </p>
          <p className="font-caption text-caption text-amber-dark">request error</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card">
        <div className="flex flex-col gap-3 border-b border-border-subtle px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="font-headline-sm text-headline-sm text-text-primary">
                Request Log Explorer
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-pine-light px-2.5 py-1 font-caption text-caption text-pine-deep">
                <MasterIcon className="text-[14px]" name="lock" />
                Read-only
              </span>
            </div>
            <span className="font-caption text-caption text-text-muted">
              Menampilkan {filtered.length} dari {requests.length} request
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-64 flex-1">
              <MasterIcon
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-text-muted"
                name="search"
              />
              <input
                className="h-10 w-full rounded-xl border border-border-control bg-surface-card pr-3 pl-9 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:outline-none"
                onChange={(event) => {
                  setSearch(event.currentTarget.value);
                }}
                placeholder="Cari request ID, endpoint, atau akun..."
                type="text"
                value={search}
              />
            </div>
            <select
              aria-label="Filter Method"
              className="h-10 rounded-xl border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary"
              onChange={(event) => {
                setMethod(event.currentTarget.value);
              }}
              value={method}
            >
              <option value="all">Method: Semua</option>
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>
            <select
              aria-label="Filter Status"
              className="h-10 rounded-xl border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary"
              onChange={(event) => {
                setStatus(event.currentTarget.value);
              }}
              value={status}
            >
              <option value="all">Status: Semua</option>
              <option value="2xx">2xx Sukses</option>
              <option value="4xx">4xx Client Error</option>
              <option value="5xx">5xx Server Error</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-canvas-base">
                {[
                  'Timestamp',
                  'Request ID',
                  'Method',
                  'API Endpoint',
                  'Account ID',
                  'Status Code',
                  'Durasi (ms)',
                ].map((label) => (
                  <th
                    className="px-4 py-3.5 font-caption text-caption whitespace-nowrap text-text-muted"
                    key={label}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {props.loading ? (
                <tr>
                  <td className="px-6 py-8 text-center text-sm text-text-muted" colSpan={7}>
                    Memuat request log…
                  </td>
                </tr>
              ) : null}
              {props.error ? (
                <tr>
                  <td className="px-6 py-8 text-center text-sm text-error" colSpan={7}>
                    Request log gagal dimuat.
                  </td>
                </tr>
              ) : null}
              {!props.loading && !props.error && filtered.length === 0 ? (
                <tr>
                  <td className="px-6 py-8 text-center text-sm text-text-muted" colSpan={7}>
                    Tidak ada request yang cocok.
                  </td>
                </tr>
              ) : null}
              {!props.loading &&
                !props.error &&
                filtered.map((item) => {
                  const code = item.status ?? 0;
                  return (
                    <tr className="hover:bg-canvas-base" key={item.event.id}>
                      <td className="px-4 py-4 font-label-md text-label-md whitespace-nowrap text-text-primary">
                        {formatDate(item.event.created_at)}
                      </td>
                      <td className="px-4 py-4 font-caption font-mono text-caption whitespace-nowrap text-pine-deep">
                        {item.requestId}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-full bg-surface-container px-2.5 py-0.5 font-caption text-caption font-semibold text-text-primary">
                          {item.method}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-caption font-mono text-caption text-text-primary">
                        {item.endpoint}
                      </td>
                      <td className="px-4 py-4 font-caption text-caption whitespace-nowrap text-text-muted">
                        {item.accountId}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-caption text-caption ${statusBadgeClass(code)}`}
                        >
                          {item.status === null ? 'pending' : `${code}`}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right font-caption text-caption text-text-muted tabular-nums">
                        —
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/**
 * Stitch screens "Audit Log & Activity Investigation Center" (#27), "Audit Detail Inspector"
 * (#28), and "Request Log" (#26): audit log explorer with analytics, pagination, inspection
 * drawer, and a correlated read-only request log view backed by `/api/backend/v1/audit-log`.
 *
 * @returns The audit log workspace.
 */
export function AuditLogWorkspace() {
  const pathname = usePathname();
  const view: AuditView = pathname.includes('request-log') ? 'requests' : 'audit';
  const [pages, setPages] = useState<number[]>([0]);
  const before = pages.at(-1) ?? 0;

  const query = useQuery({
    queryKey: ['audit-log', before],
    queryFn: async () => {
      const result = await fetch(`/api/backend/v1/audit-log?before=${before}`, {
        cache: 'no-store',
      });
      if (!result.ok) {
        throw new Error('audit log failed');
      }
      const payload = (await result.json()) as { data?: AuditEvent[] };
      return payload.data ?? [];
    },
    retry: false,
  });
  const events = query.data ?? [];
  const lastId = events.at(-1)?.id;

  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-6">
        <AuditTabs view={view} />
        {view === 'audit' ? (
          <AuditLogView
            canNext={events.length >= PAGE_SIZE && !query.isError && lastId !== undefined}
            canPrev={pages.length > 1}
            error={query.isError}
            events={events}
            loading={query.isPending}
            onNext={() => {
              if (lastId !== undefined) {
                setPages((prev) => [...prev, lastId]);
              }
            }}
            onPrev={() => {
              setPages((prev) => prev.slice(0, -1));
            }}
            onRefresh={() => {
              void query.refetch();
            }}
            pageNumber={pages.length}
            updatedAt={query.dataUpdatedAt}
          />
        ) : (
          <RequestLogView error={query.isError} events={events} loading={query.isPending} />
        )}
      </div>
    </div>
  );
}
