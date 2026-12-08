import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearBackendToken, readBackendToken, setBackendToken } from '@/libs/BackendSession';
import { Env } from '@/libs/Env';
import { DELETE, GET, POST } from './route';

vi.mock(import('@/libs/BackendSession'), () => ({
  clearBackendToken: vi.fn<typeof clearBackendToken>(),
  readBackendToken: vi.fn<typeof readBackendToken>(),
  setBackendToken: vi.fn<typeof setBackendToken>(),
}));

describe('session route', () => {
  const requestBackend = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', requestBackend);
    vi.mocked(readBackendToken).mockResolvedValue('backend-token');
    vi.mocked(setBackendToken).mockResolvedValue(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates the cookie with the backend', async () => {
    requestBackend.mockResolvedValue(Response.json({ data: { roles: ['guru'] } }));

    const response = await GET();
    await expect(response.json()).resolves.toStrictEqual({ authenticated: true });
    expect(requestBackend).toHaveBeenCalledWith(
      `${Env.API_BASE_URL}/v1/auth/session`,
      expect.objectContaining({
        headers: { Authorization: 'Bearer backend-token' },
        redirect: 'error',
      }),
    );
  });

  it('rejects a successful response without a valid session envelope', async () => {
    requestBackend.mockResolvedValue(Response.json({ error: { code: 'unavailable' } }));

    const response = await GET();
    expect(response.status).toBe(503);
    expect(clearBackendToken).not.toHaveBeenCalled();
  });

  it('clears a rejected session', async () => {
    requestBackend.mockResolvedValue(new Response(null, { status: 401 }));

    const response = await GET();
    await expect(response.json()).resolves.toStrictEqual({ authenticated: false });
    expect(clearBackendToken).toHaveBeenCalledOnce();
  });

  it('keeps the cookie when logout cannot revoke the token', async () => {
    requestBackend.mockResolvedValue(new Response(null, { status: 503 }));

    const response = await DELETE();
    expect(response.status).toBe(503);
    expect(clearBackendToken).not.toHaveBeenCalled();
  });

  it('revokes the token before clearing the cookie', async () => {
    requestBackend.mockResolvedValue(Response.json({ data: { revoked: true } }));

    const response = await DELETE();
    expect(response.status).toBe(200);
    expect(requestBackend).toHaveBeenCalledWith(
      `${Env.API_BASE_URL}/v1/auth/logout`,
      expect.objectContaining({
        headers: { Authorization: 'Bearer backend-token' },
        method: 'POST',
        redirect: 'error',
      }),
    );
    expect(clearBackendToken).toHaveBeenCalledOnce();
  });

  it('preserves the cookie if logout lacks a revocation acknowledgement', async () => {
    requestBackend.mockResolvedValue(Response.json({ data: { revoked: false } }));

    const response = await DELETE();
    expect(response.status).toBe(503);
    expect(clearBackendToken).not.toHaveBeenCalled();
  });

  it('sets the cookie expiration from the sign-in result', async () => {
    const expiresAt = '2026-12-07T00:15:00Z';
    requestBackend.mockResolvedValue(
      Response.json({
        data: { expires_at: expiresAt, token: 'backend-token' },
      }),
    );
    const request = new Request('http://frontend.test/api/auth/session', {
      body: JSON.stringify({ password: 'password', username: 'guru' }),
      method: 'POST',
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    expect(requestBackend).toHaveBeenCalledWith(
      `${Env.API_BASE_URL}/v1/auth/login`,
      expect.objectContaining({
        redirect: 'error',
      }),
    );
    expect(setBackendToken).toHaveBeenCalledWith('backend-token', expiresAt);
  });
});
