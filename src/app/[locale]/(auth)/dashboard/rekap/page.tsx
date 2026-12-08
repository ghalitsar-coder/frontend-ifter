import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { RecapDashboard } from '@/components/rekap/RecapDashboard';
import { canManageRecaps } from '@/libs/DashboardAccess';
import { requireDashboardRoles } from '@/libs/DashboardSession';

type DashboardRecapPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: DashboardRecapPageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'RecapPage' });

  return {
    title: t('meta_title'),
    description: t('meta_description'),
  };
}

export default async function DashboardRecapPage(props: DashboardRecapPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);

  const roles = await requireDashboardRoles({ locale, page: 'rekap' });
  return <RecapDashboard readOnly={!canManageRecaps(roles)} />;
}
