import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

async function setSession(input: { context: BrowserContext; url: string; role: string }) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
      roles: [input.role],
      school_id: 1,
    }),
  ).toString('base64url');
  await input.context.addCookies([
    { httpOnly: true, name: 'ifter_token', url: input.url, value: `${header}.${payload}.test` },
  ]);
}

async function mockRecapLists(page: Page) {
  await page.route(/\/api\/backend\/v1\/recaps\/students\?/u, async (route) => {
    await route.fulfill({
      json: {
        data: [
          {
            id: 13,
            student_id: 1,
            student_name: 'Siswa Uji',
            class_id: 2,
            class_name: 'II A',
            total_hadir: 3,
            total_izin: 0,
            total_sakit: 0,
            total_alpa: 1,
            total_dijadwalkan: 4,
            total_belum_tercatat: 0,
            persentase_hadir: 75,
            source_revision: 'a'.repeat(64),
            status_kunci: 'draft',
          },
        ],
      },
    });
  });
  await page.route(/\/api\/backend\/v1\/recaps\/staff\?/u, async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
}

test('opens school recaps read-only for the principal despite a role query parameter', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'kepala_sekolah' });
  await mockRecapLists(page);
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Evaluasi Kehadiran & Guru' }).click();
  await expect(page).toHaveURL(/\/dashboard\/rekap\?role=kepsek$/u);

  await page.goto('/dashboard/rekap?role=tu');
  await expect(page.getByRole('row', { name: /Siswa Uji/u })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate Rekap' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Verifikasi', exact: true })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Pegawai' }).click();
  await expect(page.getByRole('tab', { name: 'Pegawai' })).toHaveAttribute('aria-selected', 'true');
});

test('keeps TU out of daily attendance and retains recap write controls', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'tu' });
  await mockRecapLists(page);
  await page.route('**/api/auth/session', async (route) => {
    await route.fulfill({ json: { authenticated: true } });
  });
  await page.route('**/api/backend/v1/classes{,?scope=assigned}', async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
  await page.goto('/dashboard');
  const sidebar = page.locator('#app-sidebar');
  await expect(sidebar.getByRole('link', { name: 'Rekap Absensi Siswa' })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: /Master Siswa|Master Guru/u })).toHaveCount(0);
  await expect(sidebar.getByRole('link', { name: 'Cetak Buku Induk Siswa' })).toHaveCount(0);
  await expect(sidebar.locator('a[href*="/dashboard/surat"]')).toBeVisible();
  await expect(page.locator('#app-sidebar a[href*="/dashboard/presensi"]')).toHaveCount(0);
  await page.goto('/dashboard/presensi?role=guru');
  await expect(page).toHaveURL(/\/dashboard$/u);
  await page.goto('/dashboard/presensi/histori');
  await expect(page).toHaveURL(/\/dashboard$/u);

  await page.goto('/dashboard/rekap?role=kepsek');
  await expect(page.getByRole('row', { name: /Siswa Uji/u })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate Rekap' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Verifikasi', exact: true })).toBeEnabled();
});

test('gives a teacher setup guidance without opening a synthetic class', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'guru' });
  await page.route('**/api/auth/session', async (route) => {
    await route.fulfill({ json: { authenticated: true } });
  });
  await page.route('**/api/backend/v1/classes?scope=assigned', async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
  await page.goto('/dashboard/presensi');
  await expect(page.getByText(/Belum ada kelas aktif yang ditugaskan kepada Anda/u)).toBeVisible();
  await expect(page.getByText(/Hubungi admin agar/u)).toBeVisible();
  await expect(page.getByRole('button', { name: /Simpan/u })).toHaveCount(0);
});

test('requires a finalized student source while keeping staff generation available', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'tu' });
  await page.route(/\/api\/backend\/v1\/recaps\/students\?/u, async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
  await page.route(/\/api\/backend\/v1\/recaps\/staff\?/u, async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
  await page.goto('/dashboard/rekap');
  await expect(page.getByText(/Belum ada presensi siswa yang difinalisasi/u)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate Rekap' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Pegawai' }).click();
  await expect(page.getByRole('button', { name: 'Generate Rekap' })).toBeEnabled();
});

test('keeps the QR management page restricted to TU', async ({ baseURL, context, page }) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'admin' });
  await page.route('**/api/backend/v1/staff/qr-sessions/active', async (route) => {
    await route.fulfill({ json: { data: null } });
  });
  await page.goto('/dashboard/qr?role=tu');
  await expect(page).toHaveURL(/\/dashboard$/u);
});

test('admin reloads audit events and recovers from an unavailable API', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'admin' });
  let available = true;
  await page.route('**/api/backend/v1/audit-log?before=0', async (route) => {
    if (available) {
      await route.fulfill({
        json: {
          data: [
            {
              id: 14,
              actor_id: 3,
              action: 'PUT /v1/test/:id',
              resource_id: 1,
              status: 200,
              created_at: '2026-12-11T08:00:00Z',
            },
          ],
        },
      });
      return;
    }

    await route.fulfill({ status: 503, json: { error: { code: 'audit_unavailable' } } });
  });
  await page.goto('/dashboard/audit-log');
  await expect(page.getByText('PUT /v1/test/:id')).toBeVisible();
  await page.reload();
  await expect(page.getByText('PUT /v1/test/:id')).toBeVisible();
  available = false;
  await page.getByRole('button', { name: 'Muat ulang' }).click();
  await expect(page.getByText('Gagal memuat audit log.')).toBeVisible();
  available = true;
  await page.getByRole('button', { name: 'Muat ulang' }).click();
  await expect(page.getByText('PUT /v1/test/:id')).toBeVisible();
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'guru' });
  await page.goto('/dashboard/audit-log');
  await expect(page).not.toHaveURL(/\/dashboard\/audit-log$/u);
  await expect(page.getByRole('heading', { name: 'Audit Log' })).toHaveCount(0);
});

test('TU retries the finalized source list and a principal cannot open it', async ({
  baseURL,
  context,
  page,
}) => {
  const url = baseURL ?? 'http://localhost:3008';
  await setSession({ context, url, role: 'tu' });
  await mockRecapLists(page);
  let reads = 0;
  let available = false;
  await page.route('**/recaps/students/sources?**', async (route) => {
    reads += 1;
    const query = new URL(route.request().url()).searchParams;
    expect(Number(query.get('bulan'))).toBeGreaterThan(0);
    expect(Number(query.get('tahun'))).toBeGreaterThan(2000);
    if (!available) {
      await route.fulfill({ status: 503, json: { error: { code: 'unavailable' } } });
      return;
    }
    await route.fulfill({
      json: {
        data: [
          {
            session_id: 13,
            tanggal: '2026-12-01',
            class_name: '2A',
            teacher_name: 'Wali Uji',
            total_recorded: 9,
          },
        ],
      },
    });
  });
  await page.goto('/dashboard/rekap');
  await page.getByText('Sesi presensi sumber rekap sekolah').click();
  const retry = page.getByRole('button', { name: 'Coba lagi' });
  await expect(retry).toBeVisible();
  available = true;
  await retry.click();
  await expect(page.getByText(/Wali Uji.*9 siswa tercatat/u)).toBeVisible();
  const initialReads = reads;
  await setSession({ context, url, role: 'kepala_sekolah' });
  await page.reload();
  await expect(page.getByText('Sesi presensi sumber rekap sekolah')).toHaveCount(0);
  expect(reads).toBe(initialReads);
});
