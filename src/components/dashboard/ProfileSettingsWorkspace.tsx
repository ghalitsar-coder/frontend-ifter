'use client';

import { useState } from 'react';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import type { DashboardProfile } from '@/libs/DashboardSession';

type ProfileTab = 'biodata' | 'keamanan' | 'notifikasi' | 'perangkat';

const TABS: { key: ProfileTab; label: string; icon: string }[] = [
  { key: 'biodata', label: 'Biodata & Kepegawaian', icon: 'badge' },
  { key: 'keamanan', label: 'Keamanan & Sandi', icon: 'lock' },
  { key: 'notifikasi', label: 'Preferensi Notifikasi', icon: 'notifications_active' },
  { key: 'perangkat', label: 'Sesi Perangkat Aktif', icon: 'devices' },
];

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}

function ReadOnlyNote(props: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-gold bg-amber-surface p-3.5">
      <MasterIcon className="mt-0.5 shrink-0 text-[18px] text-amber-dark" name="info" />
      <p className="font-caption text-caption text-amber-dark">{props.children}</p>
    </div>
  );
}

function BiodataTab(props: { profile: DashboardProfile | null; roles: string[] }) {
  const { profile } = props;
  return (
    <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
      <div className="mb-5 border-b border-border-subtle pb-5">
        <h2 className="font-headline-sm text-headline-sm text-text-primary">
          Data Kepegawaian Resmi
        </h2>
        <p className="mt-1 font-caption text-caption text-text-muted">
          Profil akun yang terhubung dengan sesi dashboard Attendly.
        </p>
      </div>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <label className="block">
          <span className="mb-2 block font-label-md text-label-md text-text-primary">
            Nama Lengkap
          </span>
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            readOnly
            type="text"
            value={profile?.name ?? ''}
          />
        </label>
        <label className="block">
          <span className="mb-2 block font-label-md text-label-md text-text-primary">
            Peran Akun
          </span>
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            readOnly
            type="text"
            value={props.roles.join(', ') || '—'}
          />
        </label>
        <label className="block">
          <span className="mb-2 block font-label-md text-label-md text-text-primary">
            Sekolah
          </span>
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            readOnly
            type="text"
            value={profile?.school ?? '—'}
          />
        </label>
        <label className="block">
          <span className="mb-2 block font-label-md text-label-md text-text-primary">
            Tahun Ajaran / Periode
          </span>
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            readOnly
            type="text"
            value={profile?.period ?? '—'}
          />
        </label>
        <label className="block">
          <span className="mb-2 block font-label-md text-label-md text-text-primary">
            Zona Waktu
          </span>
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            readOnly
            type="text"
            value={profile?.time_zone ?? '—'}
          />
        </label>
        <ReadOnlyNote>
          Pembaruan biodata, NIP, dan email belum tersedia di backend. Hubungi admin sekolah untuk
          perubahan data induk.
        </ReadOnlyNote>
        <div className="flex items-center justify-end border-t border-border-subtle pt-5">
          <button
            className="h-11 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary disabled:opacity-50"
            disabled
            type="button"
          >
            Simpan Perubahan Biodata
          </button>
        </div>
      </form>
    </div>
  );
}

function SecurityTab() {
  return (
    <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
      <div className="mb-5 border-b border-border-subtle pb-5">
        <h2 className="font-headline-sm text-headline-sm text-text-primary">
          Kredensial &amp; Keamanan Akun
        </h2>
        <p className="mt-1 font-caption text-caption text-text-muted">
          Perbarui kata sandi dan amankan akun dengan protokol dua langkah.
        </p>
      </div>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <label className="block">
          <span className="mb-2 block font-label-md text-label-md text-text-primary">
            Kata Sandi Saat Ini
          </span>
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            type="password"
          />
        </label>
        <label className="block">
          <span className="mb-2 block font-label-md text-label-md text-text-primary">
            Kata Sandi Baru
          </span>
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            type="password"
          />
        </label>
        <label className="block">
          <span className="mb-2 block font-label-md text-label-md text-text-primary">
            Konfirmasi Kata Sandi Baru
          </span>
          <input
            className="h-11 w-full rounded-xl border border-border-control bg-surface-card px-3.5 font-label-md text-label-md text-text-primary focus:border-pine-deep focus:outline-none"
            type="password"
          />
        </label>
        <ReadOnlyNote>
          Perubahan kata sandi mandiri belum tersedia di backend. Admin dapat mengatur ulang kata
          sandi akun melalui halaman Master Data Staf.
        </ReadOnlyNote>
        <div className="flex items-center justify-end border-t border-border-subtle pt-5">
          <button
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary disabled:opacity-50"
            disabled
            type="button"
          >
            <MasterIcon className="text-[18px]" name="shield" />
            Simpan Pembaruan Kredensial
          </button>
        </div>
      </form>
    </div>
  );
}

function NotificationTab() {
  const [alerts, setAlerts] = useState({ absent: true, points: true, letters: true, weekly: false });
  const rows: { key: keyof typeof alerts; title: string; description: string }[] = [
    {
      key: 'absent',
      title: 'Notifikasi Instan Siswa Alpa',
      description:
        'Kirim alert saat jam 07:30 WIB berakhir jika ada siswa kelas yang belum tercatat hadir.',
    },
    {
      key: 'points',
      title: 'Ambang Poin Tata Tertib (≥30)',
      description:
        'Dapatkan alert prioritas tinggi jika akumulasi pelanggaran siswa perwalian menyentuh ≥30 Poin.',
    },
    {
      key: 'letters',
      title: 'Pengajuan Surat Dokter & Izin Baru',
      description: 'Pemberitahuan saat orang tua/wali murid mengunggah surat izin tidak masuk.',
    },
    {
      key: 'weekly',
      title: 'Ringkasan Mingguan',
      description: 'Kirim ringkasan kehadiran dan grafik ketertiban kelas setiap hari Jumat.',
    },
  ];
  return (
    <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
      <div className="mb-5 border-b border-border-subtle pb-5">
        <h2 className="font-headline-sm text-headline-sm text-text-primary">
          Alert &amp; Notifikasi
        </h2>
        <p className="mt-1 font-caption text-caption text-text-muted">
          Konfigurasi batas kedisiplinan dan absensi harian.
        </p>
      </div>
      <div className="divide-y divide-border-subtle">
        {rows.map((row) => (
          <div className="flex items-start justify-between gap-4 py-4" key={row.key}>
            <div>
              <p className="font-label-md text-label-md font-semibold text-text-primary">
                {row.title}
              </p>
              <p className="mt-0.5 font-caption text-caption text-text-muted">{row.description}</p>
            </div>
            <button
              aria-checked={alerts[row.key]}
              aria-label={row.title}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                alerts[row.key] ? 'bg-pine-deep' : 'bg-surface-container-high'
              }`}
              onClick={() => {
                setAlerts((prev) => ({ ...prev, [row.key]: !prev[row.key] }));
              }}
              role="switch"
              type="button"
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface-card shadow transition duration-200 ${
                  alerts[row.key] ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <ReadOnlyNote>
          Preferensi notifikasi hanya tersimpan di sesi ini sampai backend menyediakan penyimpanan
          pengaturan notifikasi.
        </ReadOnlyNote>
      </div>
    </div>
  );
}

function DevicesTab() {
  return (
    <div className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
      <div className="mb-5 border-b border-border-subtle pb-5">
        <h2 className="font-headline-sm text-headline-sm text-text-primary">
          Sesi Perangkat Aktif
        </h2>
        <p className="mt-1 font-caption text-caption text-text-muted">
          Kelola sesi browser dan token otentikasi aktif.
        </p>
      </div>
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border-subtle bg-canvas-base p-4">
        <div className="flex items-center gap-3">
          <MasterIcon className="text-[24px] text-pine-deep" name="laptop_mac" />
          <div>
            <p className="font-label-md text-label-md font-semibold text-text-primary">
              Sesi Saat Ini
            </p>
            <p className="font-caption text-caption text-text-muted">
              Browser yang sedang membuka dashboard ini
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-status-present px-2.5 py-1 font-caption text-caption font-semibold text-pine-deep">
          <span className="h-1.5 w-1.5 rounded-full bg-pine-deep" />
          Aktif
        </span>
      </div>
      <div className="mt-4">
        <ReadOnlyNote>
          Daftar sesi perangkat dan pencabutan sesi lain belum tersedia di backend. Gunakan tombol
          keluar untuk mencabut sesi ini.
        </ReadOnlyNote>
      </div>
    </div>
  );
}

/**
 * Stitch screen "Profil & Pengaturan Akun" (#09): account profile, security, notification, and
 * device-session panels. Backend exposes only the read-only dashboard profile, so editable
 * sections are documented as not yet backed.
 *
 * @param props - Read-only profile from the session and the account roles.
 * @returns The account profile workspace.
 */
export function ProfileSettingsWorkspace(props: { profile: DashboardProfile | null; roles: string[] }) {
  const [tab, setTab] = useState<ProfileTab>('biodata');
  const { profile } = props;
  return (
    <div className="attendly text-body-md text-on-surface">
      <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-8 px-5 py-8">
        <section className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="mb-2 block font-eyebrow text-eyebrow tracking-widest text-pine-deep uppercase">
              Modul A • Akun &amp; Hak Akses
            </span>
            <h1 className="font-headline-lg text-headline-lg text-text-primary">
              Profil Pengguna &amp; Keamanan Akun
            </h1>
            <p className="mt-2 font-body-md text-body-md text-text-muted">
              Kelola data kepegawaian, kredensial login, otentikasi dua langkah, serta preferensi
              notifikasi presensi.
            </p>
          </div>
        </section>

        <section className="rounded-[20px] bg-pine-deep p-6 text-on-primary">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-amber-gold/40 bg-tertiary-container font-headline-lg text-headline-lg text-amber-gold">
              {initialsOf(profile?.name ?? 'Guru')}
            </div>
            <div className="min-w-0">
              <p className="font-eyebrow text-eyebrow text-amber-gold uppercase">
                Profil Pengguna
              </p>
              <h2 className="font-headline-sm text-headline-sm text-on-primary">
                {profile?.name ?? 'Pengguna'}
              </h2>
              <p className="font-caption text-caption text-on-primary-container">
                {props.roles.join(' • ') || 'Peran belum tersedia'}
              </p>
              <p className="mt-1 font-caption text-caption text-on-primary-container">
                {profile?.school ?? '—'} • {profile?.period ?? 'Periode belum tersedia'}
              </p>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-2 lg:col-span-3">
            {TABS.map((item) => (
              <button
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-left font-label-md text-label-md transition-colors ${
                  tab === item.key
                    ? 'bg-pine-deep font-semibold text-on-primary'
                    : 'text-text-muted hover:bg-pine-light hover:text-pine-deep'
                }`}
                key={item.key}
                onClick={() => {
                  setTab(item.key);
                }}
                type="button"
              >
                <MasterIcon className="text-[20px]" name={item.icon} />
                {item.label}
              </button>
            ))}
          </div>
          <div className="lg:col-span-9">
            {tab === 'biodata' ? <BiodataTab profile={profile} roles={props.roles} /> : null}
            {tab === 'keamanan' ? <SecurityTab /> : null}
            {tab === 'notifikasi' ? <NotificationTab /> : null}
            {tab === 'perangkat' ? <DevicesTab /> : null}
          </div>
        </section>
      </main>
    </div>
  );
}
