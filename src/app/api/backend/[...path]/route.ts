import { backendRetryHeaders } from '@/libs/backendRetryHeaders';
import { clearBackendToken, readBackendToken } from '@/libs/BackendSession';
import { Env } from '@/libs/Env';

type BackendPassthroughProps = {
  params: Promise<{ path: string[] }>;
};

// Only these browser-facing resources receive the session credential. Each pattern
// matches a whole path; all IDs are positive decimal integers.
const resources = [
  { path: /^v1\/classes$/u, methods: ['GET'] },
  { path: /^v1\/attendance-sessions$/u, methods: ['POST'] },
  { path: /^v1\/attendance-sessions\/[1-9]\d*$/u, methods: ['GET'] },
  { path: /^v1\/attendance-sessions\/[1-9]\d*\/attendances$/u, methods: ['PUT'] },
  { path: /^v1\/attendance-sessions\/[1-9]\d*\/lock$/u, methods: ['POST'] },
  {
    path: /^v1\/discipline\/(types|records|inspections|counseling|summons)$/u,
    methods: ['GET', 'POST'],
  },
  {
    path: /^v1\/discipline\/(types|records|inspections|counseling|summons)\/[1-9]\d*$/u,
    methods: ['PUT', 'DELETE'],
  },
  { path: /^v1\/discipline\/records\/[1-9]\d*\/followup$/u, methods: ['PATCH'] },
  { path: /^v1\/discipline\/summons\/[1-9]\d*\/status$/u, methods: ['PATCH'] },
  { path: /^v1\/discipline\/(students|watchlist)$/u, methods: ['GET'] },
  { path: /^v1\/discipline\/classes\/[1-9]\d*\/students$/u, methods: ['GET'] },
  { path: /^v1\/discipline\/students\/[1-9]\d*\/summary$/u, methods: ['GET'] },
  { path: /^v1\/recaps\/(students|staff)$/u, methods: ['GET', 'POST'] },
  { path: /^v1\/recaps\/students\/[1-9]\d*\/daily$/u, methods: ['GET'] },
  { path: /^v1\/recaps\/(students|staff)\/[1-9]\d*\/verify$/u, methods: ['POST'] },
  { path: /^v1\/staff\/qr-sessions$/u, methods: ['POST'] },
  { path: /^v1\/staff\/qr-sessions\/(active|time-zone)$/u, methods: ['GET'] },
  { path: /^v1\/staff\/qr-sessions\/[1-9]\d*\/code$/u, methods: ['GET'] },
  { path: /^v1\/staff\/qr-sessions\/[1-9]\d*\/close$/u, methods: ['POST'] },
  { path: /^v1\/staff\/attendance\/scan$/u, methods: ['POST'] },
];

function proxyError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message }, meta: {} }, { status });
}

async function forward(request: Request, props: BackendPassthroughProps): Promise<Response> {
  const { path } = await props.params;
  const resourcePath = path.join('/');
  const resource = resources.find((entry) => entry.path.test(resourcePath));
  if (!resource || path.some((segment) => !segment || /[^a-z0-9-]/u.test(segment))) {
    return proxyError(404, 'not_found', 'unknown backend resource');
  }
  if (!resource.methods.includes(request.method)) {
    return proxyError(405, 'method_not_allowed', 'method not allowed for this resource');
  }

  // Only append validated segments to the configured pathname. The browser can
  // supply query parameters, but the scheme and authority always come from config.
  const target = new URL(Env.API_BASE_URL);
  target.pathname = `${target.pathname.replace(/\/$/u, '')}/${resourcePath}`;
  target.search = new URL(request.url).search;

  const token = await readBackendToken();
  if (token === undefined) {
    return proxyError(401, 'unauthorized', 'authentication required');
  }

  const signal = AbortSignal.timeout(15_000);
  try {
    const upstream = await fetch(target, {
      body: ['GET', 'DELETE'].includes(request.method) ? undefined : await request.text(),
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      method: request.method,
      redirect: 'error',
      signal,
    });
    const body = [204, 205, 304].includes(upstream.status) ? null : await upstream.text();
    if (upstream.status === 401) {
      await clearBackendToken();
    }
    const headers = backendRetryHeaders(upstream);
    headers.set('Content-Type', 'application/json');
    return new Response(body, {
      headers,
      status: upstream.status,
    });
  } catch {
    return signal.aborted
      ? proxyError(504, 'timeout', 'backend request timed out')
      : proxyError(502, 'unreachable', 'backend is not reachable');
  }
}

export { forward as DELETE, forward as GET, forward as PATCH, forward as POST, forward as PUT };
