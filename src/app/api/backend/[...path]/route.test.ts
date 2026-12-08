import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearBackendToken, readBackendToken } from '@/libs/BackendSession';
import { Env } from '@/libs/Env';
import { DELETE, GET, POST } from './route';

const handlers = { DELETE, GET, POST };

vi.mock(import('@/libs/BackendSession'), () => ({
  clearBackendToken: vi.fn<typeof clearBackendToken>(),
  readBackendToken: vi.fn<typeof readBackendToken>(),
}));

function call(method: 'GET' | 'POST' | 'DELETE', path: string[], query = '') {
  return handlers[method](
    new Request(`http://app.test/api/backend/${path.join('/')}${query}`, { method }),
    {
      params: Promise.resolve({ path }),
    },
  );
}

describe('Backend proxy', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('forwards a permitted list query to the configured backend without following redirects', async () => {
    vi.mocked(readBackendToken).mockResolvedValue('test-session');
    const fetchBackend = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ data: [] }));
    vi.stubGlobal('fetch', fetchBackend);
    const response = await call('GET', ['v1', 'discipline', 'students'], '?class_id=4');
    expect(response.status).toBe(200);
    expect(String(fetchBackend.mock.calls[0]?.[0])).toBe(
      [Env.API_BASE_URL, 'v1/discipline/students?class_id=4'].join('/'),
    );
    expect(fetchBackend.mock.calls[0]?.[1]).toMatchObject({
      redirect: 'error',
      signal: expect.any(AbortSignal),
    });
  });

  it.each([
    ['GET', ['v1', 'unlisted']],
    ['GET', ['v2', 'classes']],
    ['GET', ['v1', 'discipline', 'records', '']],
    ['POST', ['v1', 'classes']],
  ] as const)(
    'rejects an unsupported request before using credentials (%s %j)',
    async (method, path) => {
      const fetchBackend = vi.fn<typeof fetch>();
      vi.stubGlobal('fetch', fetchBackend);
      const response = await call(method, [...path]);
      expect([404, 405]).toContain(response.status);
      expect(readBackendToken).not.toHaveBeenCalled();
      expect(fetchBackend).not.toHaveBeenCalled();
    },
  );

  it('returns the deletion rejection and backend envelope to the browser', async () => {
    vi.mocked(readBackendToken).mockResolvedValue('test-session');
    const error = { error: { code: 'conflict' }, meta: { request_id: 'example' } };
    const fetchBackend = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json(error, { status: 409 }));
    vi.stubGlobal('fetch', fetchBackend);
    const response = await call('DELETE', ['v1', 'discipline', 'types', '2']);
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toStrictEqual(error);
    expect(fetchBackend.mock.calls[0]?.[1]).toMatchObject({ method: 'DELETE' });
    expect(clearBackendToken).not.toHaveBeenCalled();
  });

  it('preserves an empty successful deletion response', async () => {
    vi.mocked(readBackendToken).mockResolvedValue('test-session');
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 })),
    );
    const response = await call('DELETE', ['v1', 'discipline', 'records', '2']);
    expect(response.status).toBe(204);
  });

  it('preserves the backend retry deadline with the rate limit response', async () => {
    vi.mocked(readBackendToken).mockResolvedValue('test-session');
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          Response.json(
            { error: { code: 'rate_limited', message: 'too many requests' } },
            { headers: { 'Retry-After': '22' }, status: 429 },
          ),
        ),
    );
    const response = await call('GET', ['v1', 'classes']);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('22');
  });
});
