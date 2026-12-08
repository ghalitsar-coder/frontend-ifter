/**
 * Preserve the backend retry deadline on rate-limited responses.
 * @param response - Upstream response, if available.
 * @returns Browser-facing cache and retry response headers.
 */
export function backendRetryHeaders(response: Response | null): Headers {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  const retryAfter = response?.status === 429 ? response.headers.get('Retry-After') : null;
  if (retryAfter !== null) {
    headers.set('Retry-After', retryAfter);
  }
  return headers;
}
