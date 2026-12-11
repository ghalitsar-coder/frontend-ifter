import { setRequestLocale } from 'next-intl/server';
import { MasterDataWorkspace } from '@/components/master-data/MasterDataWorkspace';
import { requireDashboardSession } from '@/libs/DashboardSession';

export default async function MasterDataPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const { schoolId } = await requireDashboardSession({ locale, page: 'master-data' });
  return <MasterDataWorkspace schoolId={schoolId} />;
}
