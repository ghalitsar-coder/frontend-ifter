import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MasterSubjectCatalog } from '@/components/master-data/MasterSubjectCatalog';
import { requireDashboardSession } from '@/libs/DashboardSession';

type MasterSubjectCatalogPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: MasterSubjectCatalogPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'MasterDataPage' });
  return { description: t('subjects'), title: `Mata Pelajaran - ${t('title')}` };
}

export default async function MasterSubjectCatalogPage(props: MasterSubjectCatalogPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireDashboardSession({ locale, page: 'master-data' });
  return <MasterSubjectCatalog />;
}
