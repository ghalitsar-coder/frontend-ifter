import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MasterSchoolProfileWorkspace } from '@/components/master-data/MasterSchoolProfileWorkspace';
import { requireDashboardSession } from '@/libs/DashboardSession';

type MasterSchoolProfilePageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: MasterSchoolProfilePageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'MasterDataPage' });
  return { description: t('title'), title: `Profil & Identitas Sekolah - ${t('title')}` };
}

export default async function MasterSchoolProfilePage(props: MasterSchoolProfilePageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireDashboardSession({ locale, page: 'master-data' });
  return <MasterSchoolProfileWorkspace />;
}
