import { z } from 'zod';
import { readBackendToken } from '@/libs/BackendSession';
import { decodeBackendToken, isAllowedPage } from '@/libs/DashboardAccess';
import { Env } from '@/libs/Env';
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

const dashboardProfile = z.object({
  name: z.string(),
  school: z.string(),
  period: z.string(),
  time_zone: z.string(),
});
export type DashboardProfile = z.infer<typeof dashboardProfile>;

export async function readDashboardProfile(token?: string): Promise<DashboardProfile | null> {
  if (!token) {
    return null;
  }
  try {
    const response = await fetch(`${Env.API_BASE_URL}/v1/auth/session?profile=1`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return null;
    }
    const envelope = z
      .object({ data: z.object({ profile: dashboardProfile }) })
      .safeParse(await response.json());
    return envelope.success ? envelope.data.data.profile : null;
  } catch {
    return null;
  }
}
