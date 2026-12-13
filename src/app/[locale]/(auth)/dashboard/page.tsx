import { setRequestLocale } from 'next-intl/server';
import { RecapDashboard } from '@/components/rekap/RecapDashboard';
import { readBackendToken } from '@/libs/BackendSession';
import {
  dashboardHrefForRoles,
  dashboardRoleForRoles,
  decodeBackendToken,
} from '@/libs/DashboardAccess';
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
    if (role === 'admin' || role === 'tu') {
      const links: [string, string][] =
        role === 'admin'
          ? [
              ['Master data sekolah', '/dashboard/master-data'],
              ['Audit log', '/dashboard/audit-log'],
            ]
          : [
              ['Rekap absensi siswa', '/dashboard/rekap'],
              ['Surat izin siswa', '/dashboard/surat'],
            ];
      return (
        <section className="space-y-5">
          <h1 className="text-2xl font-bold">
            {role === 'admin' ? 'Dashboard admin' : 'Layanan tata usaha'}
          </h1>
          <div className="flex flex-wrap gap-3">
            {links.map(([label, href]) => (
              <Link
                key={href}
                href={href}
                className="rounded-xl border border-border bg-white px-5 py-4 font-semibold"
              >
                {label}
              </Link>
            ))}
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
