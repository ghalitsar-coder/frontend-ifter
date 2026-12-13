import { StaffLog } from '@/components/operations/StaffLog';
import { requireDashboardSession } from '@/libs/DashboardSession';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const session = await requireDashboardSession({ locale, page: 'status-staf' });
  return <StaffLog schoolId={session.schoolId} manual />;
}
