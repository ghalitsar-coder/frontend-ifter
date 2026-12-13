import { StaffLog } from '@/components/operations/StaffLog';
import { requireDashboardSession } from '@/libs/DashboardSession';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const session = await requireDashboardSession({ locale, page: 'riwayat-presensi' });
  return <StaffLog accountId={session.accountId} schoolId={session.schoolId} manual={false} />;
}
