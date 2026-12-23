import { setRequestLocale } from 'next-intl/server';
import { AdminCommandCenter } from '@/components/dashboard/AdminCommandCenter';
import { RecapDashboard } from '@/components/rekap/RecapDashboard';
import { readBackendToken } from '@/libs/BackendSession';
import {
  dashboardHrefForRoles,
  dashboardRoleForRoles,
  decodeBackendToken,
} from '@/libs/DashboardAccess';
import { readDashboardProfile } from '@/libs/DashboardSession';
import { Link, redirect } from '@/libs/I18nNavigation';

export default async function DashboardPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params;
  setRequestLocale(locale);

  const token = await readBackendToken();
  const session = decodeBackendToken(token);
  if (session && !session.expired) {
    const role = dashboardRoleForRoles(session.roles);
    if (role === 'kepsek') {
      return <RecapDashboard readOnly />;
    }
    if (role === 'admin') {
      const profile = await readDashboardProfile(token);
      return <AdminCommandCenter displayName={profile?.name ?? 'Administrator'} />;
    }
    if (role === 'tu') {
      return (
        <section className="space-y-5">
          <h1 className="text-2xl font-bold">Layanan tata usaha</h1>
          <div className="flex flex-wrap gap-3">
            <Link
              className="rounded-xl border border-border bg-white px-5 py-4 font-semibold"
              href="/dashboard/rekap"
            >
              Rekap absensi siswa
            </Link>
          </div>
        </section>
      );
    }
    if (role) {
      return redirect({ href: dashboardHrefForRoles(session.roles), locale });
    }
  }

  return redirect({ href: '/sign-in', locale });
}
