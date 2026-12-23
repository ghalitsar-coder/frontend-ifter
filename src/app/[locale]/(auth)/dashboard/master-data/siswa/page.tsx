import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MasterStudentsWorkspace } from '@/components/master-data/MasterStudentsWorkspace';
import { requireDashboardSession } from '@/libs/DashboardSession';

type MasterStudentsPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: MasterStudentsPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'MasterDataPage' });
  return { description: t('students'), title: `Data Siswa & Rombel - ${t('title')}` };
}

export default async function MasterStudentsPage(props: MasterStudentsPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireDashboardSession({ locale, page: 'master-data' });
  return <MasterStudentsWorkspace />;
}
