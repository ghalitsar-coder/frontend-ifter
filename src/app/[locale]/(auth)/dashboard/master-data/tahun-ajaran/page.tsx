import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MasterAcademicYearsWorkspace } from '@/components/master-data/MasterAcademicYearsWorkspace';
import { requireDashboardSession } from '@/libs/DashboardSession';

type MasterAcademicYearsPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: MasterAcademicYearsPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'MasterDataPage' });
  return { description: t('academic_years'), title: `Tahun Ajaran - ${t('title')}` };
}

export default async function MasterAcademicYearsPage(props: MasterAcademicYearsPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireDashboardSession({ locale, page: 'master-data' });
  return <MasterAcademicYearsWorkspace />;
}
