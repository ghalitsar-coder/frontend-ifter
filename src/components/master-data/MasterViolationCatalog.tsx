'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { DisciplineReadOnlyBanner } from '@/components/kedisiplinan/DisciplineReadOnlyBanner';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import {
  MasterButton,
  MasterPageHeader,
  MasterTableEmpty,
  MasterTableError,
  MasterTableLoading,
} from '@/components/master-data/MasterStitchPrimitives';
import {
  createViolationType,
  deleteViolationType,
  DisciplineApiError,
  fetchViolationTypes,
  updateViolationType,
} from '@/services/disciplineApi';
import type { UpsertViolationTypePayload, ViolationTypeRecord } from '@/services/disciplineApi';

type CategoryKey = UpsertViolationTypePayload['kategori'];
type StatusFilter = 'Semua' | 'Aktif' | 'Nonaktif';
type SortOrder = 'kode' | 'poin-desc' | 'poin-asc';

const CATEGORY_ORDER: CategoryKey[] = ['atribut', 'kerapihan', 'perilaku', 'lainnya'];

const CATEGORY_LABELS: Record<CategoryKey, string> = {
  atribut: 'Atribut',
  kerapihan: 'Kerapihan',
  perilaku: 'Perilaku',
  lainnya: 'Lainnya',
};

const CATEGORY_BAR: Record<CategoryKey, string> = {
  atribut: 'bg-pine-deep',
  kerapihan: 'bg-surface-tint',
  perilaku: 'bg-amber-gold',
  lainnya: 'bg-on-primary-container',
};

const VIOLATION_QUERY_KEY = ['discipline', 'violation-types'] as const;

function isCategory(value: string): value is CategoryKey {
  return (
    value === 'atribut' || value === 'kerapihan' || value === 'perilaku' || value === 'lainnya'
  );
}

function isSortOrder(value: string): value is SortOrder {
  return value === 'kode' || value === 'poin-desc' || value === 'poin-asc';
}

function categoryOf(record: ViolationTypeRecord): CategoryKey {
  return isCategory(record.kategori) ? record.kategori : 'lainnya';
}

function categoryLabel(record: ViolationTypeRecord) {
  return CATEGORY_LABELS[categoryOf(record)];
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof DisciplineApiError) {
    if (error.status === 409) {
      return 'Kode pelanggaran sudah digunakan aturan lain.';
    }
    if (error.status === 401 || error.status === 403) {
      return 'Sesi atau hak akses tidak berlaku. Masuk kembali sebagai admin.';
    }
    if (error.status === 400 || error.status === 422) {
      return 'Periksa isian, kategori, dan bobot poin.';
    }
  }
  return fallback;
}

function StatusDot(props: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-caption text-caption font-medium ${
        props.active ? 'text-pine-deep' : 'text-text-muted'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${props.active ? 'bg-pine-deep' : 'bg-outline'}`}
      />
      {props.active ? 'Aktif' : 'Nonaktif'}
    </span>
  );
}

function ViolationFormDrawer(props: {
  record: ViolationTypeRecord | null;
  saving: boolean;
  error: string | null;
  readOnly?: boolean;
  onClose: () => void;
  onSubmit: (payload: UpsertViolationTypePayload) => void;
  onDelete?: () => void;
}) {
  const editing = props.record;
  const readOnly = props.readOnly === true;
  const [kode, setKode] = useState(editing?.kode ?? '');
  const [nama, setNama] = useState(editing?.nama ?? '');
  const [kategori, setKategori] = useState<CategoryKey>(editing ? categoryOf(editing) : 'atribut');
  const [poin, setPoin] = useState(editing?.poin_default ?? 5);
  const [active, setActive] = useState(editing?.is_active ?? true);
  let ariaLabel = 'Tambah Jenis Pelanggaran';
  let eyebrow = 'TAMBAH ATURAN BARU';
  let title = 'Tambah Jenis Pelanggaran';
  if (editing) {
    ariaLabel = 'Edit Jenis Pelanggaran';
    eyebrow = 'EDIT ATURAN';
    title = 'Detail & Edit Aturan';
  }
  if (readOnly) {
    ariaLabel = 'Detail Jenis Pelanggaran';
    eyebrow = 'DETAIL ATURAN';
    title = 'Detail Aturan';
  }

  return (
    <dialog
      aria-label={ariaLabel}
      className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none justify-end bg-transparent p-0"
      open
    >
      <button
        aria-label="Tutup panel"
        className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
        onClick={props.onClose}
        type="button"
      />
      <form
        className="relative z-10 flex h-full w-full max-w-xl flex-col overflow-hidden border-l border-border-subtle bg-surface-card shadow-[-8px_0_24px_rgba(23,63,54,0.08)]"
        onSubmit={(event) => {
          event.preventDefault();
          if (readOnly) {
            return;
          }
          props.onSubmit({
            kode: kode.trim(),
            nama: nama.trim(),
            kategori,
            poin_default: Math.max(0, Math.trunc(poin)),
            is_active: active,
          });
        }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-8 pt-8 pb-6">
          <div>
            <div className="font-eyebrow text-eyebrow text-text-muted">
              KATALOG TATA TERTIB • {eyebrow}
            </div>
            <h2 className="mt-1.5 font-headline-sm text-headline-sm text-text-primary">{title}</h2>
          </div>
          <button
            aria-label="Tutup panel"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-control bg-surface-card text-text-muted hover:bg-canvas-base hover:text-text-primary"
            onClick={props.onClose}
            type="button"
          >
            <MasterIcon className="text-[20px]" name="close" />
          </button>
        </div>
        <fieldset
          className="flex-1 space-y-6 overflow-y-auto border-0 px-8 py-6"
          disabled={readOnly}
        >
          <div className="rounded-xl border border-amber-gold bg-amber-surface px-4 py-3 font-caption text-caption text-amber-dark">
            Poin default akan disimpan sebagai snapshot pada setiap catatan pelanggaran siswa yang
            baru dibuat.
          </div>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Kode Pelanggaran
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-body-md text-body-md text-text-primary focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
              maxLength={20}
              onChange={(event) => {
                setKode(event.currentTarget.value);
              }}
              placeholder="Contoh: ATR-03"
              required
              value={kode}
            />
            <span className="mt-1.5 block font-caption text-caption text-text-muted">
              Maksimal 20 karakter, unik per sekolah.
            </span>
          </label>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Nama Jenis Pelanggaran
            </span>
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-body-md text-body-md text-text-primary focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
              maxLength={100}
              onChange={(event) => {
                setNama(event.currentTarget.value);
              }}
              placeholder="Contoh: Tidak Membawa Buku Pelajaran"
              required
              value={nama}
            />
            <span className="mt-1.5 block font-caption text-caption text-text-muted">
              Maksimal 100 karakter.
            </span>
          </label>
          <fieldset>
            <legend className="mb-2 font-label-md text-label-md font-semibold text-text-primary">
              Kategori
            </legend>
            <div className="grid grid-cols-4 gap-2 rounded-xl border border-border-subtle bg-surface-container-low p-1">
              {CATEGORY_ORDER.map((option) => (
                <button
                  className={`h-9 rounded-lg font-label-md text-label-md transition-all ${
                    kategori === option
                      ? 'bg-pine-deep font-semibold text-on-primary'
                      : 'text-text-muted hover:text-text-primary'
                  }`}
                  key={option}
                  onClick={() => {
                    setKategori(option);
                  }}
                  type="button"
                >
                  {CATEGORY_LABELS[option]}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="font-label-md text-label-md font-semibold text-text-primary">
              Bobot Poin Default
            </span>
            <div className="relative mt-1.5 flex items-center">
              <input
                className="h-11 w-full rounded-xl border border-border-control bg-surface-card pr-16 pl-3.5 font-body-md text-body-md text-text-primary focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
                min={0}
                onChange={(event) => {
                  setPoin(Number(event.currentTarget.value));
                }}
                required
                step={1}
                type="number"
                value={poin}
              />
              <span className="pointer-events-none absolute right-3.5 font-label-md text-label-md font-semibold text-text-muted">
                Poin
              </span>
            </div>
            <span className="mt-1.5 block font-caption text-caption text-text-muted">
              Angka bulat non-negatif (≥ 0). Berlaku sebagai poin default untuk pencatatan baru.
            </span>
          </label>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border-subtle bg-canvas-base p-4">
            <div>
              <div className="font-label-md text-label-md font-semibold text-text-primary">
                Status Aturan Aktif
              </div>
              <div className="mt-0.5 font-caption text-caption text-text-muted">
                Aktifkan segera di katalog pencatatan pelanggaran
              </div>
            </div>
            <button
              aria-checked={active}
              aria-label="Status aturan aktif"
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                active ? 'bg-pine-deep' : 'bg-surface-container-high'
              }`}
              onClick={() => {
                setActive(!active);
              }}
              role="switch"
              type="button"
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface-card shadow transition duration-200 ${
                  active ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          {props.error ? (
            <p className="font-caption text-caption text-error" role="alert">
              {props.error}
            </p>
          ) : null}
        </fieldset>
        <div className="flex items-center justify-between gap-3 border-t border-border-subtle bg-surface-card px-8 py-6">
          {!readOnly && props.onDelete ? (
            <button
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-error hover:bg-error-container/30"
              onClick={props.onDelete}
              type="button"
            >
              <MasterIcon className="text-[18px]" name="delete" />
              Hapus
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-3">
            <button
              className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
              onClick={props.onClose}
              type="button"
            >
              {readOnly ? 'Tutup' : 'Batal'}
            </button>
            {readOnly ? null : (
              <button
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover disabled:opacity-50"
                disabled={props.saving}
                type="submit"
              >
                <span>{props.saving ? 'Menyimpan…' : '+ Simpan Jenis Pelanggaran'}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </dialog>
  );
}

function ConfirmDeleteDialog(props: {
  record: ViolationTypeRecord;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <dialog
      aria-label="Hapus Jenis Pelanggaran"
      className="fixed inset-0 z-50 m-auto flex h-full w-full max-w-none items-center justify-center bg-transparent p-4"
      open
    >
      <button
        aria-label="Tutup dialog"
        className="fixed inset-0 bg-primary/20 backdrop-blur-[2px]"
        onClick={props.onCancel}
        type="button"
      />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-[20px] border border-border-control bg-surface-card shadow-[0_16px_40px_rgba(17,24,22,0.12)]">
        <div className="px-6 pt-6 pb-4">
          <span className="font-eyebrow text-eyebrow tracking-wider text-amber-dark uppercase">
            KONFIRMASI HAPUS
          </span>
          <h2 className="mt-1 font-headline-sm text-headline-sm text-text-primary">
            Hapus {props.record.nama}?
          </h2>
          <p className="mt-2 font-body-md text-body-md text-text-muted">
            Aturan {props.record.kode} akan dihapus dari katalog tata tertib. Riwayat pelanggaran
            yang sudah tercatat tetap tersimpan.
          </p>
        </div>
        <div className="flex justify-end gap-3 px-6 pb-6">
          <button
            className="h-11 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep hover:bg-canvas-base"
            onClick={props.onCancel}
            type="button"
          >
            Batal
          </button>
          <button
            className="h-11 rounded-xl bg-error px-5 font-label-md text-label-md font-semibold text-on-error hover:opacity-90 disabled:opacity-50"
            disabled={props.saving}
            onClick={props.onConfirm}
            type="button"
          >
            {props.saving ? 'Menghapus…' : 'Hapus Aturan'}
          </button>
        </div>
      </div>
    </dialog>
  );
}

function CategoryDistribution(props: { records: ViolationTypeRecord[] }) {
  const total = props.records.length;
  return (
    <div className="space-y-3.5">
      {CATEGORY_ORDER.map((category) => {
        const items = props.records.filter((record) => categoryOf(record) === category);
        const points = items.map((item) => item.poin_default);
        const min = points.length === 0 ? 0 : Math.min(...points);
        const max = points.length === 0 ? 0 : Math.max(...points);
        const percent = total === 0 ? 0 : Math.round((items.length / total) * 100);
        return (
          <div key={category}>
            <div className="mb-1 flex items-center justify-between font-caption text-caption">
              <span className="font-semibold text-text-primary">{CATEGORY_LABELS[category]}</span>
              <span className="text-text-muted">
                {items.length} aturan • {min}–{max} poin
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-low">
              <div
                className={`h-full rounded-full ${CATEGORY_BAR[category]}`}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ViolationTable(props: {
  records: ViolationTypeRecord[];
  loading: boolean;
  error: boolean;
  readOnly?: boolean;
  onRetry: () => void;
  onEdit: (record: ViolationTypeRecord) => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'Semua' | CategoryKey>('Semua');
  const [status, setStatus] = useState<StatusFilter>('Semua');
  const [sort, setSort] = useState<SortOrder>('kode');
  const query = search.trim().toLowerCase();
  const counts: Record<CategoryKey, number> = { atribut: 0, kerapihan: 0, perilaku: 0, lainnya: 0 };
  for (const record of props.records) {
    counts[categoryOf(record)] += 1;
  }
  const filtered = props.records
    .filter((record) => category === 'Semua' || categoryOf(record) === category)
    .filter((record) => (status === 'Semua' ? true : record.is_active === (status === 'Aktif')))
    .filter(
      (record) =>
        query.length === 0 || `${record.kode} ${record.nama}`.toLowerCase().includes(query),
    )
    .toSorted((a, b) => {
      if (sort === 'poin-desc') {
        return b.poin_default - a.poin_default;
      }
      if (sort === 'poin-asc') {
        return a.poin_default - b.poin_default;
      }
      return a.kode.localeCompare(b.kode);
    });

  return (
    <section className="overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
      <fieldset
        aria-label="Kategori pelanggaran"
        className="flex items-center gap-2 overflow-x-auto border-b border-border-subtle px-6 pt-5"
      >
        {(['Semua', ...CATEGORY_ORDER] as const).map((option) => {
          const selected = category === option;
          const count = option === 'Semua' ? props.records.length : counts[option];
          return (
            <button
              className={`rounded-t-xl border-b-2 px-4 py-2.5 font-label-md text-label-md whitespace-nowrap transition-colors ${
                selected
                  ? 'border-pine-deep font-semibold text-pine-deep'
                  : 'border-transparent text-text-muted hover:text-text-primary'
              }`}
              key={option}
              onClick={() => {
                setCategory(option);
              }}
              type="button"
            >
              {option === 'Semua' ? 'Semua' : CATEGORY_LABELS[option]} ({count})
            </button>
          );
        })}
      </fieldset>
      <div className="flex flex-col justify-between gap-4 border-b border-border-subtle bg-canvas-base/50 p-6 lg:flex-row lg:items-center">
        <div className="relative max-w-md flex-1">
          <MasterIcon
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[20px] text-text-muted"
            name="search"
          />
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card pr-4 pl-10 font-label-md text-label-md text-text-primary placeholder:text-text-muted focus:border-pine-deep focus:ring-2 focus:ring-pine-deep/10 focus:outline-none"
            onChange={(event) => {
              setSearch(event.currentTarget.value);
            }}
            placeholder="Cari kode atau nama pelanggaran..."
            type="text"
            value={search}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <fieldset
            aria-label="Filter Status"
            className="inline-flex rounded-xl border border-border-subtle bg-surface-container-low p-1"
          >
            {(['Semua', 'Aktif', 'Nonaktif'] as const).map((option) => (
              <button
                className={`rounded-lg px-3.5 py-1.5 font-caption text-caption transition-all ${
                  status === option
                    ? 'bg-pine-deep font-semibold text-on-primary'
                    : 'font-medium text-text-muted hover:text-text-primary'
                }`}
                key={option}
                onClick={() => {
                  setStatus(option);
                }}
                type="button"
              >
                {option}
              </button>
            ))}
          </fieldset>
          <select
            aria-label="Urutkan pelanggaran"
            className="h-11 cursor-pointer rounded-xl border border-border-control bg-surface-card px-4 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            onChange={(event) => {
              const { value } = event.currentTarget;
              if (isSortOrder(value)) {
                setSort(value);
              }
            }}
            value={sort}
          >
            <option value="kode">Urutkan: Kode A–Z</option>
            <option value="poin-desc">Urutkan: Poin Tertinggi</option>
            <option value="poin-asc">Urutkan: Poin Terendah</option>
          </select>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border-subtle bg-canvas-base/40">
              {['KODE', 'NAMA PELANGGARAN', 'KATEGORI', 'BOBOT POIN', 'STATUS', 'AKSI'].map(
                (label) => (
                  <th
                    className={`px-6 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase ${
                      label === 'AKSI' ? 'text-right' : ''
                    }`}
                    key={label}
                  >
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {props.loading ? <MasterTableLoading columns={6} /> : null}
            {props.error ? (
              <MasterTableError
                columns={6}
                message="Katalog jenis pelanggaran gagal dimuat."
                onRetry={props.onRetry}
              />
            ) : null}
            {!props.loading && !props.error && filtered.length === 0 ? (
              <MasterTableEmpty columns={6} message="Belum ada jenis pelanggaran yang cocok." />
            ) : null}
            {!props.loading &&
              !props.error &&
              filtered.map((record) => (
                <tr className="transition-colors duration-150 hover:bg-canvas-base" key={record.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center rounded-lg border border-border-subtle bg-surface-container-low px-2.5 py-1 font-mono text-caption font-semibold text-pine-deep">
                      {record.kode}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-label-md text-label-md font-semibold text-text-primary">
                      {record.nama}
                    </p>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center rounded-full bg-surface-container-low px-3 py-1 font-caption text-caption font-medium text-on-surface-variant">
                      {categoryLabel(record)}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-label-md text-label-md font-semibold whitespace-nowrap text-text-primary">
                    {record.poin_default} Poin
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <StatusDot active={record.is_active} />
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <button
                      className="rounded-lg px-2.5 py-1 font-caption text-caption font-medium text-text-muted transition-colors hover:bg-pine-light hover:text-pine-deep"
                      onClick={() => {
                        props.onEdit(record);
                      }}
                      type="button"
                    >
                      {props.readOnly === true ? 'Detail' : 'Detail & Edit'}
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Stitch screens "Jenis Pelanggaran & Tata Tertib" (#20), "Tambah Jenis Pelanggaran Baru" (#21),
 * and "Detail & Edit Aturan" (#23): asymmetric discipline overview, category tabs, filterable
 * table, and a CRUD drawer wired to the discipline violation-types API.
 *
 * @param props - Whether the signed-in role can only inspect the catalog.
 * @returns The violation-type catalog workspace.
 */
export function MasterViolationCatalog(props: { readOnly?: boolean }) {
  const readOnly = props.readOnly === true;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ViolationTypeRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ViolationTypeRecord | null>(null);
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const inventory = useQuery({
    queryKey: [...VIOLATION_QUERY_KEY],
    queryFn: async () => await fetchViolationTypes(true),
    gcTime: 0,
    retry: false,
  });
  const records = inventory.data ?? [];
  const activeCount = records.filter((record) => record.is_active).length;
  const inactiveCount = records.length - activeCount;

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 2800);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  };

  const submit = async (payload: UpsertViolationTypePayload) => {
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await updateViolationType(editing.id, payload);
        notify(`Aturan ${payload.kode} berhasil diperbarui.`);
      } else {
        await createViolationType(payload);
        notify(`Aturan ${payload.kode} berhasil ditambahkan.`);
      }
      await inventory.refetch();
      closeForm();
    } catch (error) {
      setFormError(errorMessage(error, 'Aturan gagal disimpan.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) {
      return;
    }
    setDeleteSaving(true);
    try {
      await deleteViolationType(deleting.id);
      notify(`Aturan ${deleting.kode} berhasil dihapus.`);
      setDeleting(null);
      setEditing(null);
      setFormOpen(false);
      await inventory.refetch();
    } catch (error) {
      setFormError(errorMessage(error, 'Aturan gagal dihapus.'));
      setDeleting(null);
    } finally {
      setDeleteSaving(false);
    }
  };

  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-8">
        <MasterPageHeader
          actions={
            readOnly ? undefined : (
              <MasterButton
                icon="add"
                onClick={() => {
                  setEditing(null);
                  setFormError(null);
                  setFormOpen(true);
                }}
              >
                Tambah Jenis Pelanggaran
              </MasterButton>
            )
          }
          eyebrow="MODUL KESISWAAN F-01 • KATALOG TATA TERTIB"
          eyebrowTone="pine"
          subtitle="Kelola katalog pelanggaran, kategori, dan bobot poin kedisiplinan siswa."
          title="Jenis Pelanggaran & Tata Tertib"
        />

        {readOnly ? <DisciplineReadOnlyBanner /> : null}

        {inventory.isError ? (
          <div className="rounded-xl border border-error/20 bg-error-container p-3">
            <p className="text-sm text-error" role="alert">
              Katalog jenis pelanggaran gagal dimuat.
            </p>
          </div>
        ) : null}

        <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-[20px] bg-pine-deep p-6 text-on-primary shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-3">
            <div>
              <p className="font-eyebrow text-eyebrow text-on-primary-container">
                TOTAL JENIS PELANGGARAN
              </p>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="font-headline-xl text-headline-xl leading-none text-amber-gold">
                  {inventory.isPending ? '…' : records.length}
                </span>
                <span className="font-label-md text-label-md text-on-primary-container">
                  Aturan
                </span>
              </div>
            </div>
            <div className="mt-6 flex items-center gap-2 border-t border-pine-hover pt-4">
              <span className="h-2 w-2 rounded-full bg-amber-gold" />
              <p className="font-caption text-caption text-on-primary">
                {activeCount} Aktif • {inactiveCount} Nonaktif
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-eyebrow text-eyebrow text-text-muted">
                DISTRIBUSI KATEGORI &amp; BOBOT POIN
              </p>
              <span className="font-caption text-caption text-text-muted">4 Kategori Tetap</span>
            </div>
            <CategoryDistribution records={records} />
          </div>

          <div className="flex flex-col justify-between rounded-[20px] border border-amber-gold bg-amber-surface p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)] lg:col-span-4">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <MasterIcon className="text-[18px] text-amber-dark" name="info" />
                <p className="font-eyebrow text-eyebrow text-amber-dark">KEBIJAKAN SNAPSHOT POIN</p>
              </div>
              <p className="font-body-md text-body-md leading-relaxed text-amber-dark">
                Perubahan poin default hanya berlaku untuk pencatatan pelanggaran berikutnya.
                Riwayat pelanggaran yang sudah tercatat tidak akan berubah.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-amber-gold/40 pt-3">
              <span className="font-caption text-caption font-medium text-amber-dark">
                Audit Trail Aktif
              </span>
              <MasterIcon className="text-[16px] text-amber-dark" name="lock" />
            </div>
          </div>
        </section>

        <ViolationTable
          error={inventory.isError}
          loading={inventory.isPending}
          readOnly={readOnly}
          onEdit={(record) => {
            setEditing(record);
            setFormError(null);
            setFormOpen(true);
          }}
          onRetry={() => {
            void inventory.refetch();
          }}
          records={records}
        />
      </div>

      {formOpen ? (
        <ViolationFormDrawer
          error={formError}
          onClose={closeForm}
          onDelete={
            !readOnly && editing
              ? () => {
                  setDeleting(editing);
                }
              : undefined
          }
          readOnly={readOnly}
          onSubmit={(payload) => {
            void submit(payload);
          }}
          record={editing}
          saving={saving}
        />
      ) : null}

      {deleting ? (
        <ConfirmDeleteDialog
          onCancel={() => {
            setDeleting(null);
          }}
          onConfirm={() => {
            void confirmDelete();
          }}
          record={deleting}
          saving={deleteSaving}
        />
      ) : null}

      {toast ? (
        <output className="fixed right-6 bottom-6 z-50 flex items-center gap-3 rounded-xl bg-pine-deep px-4 py-3 font-label-md text-label-md text-on-primary shadow-lg">
          <MasterIcon className="text-[20px] text-amber-gold" name="info" />
          <span>{toast}</span>
        </output>
      ) : null}
    </div>
  );
}
