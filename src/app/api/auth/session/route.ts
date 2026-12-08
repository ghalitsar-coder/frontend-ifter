import * as z from 'zod';
import { clearBackendToken, readBackendToken, setBackendToken } from '@/libs/BackendSession';
import { backendRetryHeaders } from '@/libs/backendRetryHeaders';
import { Env } from '@/libs/Env';
import type { Envelope, LoginResult } from '@/services/presensiApi';

const credentialsSchema = z.object({
  password: z.string().min(1),
  username: z.string().min(1),
});

const activeSessionSchema = z.object({
  data: z.object({ roles: z.array(z.string().min(1)).min(1) }),
  error: z.never().optional(),
});

const revocationSchema = z.object({
  data: z.object({ revoked: z.literal(true) }),
  error: z.never().optional(),
});

/**
 * Query or revoke the current session using its server-side token.
 *
 * @param token - Access token held by the browser session.
 * @param action - Backend operation to call.
 * @returns The backend response, or null when the operation could not reach it.
 */
async function backendSessionRequest(token: string, action: 'session' | 'logout') {
  return await fetch(`${Env.API_BASE_URL}/v1/auth/${action}`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}` },
    method: action === 'session' ? 'GET' : 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
}

/**
 * Report a backend outage while preserving the session.
 *
 * @param response - Backend response, or null when the service was unreachable.
 * @returns The error response for the browser.
 */
function sessionUnavailable(response: Response | null) {
  return Response.json(
    { code: 'auth_unavailable', message: 'session service unavailable' },
    { headers: backendRetryHeaders(response), status: response?.status === 429 ? 429 : 503 },
  );
}

/**
 * Report whether the backend accepts the browser's session.
 *
 * @returns The current session status or a service error.
 */
export async function GET(): Promise<Response> {
  const token = await readBackendToken();
  if (token === undefined) {
    return Response.json({ authenticated: false });
  }

  const response = await backendSessionRequest(token, 'session');
  if (response?.status === 401) {
    await clearBackendToken();
    return Response.json({ authenticated: false });
  }
  if (response?.ok !== true) {
    return sessionUnavailable(response);
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!activeSessionSchema.safeParse(payload).success) {
    return sessionUnavailable(response);
  }
  return Response.json({ authenticated: true });
}

/**
 * Sign in through POST /v1/auth/login and keep the JWT server-side in the httpOnly cookie.
 *
 * @param request - Login form carrying username and password.
 * @returns The signed-in user, or the backend `{ code, message }` with the backend status.
 */
export async function POST(request: Request): Promise<Response> {
  const credentials = credentialsSchema.safeParse(await request.json().catch(() => null));

  if (!credentials.success) {
    return Response.json(
      { code: 'invalid_credentials', message: 'username and password are required' },
      { status: 401 },
    );
  }

  const response = await fetch(`${Env.API_BASE_URL}/v1/auth/login`, {
    body: JSON.stringify(credentials.data),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);

  if (response === null) {
    return Response.json(
      { code: 'unreachable', message: 'backend is not reachable' },
      { status: 502 },
    );
  }

  const envelope: Envelope<LoginResult> | null = await response.json().catch(() => null);
  if (envelope === null) {
    return Response.json(
      { code: 'internal_error', message: 'backend login response is not JSON' },
      { status: 502 },
    );
  }

  if (!response.ok) {
    return Response.json(
      envelope.error ?? { code: 'internal_error', message: 'backend login failed' },
      { headers: backendRetryHeaders(response), status: response.status },
    );
  }

  const user = envelope.data;
  if (!user || !(await setBackendToken(user.token, user.expires_at))) {
    return Response.json(
      { code: 'internal_error', message: 'backend login response carries no valid session' },
      { status: 502 },
    );
  }

  return Response.json({
    nama: user.nama,
    roles: user.roles,
    user_id: user.user_id,
    username: user.username,
  });
}

/**
 * Revoke the backend access token and clear the browser session.
 *
 * @returns `{ authenticated: false }`.
 */
export async function DELETE(): Promise<Response> {
  const token = await readBackendToken();
  if (token !== undefined) {
    const response = await backendSessionRequest(token, 'logout');
    if (response?.status !== 401) {
      if (response?.status !== 200) {
        return sessionUnavailable(response);
      }
      const payload: unknown = await response.json().catch(() => null);
      if (!revocationSchema.safeParse(payload).success) {
        return sessionUnavailable(response);
      }
    }
    await clearBackendToken();
  }

  return Response.json({ authenticated: false });
}
