import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MasterTransferHub } from '@/components/master-data/MasterTransferHub';
import { requireDashboardSession } from '@/libs/DashboardSession';

type MasterImportExportPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: MasterImportExportPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'MasterDataPage' });
  return { description: t('setup_progress'), title: `Pusat Import & Export - ${t('title')}` };
}

export default async function MasterImportExportPage(props: MasterImportExportPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireDashboardSession({ locale, page: 'master-data' });
  return <MasterTransferHub />;
}
