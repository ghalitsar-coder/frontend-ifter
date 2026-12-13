const errorMessages = new Map([
  [409, 'Data berubah atau permintaan bertentangan. Muat ulang sebelum melanjutkan.'],
  [403, 'Akses ditolak.'],
  [422, 'Periksa data dan tanggal yang diisi.'],
]);

export async function operation<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const options: RequestInit = {
    method,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
  };
  if (data !== undefined) {
    options.body = JSON.stringify(data);
  }
  const res = await fetch(`/api/backend/v1/${path}`, options);
  if (!res.ok) {
    throw new Error(errorMessages.get(res.status) ?? 'Permintaan gagal. Silakan coba lagi.');
  }
  const result: { data?: T; error?: unknown } = await res.json();
  if (result.data === undefined || result.error) {
    throw new Error('Respons API tidak valid.');
  }
  return result.data;
}
