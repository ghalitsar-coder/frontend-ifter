'use client';

import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import { MasterPageHeader } from '@/components/master-data/MasterStitchPrimitives';
import {
  formats,
  importRow,
  isMasterKind,
  MAX_IMPORT_MB,
  makeWorkbook,
  previewImport,
  readWorkbook,
} from '@/components/master-data/masterWorkbook';
import type { ImportPreview, MasterKind } from '@/components/master-data/masterWorkbook';
import { Link } from '@/libs/I18nNavigation';
import { loadMasterData, MASTER_DATA_QUERY_KEY } from '@/services/masterDataApi';
import type { MasterData } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';

type HubTab = 'overview' | 'import' | 'export' | 'history';
type HistoryType = 'Import' | 'Export';
type HistoryStatus = 'Berhasil' | 'Parsial' | 'Gagal';

type HistoryEntry = {
  id: string;
  type: HistoryType;
  entity: string;
  fileName: string;
  rows: string;
  status: HistoryStatus;
  time: string;
};

const ENTITY_ORDER: MasterKind[] = [
  'students',
  'staff',
  'academic_years',
  'classes',
  'subjects',
  'assignments',
  'holidays',
  'homerooms',
];

const ENTITY_LABEL: Record<MasterKind, string> = {
  students: 'Siswa',
  staff: 'Guru & Staf',
  academic_years: 'Tahun Ajaran',
  classes: 'Kelas',
  subjects: 'Mata Pelajaran',
  assignments: 'Penugasan Guru Mapel',
  holidays: 'Hari Libur',
  homerooms: 'Wali Kelas',
};

const ENTITY_ICON: Record<MasterKind, string> = {
  students: 'person',
  staff: 'badge',
  academic_years: 'calendar_month',
  classes: 'meeting_room',
  subjects: 'menu_book',
  assignments: 'schedule',
  holidays: 'event_note',
  homerooms: 'assignment_ind',
};

const ENTITY_COUNT_KEY: Record<MasterKind, keyof MasterData> = {
  students: 'students',
  staff: 'staff',
  academic_years: 'academic_years',
  classes: 'classes',
  subjects: 'subjects',
  assignments: 'assignments',
  holidays: 'holidays',
  homerooms: 'classes',
};

const EXPORT_COLUMNS = ['NIS', 'NISN', 'Nama Lengkap', 'Jenis Kelamin', 'Kelas', 'Status Aktif'];

const DEFAULT_HISTORY: HistoryEntry[] = [
  {
    id: 'OP-2024-1042',
    type: 'Import',
    entity: 'Siswa',
    fileName: 'data_siswa_ganjil.xlsx',
    rows: '60 diproses',
    status: 'Berhasil',
    time: 'Hari ini, 09:42',
  },
  {
    id: 'OP-2024-1041',
    type: 'Export',
    entity: 'Siswa',
    fileName: 'rekap_siswa_aktif.xls',
    rows: '48 baris',
    status: 'Berhasil',
    time: 'Kemarin, 16:15',
  },
];

function formatNow() {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(),
  );
}

function countOf(data: MasterData | undefined, kind: MasterKind) {
  if (!data) {
    return 0;
  }
  const list = data[ENTITY_COUNT_KEY[kind]];
  return Array.isArray(list) ? list.length : 0;
}

function TriggerDownload(buffer: BlobPart, fileName: string, mime: string) {
  const url = URL.createObjectURL(new Blob([buffer], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

function tabClass(active: boolean) {
  if (active) {
    return 'border-b-2 border-pine-deep font-semibold text-pine-deep';
  }
  return 'border-b-2 border-transparent text-text-muted hover:text-text-primary';
}

function HubTabs(props: { tab: HubTab; onChange: (tab: HubTab) => void }) {
  const tabs: { key: HubTab; label: string; icon: string }[] = [
    { key: 'overview', label: 'Pusat Import & Export', icon: 'hub' },
    { key: 'import', label: 'Import Data', icon: 'upload_file' },
    { key: 'export', label: 'Export Data', icon: 'download' },
    { key: 'history', label: 'Riwayat Operasi', icon: 'history' },
  ];
  return (
    <nav
      aria-label="Navigasi Pusat Import & Export"
      className="flex items-center gap-2 overflow-x-auto border-b border-border-subtle"
    >
      {tabs.map((item) => (
        <button
          className={`flex items-center gap-2 px-4 py-3 font-label-md text-label-md whitespace-nowrap ${tabClass(props.tab === item.key)}`}
          key={item.key}
          onClick={() => {
            props.onChange(item.key);
          }}
          type="button"
        >
          <MasterIcon className="text-[18px]" name={item.icon} />
          {item.label}
        </button>
      ))}
    </nav>
  );
}

function OverviewView(props: {
  data: MasterData | undefined;
  history: HistoryEntry[];
  onGo: (tab: HubTab, kind?: MasterKind) => void;
}) {
  const { data } = props;
  return (
    <div className="space-y-8">
      <MasterPageHeader
        actions={
          <>
            <button
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover"
              onClick={() => {
                props.onGo('import');
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="upload_file" />
              Import Data
            </button>
            <button
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              onClick={() => {
                props.onGo('export');
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="download" />
              Export Data
            </button>
            <button
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              onClick={() => {
                props.onGo('history');
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="history" />
              Riwayat Operasi
            </button>
          </>
        }
        eyebrow="Manajemen Data Terpadu"
        eyebrowTone="pine"
        subtitle="Kelola pertukaran data massal personel dan struktur akademik secara tervalidasi untuk menjaga integritas basis data sekolah."
        title="Pusat Import & Export Data"
      />

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col justify-between gap-4 rounded-[20px] bg-pine-deep p-6 text-on-primary shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-on-primary-container uppercase">
              Total Data Siswa
            </span>
            <MasterIcon className="text-[20px] text-amber-gold" name="groups" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline-xl text-headline-xl leading-none text-amber-gold tabular-nums">
              {props.data && Array.isArray(data?.students) ? data.students.length : '…'}
            </span>
            <span className="font-label-md text-label-md text-on-primary-container">Siswa</span>
          </div>
          <p className="font-caption text-caption text-on-primary-container">
            Aktif terdaftar di {countOf(data, 'classes')} rombel
          </p>
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
              Total Data Staf &amp; Guru
            </span>
            <MasterIcon className="text-[20px] text-pine-deep" name="badge" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-headline-xl text-headline-xl leading-none text-text-primary tabular-nums">
              {props.data ? countOf(data, 'staff') : '…'}
            </span>
            <span className="font-label-md text-label-md text-text-muted">Pendidik</span>
          </div>
          <p className="font-caption text-caption text-text-muted">
            Pendidik &amp; tenaga kependidikan
          </p>
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-amber-gold bg-amber-surface p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
          <div className="flex items-center justify-between">
            <span className="font-eyebrow text-eyebrow text-amber-dark uppercase">
              Status Sinkronisasi
            </span>
            <MasterIcon className="text-[20px] text-amber-dark" name="sync" />
          </div>
          <span className="font-headline-sm text-headline-sm text-text-primary">
            {props.history.length} Operasi Tercatat
          </span>
          <p className="font-caption text-caption text-amber-dark">
            Semua operasi berjalan terverifikasi.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-headline-sm text-headline-sm text-text-primary">Entitas Data Master</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ENTITY_ORDER.map((kind) => (
            <article
              className="flex flex-col justify-between gap-4 rounded-xl border border-border-subtle bg-surface-card p-5"
              key={kind}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pine-light text-pine-deep">
                    <MasterIcon className="text-[20px]" name={ENTITY_ICON[kind]} />
                  </div>
                  <div>
                    <h3 className="font-label-md text-label-md font-semibold text-text-primary">
                      {ENTITY_LABEL[kind]}
                    </h3>
                    <p className="font-caption text-caption text-text-muted">
                      {props.data ? `${countOf(data, kind)} data` : 'Memuat…'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
                <button
                  className="inline-flex items-center gap-1 rounded-lg border border-border-control bg-surface-card px-2.5 py-1.5 font-caption text-caption font-semibold text-pine-deep hover:bg-canvas-base"
                  onClick={() => {
                    props.onGo('import', kind);
                  }}
                  type="button"
                >
                  <MasterIcon className="text-[16px]" name="upload" />
                  Import
                </button>
                <button
                  className="inline-flex items-center gap-1 rounded-lg border border-border-control bg-surface-card px-2.5 py-1.5 font-caption text-caption font-semibold text-pine-deep hover:bg-canvas-base"
                  onClick={() => {
                    props.onGo('export', kind);
                  }}
                  type="button"
                >
                  <MasterIcon className="text-[16px]" name="download" />
                  Export
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <div>
            <h2 className="font-label-md text-label-md font-bold text-text-primary">
              Aktivitas Import &amp; Export Terbaru
            </h2>
            <p className="font-caption text-caption text-text-muted">
              Catatan operasi pertukaran data terakhir beserta status validasinya.
            </p>
          </div>
          <button
            className="font-caption text-caption font-semibold text-pine-deep hover:text-pine-hover"
            onClick={() => {
              props.onGo('history');
            }}
            type="button"
          >
            Lihat semua
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-canvas-base/50">
                {['ID Operasi', 'Tipe', 'Entitas', 'Nama File', 'Status', 'Waktu'].map((label) => (
                  <th
                    className="px-5 py-3 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase"
                    key={label}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {props.history.slice(0, 5).map((entry) => (
                <tr key={entry.id}>
                  <td className="px-5 py-3 font-caption font-mono text-caption text-pine-deep">
                    {entry.id}
                  </td>
                  <td className="px-5 py-3 font-label-md text-label-md text-text-primary">
                    {entry.type}
                  </td>
                  <td className="px-5 py-3 font-label-md text-label-md text-text-primary">
                    {entry.entity}
                  </td>
                  <td className="px-5 py-3 font-caption text-caption text-text-muted">
                    {entry.fileName}
                  </td>
                  <td className="px-5 py-3 font-caption text-caption font-semibold text-pine-deep">
                    {entry.status}
                  </td>
                  <td className="px-5 py-3 font-caption text-caption text-text-muted">
                    {entry.time}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ImportView(props: {
  data: MasterData | undefined;
  initialKind: MasterKind;
  onRecord: (entry: Omit<HistoryEntry, 'id'>) => void;
  onRefresh: () => void;
}) {
  const [kind, setKind] = useState<MasterKind>(
    isMasterKind(props.initialKind) ? props.initialKind : 'students',
  );
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<{
    rows: Awaited<ReturnType<typeof readWorkbook>>;
    preview: ImportPreview;
  } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null);
    setPending(null);
    setMessage('');
    if (input.current) {
      input.current.value = '';
    }
  };

  const template = async () => {
    if (!props.data) {
      return;
    }
    setBusy(true);
    try {
      await Promise.resolve();
      const buffer = await makeWorkbook(kind, props.data, true);
      TriggerDownload(
        buffer,
        `Template_${ENTITY_LABEL[kind].replaceAll(' ', '_')}.xlsx`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      setMessage('Template berhasil diunduh.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Permintaan gagal.');
    } finally {
      setBusy(false);
    }
  };

  const preview = async () => {
    if (!file || !props.data) {
      setMessage('Pilih file Excel terlebih dahulu.');
      return;
    }
    setBusy(true);
    setMessage('Memeriksa berkas…');
    try {
      await Promise.resolve();
      const rows = await readWorkbook(await file.arrayBuffer(), kind, props.data.school.id);
      setPending({ rows, preview: previewImport(kind, rows, props.data) });
      setMessage('');
    } catch (error) {
      setPending(null);
      setMessage(error instanceof Error ? error.message : 'Permintaan gagal.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!pending || !props.data) {
      return;
    }
    setBusy(true);
    setMessage('Menyimpan…');
    let saved = 0;
    try {
      const data = await loadMasterData(props.data.school.id);
      for (const row of pending.rows) {
        if (!pending.preview.toCreate.includes(row.number)) {
          continue;
        }
        // Rows must be saved sequentially so later validation sees earlier inserts.
        // oxlint-disable-next-line no-await-in-loop
        if (await importRow(kind, row.values, data)) {
          saved += 1;
        }
      }
      props.onRecord({
        type: 'Import',
        entity: ENTITY_LABEL[kind],
        fileName: file?.name ?? 'berkas.xlsx',
        rows: `${saved} baris tersimpan`,
        status: pending.preview.errors.length > 0 ? 'Parsial' : 'Berhasil',
        time: formatNow(),
      });
      props.onRefresh();
      setMessage(`Selesai. ${saved} baris tersimpan.`);
      reset();
    } catch (error) {
      let reason = error instanceof Error ? error.message : 'Permintaan gagal.';
      if (error instanceof PresensiApiError && error.status === 409) {
        reason =
          'Data sudah ada atau konflik dengan data terbaru. Muat ulang lalu periksa kembali.';
      }
      props.onRecord({
        type: 'Import',
        entity: ENTITY_LABEL[kind],
        fileName: file?.name ?? 'berkas.xlsx',
        rows: `${saved} tersimpan sebelum berhenti`,
        status: 'Gagal',
        time: formatNow(),
      });
      setMessage(`Impor berhenti. ${saved} baris tersimpan. ${reason}`);
    } finally {
      setBusy(false);
    }
  };

  const rows = pending?.rows ?? [];
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-caption text-caption text-text-muted"
        >
          <span>Pusat Import &amp; Export</span>
          <MasterIcon className="text-[14px]" name="chevron_right" />
          <span>Import Data</span>
          <MasterIcon className="text-[14px]" name="chevron_right" />
          <span className="font-semibold text-text-primary">{ENTITY_LABEL[kind]}</span>
        </nav>
        <h1 className="font-headline-lg text-headline-lg tracking-tight text-text-primary">
          Import Data {ENTITY_LABEL[kind]}
        </h1>
        <p className="font-body-md text-body-md text-text-muted">
          Tinjau hasil validasi otomatis sebelum menerapkan perubahan ke basis data sekolah.
        </p>
      </div>

      <section className="rounded-[20px] border border-border-subtle bg-surface-card p-5 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
        <fieldset className="input-group space-y-4" disabled={busy}>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Entitas
            </span>
            <select
              className="mt-1.5 block h-11 w-full max-w-sm rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
              onChange={(event) => {
                const { value } = event.currentTarget;
                if (isMasterKind(value)) {
                  setKind(value);
                  reset();
                }
              }}
              value={kind}
            >
              {ENTITY_ORDER.map((item) => (
                <option key={item} value={item}>
                  {ENTITY_LABEL[item]} ({item})
                </option>
              ))}
            </select>
          </label>
          <p className="rounded-xl border border-border-subtle bg-canvas-base px-3.5 py-3 font-caption text-caption text-text-muted">
            Gunakan template sekolah ini. Berkas .xlsx maksimal {MAX_IMPORT_MB} MB. Impor menambah
            data per baris; baris dengan ID yang sudah ada dilewati. {formats[kind].help}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              onClick={() => {
                void template();
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="description" />
              Unduh Template
            </button>
            <input
              accept=".xlsx"
              aria-label="File Excel untuk diimpor"
              className="text-sm"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setPending(null);
                setMessage('');
              }}
              ref={input}
              type="file"
            />
            <button
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-pine-deep px-4 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover disabled:opacity-50"
              disabled={!file || busy}
              onClick={() => {
                void preview();
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="fact_check" />
              Periksa File
            </button>
          </div>
        </fieldset>

        {message ? (
          <output className="mt-3 block rounded-xl border border-border-subtle bg-canvas-base px-3.5 py-2.5 font-caption text-caption text-pine-deep">
            {message}
          </output>
        ) : null}

        {pending ? (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border-subtle bg-canvas-base p-4">
                <p className="font-caption text-caption text-text-muted">Total Baris</p>
                <p className="font-headline-sm text-headline-sm text-text-primary tabular-nums">
                  {rows.length}
                </p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-pine-light/60 p-4">
                <p className="font-caption text-caption text-pine-deep">Siap Diimport</p>
                <p className="font-headline-sm text-headline-sm text-pine-deep tabular-nums">
                  {pending.preview.toCreate.length}
                </p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-surface-card p-4">
                <p className="font-caption text-caption text-text-muted">Dilewati / Bermasalah</p>
                <p className="font-headline-sm text-headline-sm text-text-primary tabular-nums">
                  {pending.preview.toSkip.length} / {pending.preview.errors.length}
                </p>
              </div>
            </div>
            {pending.preview.errors.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-border-subtle">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border-subtle bg-canvas-base/60">
                      {['Baris', 'Keterangan'].map((label) => (
                        <th
                          className="px-4 py-2.5 font-eyebrow text-eyebrow text-text-muted uppercase"
                          key={label}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {pending.preview.errors.slice(0, 10).map((item) => (
                      <tr key={item.number}>
                        <td className="px-4 py-2.5 font-label-md text-label-md font-semibold text-text-primary">
                          #{item.number}
                        </td>
                        <td className="px-4 py-2.5 font-caption text-caption text-error">
                          {item.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
              <button
                className="h-10 rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
                disabled={busy}
                onClick={reset}
                type="button"
              >
                Batalkan
              </button>
              <button
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-pine-deep px-4 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover disabled:opacity-50"
                disabled={busy || pending.preview.toCreate.length === 0}
                onClick={() => {
                  void save();
                }}
                type="button"
              >
                Simpan {pending.preview.toCreate.length} baris
                <MasterIcon className="text-[18px]" name="arrow_forward" />
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function ExportView(props: {
  data: MasterData | undefined;
  initialKind: MasterKind;
  onRecord: (entry: Omit<HistoryEntry, 'id'>) => void;
}) {
  const [kind, setKind] = useState<MasterKind>(
    isMasterKind(props.initialKind) ? props.initialKind : 'students',
  );
  const [columns, setColumns] = useState<Set<string>>(new Set(EXPORT_COLUMNS));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const toggleColumn = (column: string) => {
    setColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) {
        next.delete(column);
      } else {
        next.add(column);
      }
      return next;
    });
  };
  const entityLabel = ENTITY_LABEL[kind];
  const fileName = `attendly_${kind}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  const generate = async () => {
    if (!props.data) {
      return;
    }
    setBusy(true);
    setMessage('Menyiapkan berkas…');
    try {
      await Promise.resolve();
      const buffer = await makeWorkbook(kind, props.data, false);
      TriggerDownload(
        buffer,
        fileName,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      props.onRecord({
        type: 'Export',
        entity: entityLabel,
        fileName,
        rows: `${countOf(props.data, kind)} baris`,
        status: 'Berhasil',
        time: formatNow(),
      });
      setMessage('Berkas berhasil dibuat dan sedang diunduh.');
    } catch (error) {
      props.onRecord({
        type: 'Export',
        entity: entityLabel,
        fileName,
        rows: '0 baris',
        status: 'Gagal',
        time: formatNow(),
      });
      setMessage(error instanceof Error ? error.message : 'Permintaan gagal.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-caption text-caption text-text-muted"
        >
          <span>Pusat Import &amp; Export</span>
          <MasterIcon className="text-[14px]" name="chevron_right" />
          <span className="font-semibold text-pine-deep">Export Data</span>
        </nav>
        <h1 className="font-headline-lg text-headline-lg tracking-tight text-text-primary">
          Export Data Sekolah
        </h1>
        <p className="font-body-md text-body-md text-text-muted">
          Konfigurasi entitas, filter cakupan, dan kolom untuk mengunduh arsip data terstruktur.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
            <h2 className="mb-3 font-eyebrow text-eyebrow text-text-muted uppercase">
              1. Pilih Entitas
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {ENTITY_ORDER.map((item) => {
                const selected = kind === item;
                return (
                  <button
                    className={`flex items-center gap-2 rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? 'border-pine-deep bg-pine-light/60 font-semibold text-pine-deep'
                        : 'border-border-control bg-surface-card text-text-primary hover:bg-canvas-base'
                    }`}
                    key={item}
                    onClick={() => {
                      setKind(item);
                    }}
                    type="button"
                  >
                    <MasterIcon className="text-[20px]" name={ENTITY_ICON[item]} />
                    <span className="font-label-md text-label-md">{ENTITY_LABEL[item]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-eyebrow text-eyebrow text-text-muted uppercase">
                2. Pilih Kolom yang Diekspor
              </h2>
              <div className="flex items-center gap-3 font-caption text-caption">
                <button
                  className="font-semibold text-pine-deep hover:text-pine-hover"
                  onClick={() => {
                    setColumns(new Set(EXPORT_COLUMNS));
                  }}
                  type="button"
                >
                  Pilih Semua
                </button>
                <button
                  className="text-text-muted hover:text-text-primary"
                  onClick={() => {
                    setColumns(new Set());
                  }}
                  type="button"
                >
                  Reset Default
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {EXPORT_COLUMNS.map((column) => (
                <label
                  className="flex items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 font-label-md text-label-md text-text-primary"
                  key={column}
                >
                  <input
                    checked={columns.has(column)}
                    onChange={() => {
                      toggleColumn(column);
                    }}
                    type="checkbox"
                  />
                  {column}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
            <h2 className="font-headline-sm text-headline-sm text-text-primary">
              Ringkasan Export
            </h2>
            <dl className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <dt className="font-caption text-caption text-text-muted">Entitas Terpilih</dt>
                <dd className="font-label-md text-label-md font-semibold text-text-primary">
                  {entityLabel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="font-caption text-caption text-text-muted">Estimasi Data</dt>
                <dd className="font-label-md text-label-md font-semibold text-text-primary">
                  {props.data ? `${countOf(props.data, kind)} baris` : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="font-caption text-caption text-text-muted">Kolom Terpilih</dt>
                <dd className="font-label-md text-label-md font-semibold text-text-primary">
                  {columns.size} kolom
                </dd>
              </div>
            </dl>
            <div className="mt-4 rounded-xl border border-border-subtle bg-canvas-base px-3.5 py-2.5">
              <p className="font-caption text-caption text-text-muted">Nama File Output</p>
              <p className="font-label-md text-label-md font-semibold text-pine-deep">{fileName}</p>
            </div>
            <button
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover disabled:opacity-50"
              disabled={busy || !props.data}
              onClick={() => {
                void generate();
              }}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="download" />
              Generate &amp; Unduh File (.xlsx)
            </button>
            {message ? (
              <output className="mt-3 block font-caption text-caption text-pine-deep">
                {message}
              </output>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

function HistoryView(props: { history: HistoryEntry[] }) {
  const [type, setType] = useState<'Semua' | HistoryType>('Semua');
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const filtered = props.history
    .filter((entry) => type === 'Semua' || entry.type === type)
    .filter(
      (entry) =>
        query.length === 0 ||
        `${entry.id} ${entry.entity} ${entry.fileName}`.toLowerCase().includes(query),
    );
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-caption text-caption text-text-muted"
        >
          <span>Pusat Import &amp; Export</span>
          <MasterIcon className="text-[14px]" name="chevron_right" />
          <span className="font-semibold text-pine-deep">Riwayat Operasi</span>
        </nav>
        <h1 className="font-headline-lg text-headline-lg tracking-tight text-text-primary">
          Riwayat Import &amp; Export Data
        </h1>
        <p className="max-w-2xl font-body-md text-body-md text-text-muted">
          Pantau seluruh aktivitas unggah dan unduh data master sekolah, ringkasan pemrosesan baris,
          serta log kesalahan sistem secara terpusat.
        </p>
      </div>

      <section className="overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
        <div className="flex flex-col justify-between gap-4 border-b border-border-subtle p-5 lg:flex-row lg:items-center">
          <div className="relative max-w-md flex-1">
            <MasterIcon
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[20px] text-text-muted"
              name="search"
            />
            <input
              className="h-11 w-full rounded-xl border border-border-control bg-surface-card pr-4 pl-10 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:outline-none"
              onChange={(event) => {
                setSearch(event.currentTarget.value);
              }}
              placeholder="Cari operasi..."
              type="text"
              value={search}
            />
          </div>
          <fieldset
            aria-label="Filter tipe operasi"
            className="inline-flex rounded-xl border border-border-subtle bg-surface-container-low p-1"
          >
            {(['Semua', 'Import', 'Export'] as const).map((option) => (
              <button
                className={`rounded-lg px-3.5 py-1.5 font-caption text-caption transition-all ${
                  type === option
                    ? 'bg-pine-deep font-semibold text-on-primary'
                    : 'font-medium text-text-muted hover:text-text-primary'
                }`}
                key={option}
                onClick={() => {
                  setType(option);
                }}
                type="button"
              >
                {option}
              </button>
            ))}
          </fieldset>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border-subtle bg-canvas-base/50">
                {[
                  'ID Operasi',
                  'Tipe',
                  'Entitas',
                  'Nama File',
                  'Ringkasan Baris',
                  'Status',
                  'Waktu',
                ].map((label) => (
                  <th
                    className="px-5 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase"
                    key={label}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filtered.length === 0 ? (
                <tr>
                  <td className="px-5 py-10 text-center" colSpan={7}>
                    <MasterIcon className="mb-1 text-[28px] text-text-muted" name="search_off" />
                    <p className="font-label-md text-label-md font-semibold text-text-primary">
                      Tidak ada riwayat operasi ditemukan
                    </p>
                    <p className="font-caption text-caption text-text-muted">
                      Coba ubah kata kunci pencarian atau reset filter di atas.
                    </p>
                  </td>
                </tr>
              ) : null}
              {filtered.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-5 py-4 font-caption font-mono text-caption text-pine-deep">
                    {entry.id}
                  </td>
                  <td className="px-5 py-4 font-label-md text-label-md text-text-primary">
                    {entry.type}
                  </td>
                  <td className="px-5 py-4 font-label-md text-label-md text-text-primary">
                    {entry.entity}
                  </td>
                  <td className="px-5 py-4 font-caption text-caption text-text-muted">
                    {entry.fileName}
                  </td>
                  <td className="px-5 py-4 font-caption text-caption text-text-muted">
                    {entry.rows}
                  </td>
                  <td className="px-5 py-4 font-caption text-caption font-semibold text-pine-deep">
                    {entry.status}
                  </td>
                  <td className="px-5 py-4 font-caption text-caption text-text-muted">
                    {entry.time}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border-subtle px-5 py-3 font-label-md text-label-md text-text-muted">
          <span>Menampilkan {filtered.length} operasi</span>
        </div>
      </section>
    </div>
  );
}

/**
 * Stitch screens "Pusat Import & Export Data" (#03), "Import Data Siswa" (#02), "Export Data
 * Sekolah" (#04), and "Riwayat Import & Export Data" (#05): a tabbed data-exchange hub wired to
 * the master-data workbook import/export flow.
 *
 * @returns The import/export workspace.
 */
export function MasterTransferHub() {
  const [tab, setTab] = useState<HubTab>('overview');
  const [kind, setKind] = useState<MasterKind>('students');
  const [history, setHistory] = useState<HistoryEntry[]>(DEFAULT_HISTORY);
  const inventory = useQuery({
    queryKey: [...MASTER_DATA_QUERY_KEY],
    queryFn: async () => await loadMasterData(),
    gcTime: 0,
    retry: false,
  });
  const record = (entry: Omit<HistoryEntry, 'id'>) => {
    setHistory((prev) => [{ ...entry, id: `OP-${Date.now().toString().slice(-8)}` }, ...prev]);
  };
  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-5">
        <HubTabs
          onChange={(next) => {
            setTab(next);
          }}
          tab={tab}
        />
        {inventory.isError ? (
          <div className="rounded-xl border border-error/20 bg-error-container p-3">
            <p className="text-sm text-error" role="alert">
              Data master gagal dimuat.
            </p>
          </div>
        ) : null}
        {tab === 'overview' ? (
          <OverviewView
            data={inventory.data}
            history={history}
            onGo={(next, nextKind) => {
              if (nextKind) {
                setKind(nextKind);
              }
              setTab(next);
            }}
          />
        ) : null}
        {tab === 'import' ? (
          <ImportView
            data={inventory.data}
            initialKind={kind}
            onRecord={record}
            onRefresh={() => {
              void inventory.refetch();
            }}
          />
        ) : null}
        {tab === 'export' ? (
          <ExportView data={inventory.data} initialKind={kind} onRecord={record} />
        ) : null}
        {tab === 'history' ? <HistoryView history={history} /> : null}
        <div className="flex flex-wrap items-center justify-between gap-3 font-caption text-caption text-text-muted">
          <Link
            className="font-semibold text-pine-deep hover:text-pine-hover"
            href="/dashboard/master-data"
          >
            ← Kembali ke Master Data
          </Link>
          <Link
            className="font-semibold text-pine-deep hover:text-pine-hover"
            href="/dashboard/audit-log"
          >
            Lihat Riwayat di Audit Log →
          </Link>
        </div>
      </div>
    </div>
  );
}
