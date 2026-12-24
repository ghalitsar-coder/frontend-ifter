import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { MasterViolationCatalog } from '@/components/master-data/MasterViolationCatalog';
import { canManageDiscipline } from '@/libs/DashboardAccess';
import { requireDashboardRoles } from '@/libs/DashboardSession';

type ViolationCatalogPageProps = {
  params: Promise<{ locale: string }>;
};

export const metadata: Metadata = {
  description: 'Katalog jenis pelanggaran, kategori, dan bobot poin kedisiplinan siswa.',
  title: 'Jenis Pelanggaran & Tata Tertib - Attendly',
};

export default async function ViolationCatalogPage(props: ViolationCatalogPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const roles = await requireDashboardRoles({ locale, page: 'kedisiplinan' });
  return <MasterViolationCatalog readOnly={!canManageDiscipline(roles)} />;
}
