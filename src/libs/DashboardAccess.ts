// Cookie name mirrors BackendSession.BACKEND_SESSION_COOKIE; kept literal so the proxy stays
// free of next/headers and Env imports (middleware bundle-size convention).
export const SESSION_COOKIE_NAME = 'ifter_token';

const RECAP_MANAGERS = ['admin', 'tu'];

// The Go backend enforces the same permissions on data reads and writes.
const RESTRICTED_PAGES = new Map<string, readonly string[]>([
  ['absen', ['admin', 'guru', 'kesiswaan']],
  ['kedisiplinan', ['kesiswaan', 'kepala_sekolah', 'kepsek']],
  ['surat', ['guru']],
  ['status-staf', ['tu']],
  ['riwayat-presensi', ['guru']],
  ['audit-log', ['admin']],
  ['master-data', ['admin']],
  ['siswa-kelas', ['guru']],
  ['presensi', ['guru']],
  ['qr', ['tu']],
  ['rekap', [...RECAP_MANAGERS, 'kepala_sekolah', 'kepsek']],
]);

type DecodedToken = {
  expired: boolean;
  roles: string[];
  schoolId?: number;
  accountId?: string;
};

/**
 * Read the roles and expiry out of the backend JWT without verifying its signature; the signature
 * is the backend's job on every proxied API call.
 *
 * @param token - Raw `ifter_token` cookie value, or undefined when nobody is signed in.
 * @returns Decoded claims, or null when the cookie is missing or unreadable.
 */
export function decodeBackendToken(token?: string): DecodedToken | null {
  const payloadSegment = token?.split('.')[1];

  if (payloadSegment === undefined) {
    return null;
  }

  try {
    const base64 = payloadSegment.replaceAll('-', '+').replaceAll('_', '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const claims: unknown = JSON.parse(atob(padded));

    if (typeof claims !== 'object' || claims === null) {
      return null;
    }

    const schoolId = 'school_id' in claims ? claims.school_id : undefined;
    return {
      ...('sub' in claims && typeof claims.sub === 'string' ? { accountId: claims.sub } : {}),
      expired: 'exp' in claims && typeof claims.exp === 'number' && claims.exp * 1000 <= Date.now(),
      roles:
        'roles' in claims && Array.isArray(claims.roles)
          ? claims.roles.filter((r): r is string => typeof r === 'string')
          : [],
      schoolId:
        typeof schoolId === 'number' && Number.isSafeInteger(schoolId) && schoolId > 0
          ? schoolId
          : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Decide whether a signed-in role may open one dashboard page.
 *
 * @param roles - Roles from the backend JWT.
 * @param page - Segment after `/dashboard` (empty string for the dashboard root itself).
 * @returns True when the page is unrestricted or one of the roles may see it.
 */
export function isAllowedPage(roles: string[], page: string): boolean {
  const allowedRoles = RESTRICTED_PAGES.get(page);
  return allowedRoles === undefined || roles.some((role) => allowedRoles.includes(role));
}

/**
 * Determine whether the account can generate and verify monthly recaps.
 * @param roles - Roles from the backend session.
 * @returns True for an account with TU or admin privileges.
 */
export function canManageRecaps(roles: string[]): boolean {
  return roles.some((role) => RECAP_MANAGERS.includes(role));
}

/**
 * Determine whether the account can create, edit, or delete student discipline records.
 * @param roles - Roles from the backend session.
 * @returns True for an account with the kesiswaan role.
 */
export function canManageDiscipline(roles: string[]): boolean {
  return roles.includes('kesiswaan');
}

/**
 * Selects the workspace used by the sidebar and the sign-in redirect.
 *
 * @param roles - Roles from the signed-in account.
 * @returns The preferred workspace, or undefined for an unrecognized role.
 */
export function dashboardRoleForRoles(roles: string[]) {
  for (const role of ['kesiswaan', 'tu', 'guru'] as const) {
    if (roles.includes(role)) {
      return role;
    }
  }

  if (roles.includes('admin')) {
    return 'admin';
  }

  return roles.includes('kepala_sekolah') || roles.includes('kepsek') ? 'kepsek' : undefined;
}

/**
 * Selects the landing page for the signed-in account.
 *
 * @param roles - Roles from the signed-in account.
 * @returns The role-specific dashboard URL.
 */
export function dashboardHrefForRoles(roles: string[]): string {
  const role = dashboardRoleForRoles(roles);
  const destinations = {
    admin: '/dashboard/master-data',
    guru: '/dashboard/presensi?role=guru',
    kepsek: '/dashboard?role=kepsek',
    kesiswaan: '/dashboard/kedisiplinan?role=kesiswaan',
    tu: '/dashboard/qr?role=tu',
  };
  return role === undefined ? '/dashboard' : destinations[role];
}
