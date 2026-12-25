import { setRequestLocale } from 'next-intl/server';
import { StaffQrScanWorkspace } from '@/components/presensi/StaffQrScanWorkspace';
import { TeacherAttendanceWorkspace } from '@/components/presensi/TeacherAttendanceWorkspace';
import { readBackendToken } from '@/libs/BackendSession';
import { dashboardRoleForRoles, decodeBackendToken, isAllowedPage } from '@/libs/DashboardAccess';
import { readDashboardProfile } from '@/libs/DashboardSession';
import { redirect } from '@/libs/I18nNavigation';

export default async function DashboardAbsenPage(props: { params: Promise<{ locale: string }> }) {
  const params = await props.params;
  setRequestLocale(params.locale);
  const token = await readBackendToken();
  const session = decodeBackendToken(token);

  if (session === null || session.expired) {
    return redirect({ href: '/sign-in', locale: params.locale });
  }

  if (!isAllowedPage(session.roles, 'absen')) {
    return redirect({ href: '/dashboard', locale: params.locale });
  }

  if (dashboardRoleForRoles(session.roles) !== 'guru') {
    return (
      <div className="attendly text-body-md text-on-surface">
        <StaffQrScanWorkspace />
      </div>
    );
  }

  const profile = await readDashboardProfile(token);

  return (
    <div className="attendly text-body-md text-on-surface">
      <TeacherAttendanceWorkspace
        displayName={profile?.name ?? 'Guru'}
        period={profile?.period ?? ''}
        school={profile?.school ?? ''}
        timeZone={profile?.time_zone ?? 'Asia/Jakarta'}
      />
    </div>
  );
}
