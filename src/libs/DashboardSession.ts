import { readBackendToken } from '@/libs/BackendSession';
import { decodeBackendToken, isAllowedPage } from '@/libs/DashboardAccess';
import { redirect } from '@/libs/I18nNavigation';

type DashboardRoute = { locale: string; page: string };

export async function requireDashboardSession(options: DashboardRoute) {
  const session = decodeBackendToken(await readBackendToken());
  if (session === null || session.expired) {
    return redirect({ href: '/sign-in', locale: options.locale });
  }
  if (!isAllowedPage(session.roles, options.page)) {
    return redirect({ href: '/dashboard', locale: options.locale });
  }
  return session;
}

/**
 * Read the signed-in roles and redirect when the session cannot open the dashboard page.
 * @param options - Locale and dashboard route segment.
 * @returns Roles from the current session.
 */
export async function requireDashboardRoles(options: DashboardRoute) {
  const session = await requireDashboardSession(options);
  return session.roles;
}
