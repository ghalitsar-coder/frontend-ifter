export async function operation<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const res = await fetch('/api/backend/v1/' + path, {
    method,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (!res.ok)
    throw new Error(
      res.status === 409
        ? 'Data berubah atau permintaan bertentangan. Muat ulang sebelum melanjutkan.'
        : res.status === 403
          ? 'Akses ditolak.'
          : res.status === 422
            ? 'Periksa data dan tanggal yang diisi.'
            : 'Permintaan gagal. Silakan coba lagi.',
    );
  const result = await res.json();
  if (result.data === undefined || result.error) throw new Error('Respons API tidak valid.');
  return result.data;
}
