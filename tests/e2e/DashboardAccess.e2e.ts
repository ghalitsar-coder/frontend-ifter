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
  await page.route(/\/api\/backend\/v1\/recaps\/students\?/u, (route) =>
    route.fulfill({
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
    }),
  );
  await page.route(/\/api\/backend\/v1\/recaps\/staff\?/u, (route) =>
    route.fulfill({ json: { data: [] } }),
  );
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

test('allows TU to reach daily attendance and retain recap write controls', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'tu' });
  await mockRecapLists(page);
  await page.route('**/api/auth/session', (route) =>
    route.fulfill({ json: { authenticated: true } }),
  );
  await page.route('**/api/backend/v1/classes', (route) => route.fulfill({ json: { data: [] } }));
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Presensi Harian Siswa' }).click();
  await expect(page).toHaveURL(/\/dashboard\/presensi\?role=tu$/u);

  await page.goto('/dashboard/rekap?role=kepsek');
  await expect(page.getByRole('row', { name: /Siswa Uji/u })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate Rekap' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Verifikasi', exact: true })).toBeEnabled();
});

test('keeps the QR management page restricted to TU', async ({ baseURL, context, page }) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'admin' });
  await page.route('**/api/backend/v1/staff/qr-sessions/active', (route) =>
    route.fulfill({ json: { data: null } }),
  );
  await page.goto('/dashboard/qr?role=tu');
  await expect(page).toHaveURL(/\/dashboard$/u);
});
