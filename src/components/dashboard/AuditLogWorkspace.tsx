'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import { Link, usePathname } from '@/libs/I18nNavigation';
import { downloadCsv } from '@/utils/csv';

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

type AuditFilter = {
  search: string;
  action: string;
  status: 'all' | 'ok' | 'failed';
};


function actionLabel(action: string) {
  const verb = action.split(' ')[0] ?? action;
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
  return verb;
}

function actionBadgeClass(action: string) {
  const label = actionLabel(action);
  if (label === 'CREATE' || label === 'IMPORT') {
    return 'bg-status-present text-text-primary';
  }
  if (label === 'UPDATE') {
    return 'bg-status-permission text-text-primary';
  }
  if (label === 'DELETE') {
    return 'bg-status-absent text-text-primary';
  }
  return 'bg-surface-container text-text-primary';
}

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

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'medium' }).format(date);
}

function moduleOf(action: string) {
  const path = action.split(' ')[1] ?? '';
  if (path.includes('auth')) {
    return 'Autentikasi';
  }
  if (path.includes('attendance') || path.includes('recap') || path.includes('staff')) {
    return 'Presensi & Regulasi';
  }
  if (path.includes('discipline')) {
    return 'Kedisiplinan';
  }
  if (path.includes('master-data') || path.includes('students')) {
    return 'Master Data';
  }
  if (path.includes('letters') || path.includes('import')) {
    return 'Import/Export';
  }
  return 'Sistem';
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

function EventDetailDrawer(props: { event: AuditEvent; onClose: () => void }) {
  const { event } = props;
  return (
    <dialog
      aria-label={`Detail event ${event.id}`}
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none justify-end bg-transparent p-0"
      open
    >
      <div className="flex h-full w-full max-w-lg flex-col overflow-hidden border-l border-border-subtle bg-surface-card shadow-[-8px_0_24px_rgba(23,63,54,0.08)]">
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-6 py-5">
          <div>
            <p className="font-eyebrow text-eyebrow tracking-[0.08em] text-text-muted uppercase">
              INSPEKSI EVENT AUDIT • READ-ONLY
            </p>
            <h2 className="font-headline-sm text-headline-sm text-text-primary mt-1">
              Detail Perubahan Data
            </h2>
            <p className="font-caption text-caption text-text-muted mt-1">
              Event ID: EVT-{event.id}
            </p>
          </div>
          <button
            aria-label="Tutup panel"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-control bg-surface-card text-text-muted hover:bg-canvas-base"
            onClick={props.onClose}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 font-caption text-caption font-semibold ${actionBadgeClass(event.action)}`}
            >
              {actionLabel(event.action)}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-caption text-caption ${
                isFailed(event) ? 'bg-status-absent text-text-primary' : 'bg-status-present text-text-primary'
              }`}
            >
              <MasterIcon className="text-[14px]" name={isFailed(event) ? 'error' : 'check'} />
              {statusLabel(event)}
            </span>
          </div>
          <div className="rounded-xl border border-border-subtle bg-canvas-base p-4">
            <p className="mb-3 font-eyebrow text-eyebrow text-text-muted uppercase">
              IDENTITAS EVENT &amp; AKTOR
            </p>
            <dl className="space-y-2 font-label-md text-label-md">
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Waktu Kejadian</dt>
                <dd className="text-text-primary">{formatDate(event.created_at)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Aktor</dt>
                <dd className="text-text-primary">Akun #{event.actor_id}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Modul</dt>
                <dd className="text-text-primary">{moduleOf(event.action)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Target Entitas</dt>
                <dd className="text-text-primary">
                  {event.resource_id === null ? '—' : `ID ${event.resource_id}`}
                </dd>
              </div>
            </dl>
          </div>
          <div>
            <p className="mb-2 flex items-center justify-between font-label-md text-label-md font-semibold text-text-primary">
              Raw JSON Payload
              <MasterIcon className="text-[18px] text-text-muted" name="expand_more" />
            </p>
            <pre className="overflow-x-auto rounded-xl border border-border-subtle bg-canvas-base p-4 font-mono text-caption text-text-primary">
              {JSON.stringify(
                {
                  action: event.action,
                  actor_id: event.actor_id,
                  event_id: event.id,
                  request_id: event.request_id,
                  resource_id: event.resource_id,
                  status: event.status,
                },
                null,
                2,
              )}
            </pre>
          </div>
          <div className="rounded-xl border border-amber-gold bg-amber-surface p-3.5">
            <div className="flex items-start gap-2.5">
              <MasterIcon className="shrink-0 text-[18px] text-amber-dark" name="lock" />
              <p className="font-caption text-caption text-amber-dark">
                Catatan audit ini bersifat permanen dan tidak dapat diubah atau dihapus.
              </p>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-3 border-t border-border-subtle px-6 py-4">
          <button
            className="h-11 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
            onClick={props.onClose}
            type="button"
          >
            Tutup Inspector
          </button>
        </div>
      </div>
    </dialog>
  );
}

function AuditLogView(props: { events: AuditEvent[]; loading: boolean; error: boolean }) {
  const [filter, setFilter] = useState<AuditFilter>({ action: 'all', search: '', status: 'all' });
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const query = filter.search.trim().toLowerCase();
  const filtered = props.events
    .filter((event) => filter.action === 'all' || actionLabel(event.action) === filter.action)
    .filter((event) => {
      if (filter.status === 'all') {
        return true;
      }
      if (filter.status === 'failed') {
        return isFailed(event);
      }
      return !isFailed(event);
    })
    .filter(
      (event) =>
        query.length === 0 ||
        `${event.action} ${event.request_id} ${event.actor_id} ${event.resource_id ?? ''}`
          .toLowerCase()
          .includes(query),
    );
  const successCount = props.events.filter((event) => isFailed(event) !== true).length;
  const failedCount = props.events.length - successCount;

  const exportCsv = () => {
    const header = ['ID', 'WAKTU', 'AKTOR', 'ACTION', 'MODUL', 'TARGET', 'STATUS'];
    const rows = filtered.map((event) => [
      `EVT-${event.id}`,
      formatDate(event.created_at),
      String(event.actor_id),
      actionLabel(event.action),
      moduleOf(event.action),
      event.resource_id === null ? '' : String(event.resource_id),
      statusLabel(event),
    ]);
    downloadCsv(
      [header, ...rows].map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\r\n'),
      'Audit_Log_Attendly.csv',
    );
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <span className="mb-2 block font-eyebrow text-eyebrow tracking-widest text-pine-deep uppercase">
            GOVERNANCE &amp; ROOT • AUDIT LOG
          </span>
          <h1 className="font-headline-lg text-headline-lg text-text-primary">Audit Log</h1>
          <p className="mt-2 font-body-md text-body-md text-text-muted">
            Telusuri aktivitas, perubahan data, dan tindakan administratif yang terjadi di seluruh
            sistem Attendly.
          </p>
        </div>
        <button
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
          onClick={exportCsv}
          type="button"
        >
          <MasterIcon className="text-[18px]" name="download" />
          Ekspor Audit (CSV / XLSX)
        </button>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col justify-between gap-4 rounded-[20px] bg-pine-deep p-6 text-on-primary">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-on-primary-container uppercase">
              TOTAL AKTIVITAS TERCATAT
            </span>
            <MasterIcon className="text-[20px] text-amber-gold" name="shield" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline-xl text-headline-xl leading-none text-amber-gold tabular-nums">
              {props.loading ? '…' : props.events.length}
            </span>
            <span className="font-label-md text-label-md text-on-primary-container">Event</span>
          </div>
          <p className="font-caption text-caption text-on-primary-container">
            Halaman ini memuat {props.events.length} event terbaru
          </p>
        </div>
        <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
              DISTRIBUSI STATUS
            </span>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-label-md text-label-md text-text-primary">Berhasil</span>
              <span className="font-label-md text-label-md font-semibold text-pine-deep tabular-nums">
                {successCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-label-md text-label-md text-text-primary">Gagal</span>
              <span className="font-label-md text-label-md font-semibold text-error tabular-nums">
                {failedCount}
              </span>
            </div>
          </div>
        </div>
        <div className="rounded-[20px] border border-amber-gold bg-amber-surface p-6">
          <div className="mb-3 flex items-center gap-2 text-amber-dark">
            <MasterIcon className="text-[18px]" name="lock" />
            <span className="font-eyebrow text-eyebrow uppercase">Catatan Imutabel</span>
          </div>
          <p className="font-body-md text-body-md leading-relaxed text-amber-dark">
            Log audit bersifat hanya-baca dan tidak dapat diubah atau dihapus. Setiap perubahan
            tercatat dengan aktor dan waktu.
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card">
        <div className="space-y-4 border-b border-border-subtle p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="font-headline-sm text-headline-sm text-text-primary">
                Audit Event Explorer
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-gold bg-amber-surface px-3 py-1 font-caption text-caption text-amber-dark">
                <MasterIcon className="text-[14px]" name="verified" />
                Log bersifat imutabel (hanya-baca)
              </span>
            </div>
            <button
              className="font-label-md text-label-md text-pine-deep hover:underline"
              onClick={() => {
                setFilter({ action: 'all', search: '', status: 'all' });
              }}
              type="button"
            >
              Reset Filter
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative lg:col-span-6">
              <MasterIcon
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-text-muted"
                name="search"
              />
              <input
                className="h-11 w-full rounded-xl border border-border-control bg-surface-card pr-4 pl-9 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:outline-none"
                onChange={(event) => {
                  setFilter((prev) => ({ ...prev, search: event.currentTarget.value }));
                }}
                placeholder="Cari aktor, target entitas, atau event ID..."
                type="text"
                value={filter.search}
              />
            </div>
            <select
              aria-label="Filter Action"
              className="h-11 rounded-xl border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary lg:col-span-3"
              onChange={(event) => {
                setFilter((prev) => ({ ...prev, action: event.currentTarget.value }));
              }}
              value={filter.action}
            >
              <option value="all">Semua Action</option>
              <option value="UPDATE">UPDATE</option>
              <option value="CREATE">CREATE</option>
              <option value="DELETE">DELETE</option>
              <option value="READ">READ</option>
            </select>
            <select
              aria-label="Filter Status"
              className="h-11 rounded-xl border border-border-control bg-surface-card px-3 font-label-md text-label-md text-text-primary lg:col-span-3"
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
                filtered.map((event) => (
                  <tr className="transition-colors hover:bg-canvas-base" key={event.id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="font-medium text-text-primary">
                        {formatDate(event.created_at)}
                      </div>
                      <div className="font-caption text-caption text-text-muted">
                        EVT-{event.id}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="font-semibold text-text-primary">
                        Akun #{event.actor_id}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 font-caption text-caption ${actionBadgeClass(event.action)}`}
                      >
                        {actionLabel(event.action)}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-on-surface-variant">
                      {moduleOf(event.action)}
                    </td>
                    <td className="px-4 py-4">
                      <div className="font-medium text-text-primary">{event.action}</div>
                      <div className="font-caption text-caption text-text-muted">
                        {event.resource_id === null ? '—' : `ID ${event.resource_id}`}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-caption text-caption ${
                          isFailed(event)
                            ? 'bg-status-absent text-text-primary'
                            : 'bg-status-present text-text-primary'
                        }`}
                      >
                        <MasterIcon
                          className="text-[14px]"
                          name={isFailed(event) ? 'close' : 'check'}
                        />
                        {statusLabel(event)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <button
                        className="inline-flex items-center gap-1 font-caption text-caption font-semibold text-pine-deep hover:underline"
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
                ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border-subtle bg-canvas-base/40 px-6 py-4 font-caption text-caption text-text-muted">
          <span>
            Menampilkan {filtered.length} dari {props.events.length} event
          </span>
        </div>
      </section>

      {selected ? (
        <EventDetailDrawer
          event={selected}
          onClose={() => {
            setSelected(null);
          }}
        />
      ) : null}
    </div>
  );
}

function RequestLogView(props: { events: AuditEvent[]; loading: boolean; error: boolean }) {
  const [search, setSearch] = useState('');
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
                      <td className="px-4 py-4 font-mono font-caption text-caption whitespace-nowrap text-pine-deep">
                        {item.requestId}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-full bg-surface-container px-2.5 py-0.5 font-caption text-caption font-semibold text-text-primary">
                          {item.method}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-mono font-caption text-caption text-text-primary">
                        {item.endpoint}
                      </td>
                      <td className="px-4 py-4 font-caption text-caption whitespace-nowrap text-text-muted">
                        {item.accountId}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-caption text-caption ${
                            statusBadgeClass(code)
                          }`}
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
 * (#28), and "Request Log" (#26): audit log explorer with inspection drawer plus a read-only
 * request log view derived from the audit-log API.
 *
 * @returns The audit log workspace.
 */
export function AuditLogWorkspace() {
  const pathname = usePathname();
  const view: AuditView = pathname.includes('request-log') ? 'requests' : 'audit';
  const query = useQuery({
    queryKey: ['audit-log'],
    queryFn: async () => {
      const result = await fetch('/api/backend/v1/audit-log?before=0', { cache: 'no-store' });
      if (!result.ok) {
        throw new Error('audit log failed');
      }
      const payload = (await result.json()) as { data?: AuditEvent[] };
      return payload.data ?? [];
    },
    retry: false,
  });
  const events = query.data ?? [];
  return (
    <div className="attendly text-body-md text-on-surface">
      <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-5 py-8">
        <AuditTabs view={view} />
        {view === 'audit' ? (
          <AuditLogView error={query.isError} events={events} loading={query.isPending} />
        ) : (
          <RequestLogView error={query.isError} events={events} loading={query.isPending} />
        )}
      </main>
    </div>
  );
}
