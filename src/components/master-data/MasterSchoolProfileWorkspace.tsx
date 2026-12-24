'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import {
  MasterPageHeader,
  MasterTableError,
} from '@/components/master-data/MasterStitchPrimitives';
import { Link } from '@/libs/I18nNavigation';
import { loadMasterData, MASTER_DATA_QUERY_KEY, updateSchool } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';

const TIMEZONES = [
  { abbr: 'WIB', label: 'Asia/Jakarta (WIB — UTC+7)', value: 'Asia/Jakarta' },
  { abbr: 'WITA', label: 'Asia/Makassar (WITA — UTC+8)', value: 'Asia/Makassar' },
  { abbr: 'WIT', label: 'Asia/Jayapura (WIT — UTC+9)', value: 'Asia/Jayapura' },
];

const JENJANG = ['SD', 'SMP', 'SMA', 'SMK'];

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/u)
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}

function localDate(zone: string) {
  try {
    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: zone }).format(
      new Date(),
    );
  } catch {
    return '—';
  }
}

function localClock(zone: string, abbr: string) {
  try {
    const time = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: zone,
    }).format(new Date());
    return `${time} ${abbr}`;
  } catch {
    return '—';
  }
}

function JenjangField(props: { value: string; onChange: (value: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 block font-label-md text-label-md text-text-primary">
        Jenjang Pendidikan
      </legend>
      <div className="grid grid-cols-4 gap-2.5">
        {JENJANG.map((option) => {
          const selected = props.value === option;
          return (
            <button
              aria-pressed={selected}
              className={`h-11 rounded-xl border font-label-md text-label-md transition-all ${
                selected
                  ? 'border-pine-deep bg-pine-deep font-semibold text-on-primary'
                  : 'border-border-control bg-surface-card text-text-primary hover:bg-surface-container-low'
              }`}
              key={option}
              onClick={() => {
                props.onChange(option);
              }}
              type="button"
            >
              {option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function SchoolHero(props: {
  school: { nama: string; jenjang: string } | undefined;
  zoneValue: string;
  zoneAbbr: string;
}) {
  const { school } = props;
  return (
    <section className="relative overflow-hidden rounded-[20px] bg-pine-deep p-8 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
      <div className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-amber-gold/10" />
      <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
        <div className="flex items-start gap-6 sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-amber-gold/40 bg-tertiary-container">
            <span className="font-headline-lg text-headline-lg tracking-tight text-amber-gold">
              {school ? initialsOf(school.nama) : '—'}
            </span>
          </div>
          <div>
            <span className="mb-1.5 block font-eyebrow text-eyebrow text-amber-gold">
              IDENTITAS RESMI TERDAFTAR
            </span>
            <h2 className="font-headline-sm text-headline-sm text-on-primary sm:font-headline-lg sm:text-headline-lg">
              {school?.nama ?? 'Memuat sekolah…'}
            </h2>
            <div className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-on-primary-container/25 bg-tertiary-container px-3 py-1">
              <span className="font-caption text-caption text-on-primary-container">Jenjang:</span>
              <span className="font-label-md text-label-md tracking-wider text-amber-gold tabular-nums">
                {school?.jenjang ?? '—'}
              </span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 border-t border-on-primary-container/20 pt-5 sm:grid-cols-3 lg:grid-cols-1 lg:gap-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8 lg:text-right">
          <div>
            <p className="font-caption text-caption text-on-primary-container">
              Jenjang Pendidikan
            </p>
            <p className="mt-0.5 font-label-md text-label-md font-semibold text-on-primary">
              {school?.jenjang ?? '—'}
            </p>
          </div>
          <div>
            <p className="font-caption text-caption text-on-primary-container">Zona Waktu Aktif</p>
            <p className="mt-0.5 font-label-md text-label-md font-semibold text-amber-gold">
              {props.zoneValue} • {props.zoneAbbr}
            </p>
          </div>
          <div>
            <p className="font-caption text-caption text-on-primary-container">Status Data</p>
            <p className="mt-0.5 font-label-md text-label-md text-on-primary">
              {school ? 'Terhubung' : 'Belum tersedia'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function IdentityForm(props: {
  school: { nama: string; jenjang: string } | undefined;
  timezone: string;
  onSaved: () => Promise<void>;
}) {
  const [nama, setNama] = useState(props.school?.nama ?? '');
  const [jenjang, setJenjang] = useState(props.school?.jenjang ?? '');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const save = async () => {
    if (!nama.trim() || !jenjang) {
      setErrorMessage('Nama sekolah dan jenjang wajib diisi.');
      return;
    }
    setSaving(true);
    setErrorMessage(null);
    try {
      await updateSchool({ nama: nama.trim(), jenjang, time_zone: props.timezone });
      await props.onSaved();
    } catch (error) {
      setErrorMessage(
        error instanceof PresensiApiError && error.status === 422
          ? 'Periksa kembali data identitas sekolah.'
          : 'Profil sekolah gagal disimpan.',
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
      <div className="mb-6 border-b border-border-subtle pb-5">
        <h3 className="font-headline-sm text-headline-sm text-text-primary">
          Identitas Resmi Sekolah
        </h3>
        <p className="mt-1 font-caption text-caption text-text-muted">
          Data pokok institusi yang terhubung dengan pelaporan presensi dan administrasi.
        </p>
      </div>
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="block">
          <span className="mb-2 block font-label-md text-label-md text-text-primary">
            Nama Sekolah
          </span>
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:ring-[3px] focus:ring-pine-deep/10 focus:outline-none disabled:opacity-50"
            disabled={!props.school}
            maxLength={120}
            onChange={(event) => {
              setNama(event.currentTarget.value);
            }}
            required
            type="text"
            value={nama}
          />
          <span className="mt-1.5 block font-caption text-caption text-text-muted">
            Maksimal 120 karakter sesuai standar database.
          </span>
        </label>
        <JenjangField onChange={setJenjang} value={jenjang} />
        <div className="rounded-xl border border-amber-gold bg-amber-surface p-3.5">
          <div className="flex items-start gap-2.5">
            <MasterIcon className="mt-0.5 shrink-0 text-[18px] text-amber-dark" name="info" />
            <p className="font-caption text-caption text-amber-dark">
              Perubahan nama, jenjang, dan zona waktu langsung digunakan di seluruh platform
              Attendly.
            </p>
          </div>
        </div>
        {errorMessage ? (
          <p className="font-caption text-caption text-error" role="alert">
            {errorMessage}
          </p>
        ) : null}
        <div className="flex items-center justify-end gap-3 border-t border-border-subtle pt-5">
          <button
            className="h-11 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary hover:bg-pine-hover disabled:opacity-50"
            disabled={saving || !props.school}
            type="submit"
          >
            {saving ? 'Menyimpan…' : 'Simpan Identitas'}
          </button>
        </div>
      </form>
    </div>
  );
}

function TimezoneCard(props: { timezone: string; onChange: (value: string) => void }) {
  const zone = TIMEZONES.find((item) => item.value === props.timezone) ?? TIMEZONES[0];
  const zoneValue = zone?.value ?? 'Asia/Jakarta';
  return (
    <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
      <h3 className="font-headline-sm text-headline-sm text-text-primary">
        Konfigurasi Zona Waktu
      </h3>
      <p className="mt-1.5 mb-5 font-caption text-caption text-text-muted">
        Zona waktu digunakan sebagai acuan waktu pencatatan aktivitas dan kehadiran sekolah.
      </p>
      <label className="mb-5 block">
        <span className="mb-2 block font-label-md text-label-md text-text-primary">
          Zona Waktu IANA
        </span>
        <select
          className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
          onChange={(event) => {
            props.onChange(event.currentTarget.value);
          }}
          value={props.timezone}
        >
          {TIMEZONES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <div className="rounded-2xl border border-border-subtle bg-pine-light/70 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-caption text-caption font-semibold text-pine-deep">
            Waktu Lokal Sekolah Saat Ini
          </span>
          <span className="font-caption text-caption text-text-muted">{zoneValue}</span>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-label-md text-label-md text-text-primary">
            {localDate(zoneValue)}
          </span>
          <span className="font-headline-sm text-headline-sm font-bold text-pine-deep tabular-nums">
            {localClock(zoneValue, zone?.abbr ?? 'WIB')}
          </span>
        </div>
      </div>
    </div>
  );
}

function MetadataCard(props: {
  school: { nama: string; jenjang: string } | undefined;
  activeYear: string | undefined;
}) {
  return (
    <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6 shadow-[0_8px_24px_rgba(23,63,54,0.05)]">
      <h3 className="mb-4 font-headline-sm text-headline-sm text-text-primary">
        Ringkasan &amp; Metadata
      </h3>
      <div className="divide-y divide-border-subtle">
        <div className="flex items-center justify-between gap-4 py-3">
          <span className="font-caption text-caption text-text-muted">Nama Sekolah</span>
          <span className="font-caption text-caption font-semibold text-pine-deep">
            {props.school?.nama ?? '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 py-3">
          <span className="font-caption text-caption text-text-muted">Jenjang</span>
          <span className="font-caption text-caption font-semibold text-text-primary">
            {props.school?.jenjang ?? '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 py-3">
          <span className="font-caption text-caption text-text-muted">Tahun Ajaran Aktif</span>
          <span className="font-caption text-caption font-semibold text-text-primary">
            {props.activeYear ?? '—'}
          </span>
        </div>
      </div>
      <div className="mt-4 border-t border-border-subtle pt-4">
        <Link
          className="inline-flex items-center gap-1.5 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:text-pine-hover"
          href="/dashboard/audit-log"
        >
          Lihat Riwayat Perubahan di Audit Log
          <MasterIcon className="text-[18px]" name="arrow_forward" />
        </Link>
      </div>
    </div>
  );
}

/**
 * Stitch screen "Profil & Identitas Sekolah" (#24): hero identity card, school identity form,
 * timezone configuration, and metadata summary.
 *
 * @returns The school identity workspace.
 */
export function MasterSchoolProfileWorkspace() {
  const [timezoneDraft, setTimezoneDraft] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const inventory = useQuery({
    queryKey: [...MASTER_DATA_QUERY_KEY],
    queryFn: async () => await loadMasterData(),
    gcTime: 0,
    retry: false,
  });
  const school = inventory.data?.school;
  const timezone = timezoneDraft ?? school?.time_zone ?? 'Asia/Jakarta';
  const zone = TIMEZONES.find((item) => item.value === timezone) ?? TIMEZONES[0];

  return (
    <div className="attendly w-full text-body-md text-on-surface">
      <div className="flex w-full flex-col gap-8">
        <MasterPageHeader
          actions={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-status-present px-3.5 py-1.5 font-caption text-caption text-text-primary">
              <MasterIcon className="text-[16px]" name="check_circle" />
              Konfigurasi Terverifikasi
            </span>
          }
          eyebrow="GOVERNANCE & ROOT • IDENTITAS INSTITUSI"
          subtitle="Kelola identitas institusi dan konfigurasi dasar sekolah yang digunakan di seluruh platform Attendly."
          title="Profil & Identitas Sekolah"
        />

        {inventory.isError ? (
          <MasterTableError
            columns={1}
            message="Profil sekolah gagal dimuat."
            onRetry={() => {
              void inventory.refetch();
            }}
          />
        ) : null}

        <SchoolHero
          school={school}
          zoneAbbr={zone?.abbr ?? 'WIB'}
          zoneValue={zone?.value ?? 'Asia/Jakarta'}
        />

        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-12 lg:col-span-7">
            <IdentityForm
              key={
                school
                  ? `${school.id}:${school.nama}:${school.jenjang}:${school.time_zone}`
                  : 'loading'
              }
              onSaved={async () => {
                await inventory.refetch();
                setToast('Profil sekolah berhasil disimpan.');
                setTimeout(() => {
                  setToast(null);
                }, 2800);
              }}
              school={school}
              timezone={timezone}
            />
          </div>
          <div className="col-span-12 flex flex-col gap-5 lg:col-span-5">
            <TimezoneCard
              onChange={(value) => {
                setTimezoneDraft(value);
              }}
              timezone={timezone}
            />
            <MetadataCard
              activeYear={inventory.data?.academic_years.find((year) => year.is_active)?.nama}
              school={school}
            />
          </div>
        </div>
      </div>
      {toast ? (
        <output className="fixed right-6 bottom-6 z-50 flex items-center gap-3 rounded-xl bg-pine-deep px-4 py-3 font-label-md text-label-md text-on-primary shadow-lg">
          <MasterIcon className="text-[20px] text-amber-gold" name="check_circle" />
          <span>{toast}</span>
        </output>
      ) : null}
    </div>
  );
}
