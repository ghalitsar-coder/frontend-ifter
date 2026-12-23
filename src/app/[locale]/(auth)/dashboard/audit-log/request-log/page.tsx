import { AuditLogWorkspace } from '@/components/dashboard/AuditLogWorkspace';
import { requireDashboardSession } from '@/libs/DashboardSession';

export default async function RequestLogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requireDashboardSession({ locale, page: 'audit-log' });
  return <AuditLogWorkspace />;
}
