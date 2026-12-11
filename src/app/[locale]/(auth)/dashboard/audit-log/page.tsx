import { requireDashboardSession } from '@/libs/DashboardSession';
import { AuditLog } from '@/components/dashboard/AuditLog';

export default async function AuditPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const session = await requireDashboardSession({ locale, page: 'audit-log' });
  return <AuditLog schoolId={session.schoolId} />;
}
