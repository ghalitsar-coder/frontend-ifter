import { cookies } from 'next/headers';
import { Env } from '@/libs/Env';

/**
 * Name of the httpOnly cookie holding the backend JWT; the browser never reads it.
 */
const BACKEND_SESSION_COOKIE = 'ifter_token';

/**
 * Read the backend JWT of the current request.
 *
 * @returns The token, or undefined when nobody is signed in.
 */
export async function readBackendToken(): Promise<string | undefined> {
  const cookieStore = await cookies();

  return cookieStore.get(BACKEND_SESSION_COOKIE)?.value;
}

/**
 * Store the backend JWT for the whole app.
 *
 * @param token - JWT issued by POST /v1/auth/login.
 * @param expiresAt - Exact expiration returned by the backend.
 * @returns Whether the backend supplied a usable session.
 */
export async function setBackendToken(token: string, expiresAt: string): Promise<boolean> {
  const expires = new Date(expiresAt);

  if (!token || !Number.isFinite(expires.getTime()) || expires.getTime() <= Date.now()) {
    return false;
  }

  const cookieStore = await cookies();

  cookieStore.set({
    expires,
    httpOnly: true,
    name: BACKEND_SESSION_COOKIE,
    path: '/',
    sameSite: 'lax',
    secure: Env.NODE_ENV === 'production',
    value: token,
  });
  return true;
}

/**
 * Forget the backend JWT of the current request.
 */
export async function clearBackendToken(): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.delete(BACKEND_SESSION_COOKIE);
}
