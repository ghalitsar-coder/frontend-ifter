'use client';

import { MasterIcon } from '@/components/master-data/MasterIcon';
import { Link, usePathname } from '@/libs/I18nNavigation';

type MasterTab = {
  key: string;
  label: string;
  icon: string;
  href: string;
};

const TABS: MasterTab[] = [
  { key: 'overview', href: '/dashboard/master-data', icon: 'dashboard', label: 'Ringkasan' },
  {
    key: 'mata-pelajaran',
    href: '/dashboard/master-data/mata-pelajaran',
    icon: 'menu_book',
    label: 'Mata Pelajaran',
  },
  {
    key: 'tahun-ajaran',
    href: '/dashboard/master-data/tahun-ajaran',
    icon: 'calendar_month',
    label: 'Tahun Ajaran',
  },
  {
    key: 'siswa',
    href: '/dashboard/master-data/siswa',
    icon: 'groups',
    label: 'Siswa & Rombel',
  },
  {
    key: 'guru-pegawai',
    href: '/dashboard/master-data/guru-pegawai',
    icon: 'badge',
    label: 'Guru & Pegawai',
  },
  {
    key: 'kalender',
    href: '/dashboard/master-data/kalender',
    icon: 'event_note',
    label: 'Kalender Akademik',
  },
  {
    key: 'import-export',
    href: '/dashboard/master-data/import-export',
    icon: 'swap_vert',
    label: 'Import & Export',
  },
  {
    key: 'profil-sekolah',
    href: '/dashboard/master-data/profil-sekolah',
    icon: 'account_balance',
    label: 'Profil Sekolah',
  },
];

/**
 * Horizontal tab bar that replaces sidebar navigation for the Stitch master-data screens.
 *
 * @returns The master-data tab navigation.
 */
export function MasterDataTabs() {
  const pathname = usePathname();
  const normalized = pathname.replace(/\/$/u, '');

  return (
    <nav
      aria-label="Navigasi Master Data"
      className="sticky top-0 z-30 -mx-1 mb-4 flex items-center gap-1 overflow-x-auto border-b border-border-subtle bg-surface/95 px-1 pt-2 pb-0 backdrop-blur"
    >
      {TABS.map((tab) => {
        const active =
          tab.href === '/dashboard/master-data'
            ? normalized === tab.href
            : normalized === tab.href || normalized.startsWith(`${tab.href}/`);
        return (
          <Link
            aria-current={active ? 'page' : undefined}
            className={`-mb-px inline-flex shrink-0 items-center gap-2 rounded-t-xl border-b-2 px-4 py-3 font-label-md text-label-md whitespace-nowrap transition-colors ${
              active
                ? 'border-pine-deep font-semibold text-pine-deep'
                : 'border-transparent text-text-muted hover:border-border-control hover:text-text-primary'
            }`}
            href={tab.href}
            key={tab.key}
          >
            <MasterIcon className="text-[18px]" name={tab.icon} />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
