import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MasterCalendarWorkspace } from '@/components/master-data/MasterCalendarWorkspace';
import { requireDashboardSession } from '@/libs/DashboardSession';

type MasterCalendarPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: MasterCalendarPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'MasterDataPage' });
  return { description: t('holidays'), title: `Kalender Akademik - ${t('title')}` };
}

export default async function MasterCalendarPage(props: MasterCalendarPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireDashboardSession({ locale, page: 'master-data' });
  return <MasterCalendarWorkspace />;
}
