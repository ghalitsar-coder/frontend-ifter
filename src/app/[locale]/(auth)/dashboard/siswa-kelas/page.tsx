import { HomeroomRoster } from '@/components/presensi/HomeroomRoster';
import { requireDashboardSession } from '@/libs/DashboardSession';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const session = await requireDashboardSession({ locale, page: 'siswa-kelas' });
  return <HomeroomRoster schoolId={session.schoolId} accountId={session.accountId} />;
}
