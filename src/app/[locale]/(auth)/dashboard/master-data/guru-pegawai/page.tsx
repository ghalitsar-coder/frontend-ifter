import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MasterStaffWorkspace } from '@/components/master-data/MasterStaffWorkspace';
import { requireDashboardSession } from '@/libs/DashboardSession';

type MasterStaffPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: MasterStaffPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'MasterDataPage' });
  return { description: t('staff'), title: `Guru & Pegawai - ${t('title')}` };
}

export default async function MasterStaffPage(props: MasterStaffPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireDashboardSession({ locale, page: 'master-data' });
  return <MasterStaffWorkspace />;
}
