import { setRequestLocale } from 'next-intl/server';
import { PresensiAuthGate } from '@/components/presensi/PresensiAuthGate';
import { requireDashboardRoles } from '@/libs/DashboardSession';

type DashboardPresensiPageProps = {
  params: Promise<{ locale: string }>;
};

/**
 * Daily attendance workspace inside the dashboard shell; unauthenticated visits are sent to the
 * sign-in route before any backend query runs.
 *
 * @param props - Route params including locale.
 * @returns The attendance workspace behind the session gate.
 */
export default async function DashboardPresensiPage(props: DashboardPresensiPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);

  await requireDashboardRoles({ locale, page: 'presensi' });

  return (
    <div className="attendly text-body-md text-on-surface">
      <PresensiAuthGate />
    </div>
  );
}
