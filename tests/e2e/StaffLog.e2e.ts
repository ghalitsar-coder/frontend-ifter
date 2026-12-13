import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';
import type { BrowserContext } from '@playwright/test';

async function signIn(context: BrowserContext, url: string, role: 'guru' | 'tu') {
  const claims = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, roles: [role], school_id: 1 }),
  ).toString('base64url');
  await context.addCookies([
    { httpOnly: true, name: 'ifter_token', url, value: `test.${claims}.signature` },
  ]);
}

test('TU saves the displayed revision and sees a locked day after reload', async ({
  baseURL,
  context,
  page,
}) => {
  await signIn(context, baseURL ?? 'http://localhost:3008', 'tu');
  const date = '2026-12-02';
  const entry = {
    tanggal: date,
    status: 'sakit',
    metode: 'manual',
    keterangan: 'Surat dokter',
    jam_masuk: null,
    jam_pulang: null,
  };
  const staff = { staff_id: 11, nama: 'Guru Uji', period_locked: false, revision: 0 };
  let saved = false;
  let attempts = 0;
  await page.route(/\/staff\/attendance\/daily(?:\?|$)/u, async (route) => {
    await route.fulfill({
      json: {
        data: {
          tanggal: date,
          today: date,
          time_zone: 'Asia/Jakarta',
          staff: [
            saved
              ? { ...staff, period_locked: true, revision: 1, attendance: entry }
              : { ...staff, attendance: null },
          ],
        },
      },
    });
  });
  await page.route('**/api/backend/v1/staff/attendance/daily/11', async (route) => {
    expect(route.request().method()).toBe('PUT');
    expect(route.request().postDataJSON()).toStrictEqual({
      tanggal: date,
      status: 'sakit',
      keterangan: 'Surat dokter',
      revision: 0,
    });
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({ status: 503, json: { error: { code: 'unavailable' } } });
      return;
    }
    saved = true;
    await route.fulfill({ json: { data: { ...staff, revision: 1, attendance: entry } } });
  });

  await page.goto('/dashboard/status-staf');
  await expect(page.getByRole('heading', { name: 'Status Staf Manual' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('sakit');
  await page.getByLabel('Keterangan', { exact: true }).fill('Surat dokter');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.locator('form').getByRole('alert')).toContainText('gagal disimpan');
  await expect(page.getByLabel('Keterangan', { exact: true })).toHaveValue('Surat dokter');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByRole('status')).toContainText('Tersimpan');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Status', exact: true })).toHaveValue('sakit');
  await expect(page.getByRole('combobox', { name: 'Status', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Keterangan', { exact: true })).toHaveValue('Surat dokter');
  await expect(page.getByText('Rekap dikunci')).toBeVisible();
  await page.goto('/dashboard/riwayat-presensi?role=guru');
  await expect(page).toHaveURL(/\/dashboard$/u);
});

test('guru opens personal history from the sidebar and sees the school-local scan times', async ({
  baseURL,
  context,
  page,
}) => {
  await signIn(context, baseURL ?? 'http://localhost:3008', 'guru');
  await page.route('**/api/backend/v1/**', async (route) => {
    await route.fulfill({ status: 503, json: { error: { code: 'unavailable' } } });
  });
  await page.route(/\/staff\/attendance\/me(?:\?|$)/u, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const date = params.get('bulan');
    await route.fulfill({
      json: {
        data: {
          bulan: date === null ? 12 : 11,
          tahun: 2026,
          time_zone: 'Asia/Jakarta',
          records:
            date === null
              ? [
                  {
                    tanggal: '2026-12-01',
                    status: 'hadir',
                    metode: 'qr',
                    keterangan: null,
                    jam_masuk: '2026-12-01T00:03:00Z',
                    jam_pulang: '2026-12-01T07:04:00Z',
                  },
                ]
              : [],
        },
      },
    });
  });
  await page.route('**/api/backend/v1/classes**', async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
  await page.goto('/dashboard/surat');
  await page.getByRole('link', { name: 'Riwayat Presensi Saya' }).click();
  await expect(page.getByRole('heading', { name: 'Riwayat Presensi Saya' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Hadir.*07:03.*14:04/u })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('row', { name: /Hadir.*07:03.*14:04/u })).toBeVisible();
  await page.getByLabel('Bulan', { exact: true }).fill('2026-11');
  await expect(page.getByText('Belum ada catatan pada bulan ini.')).toBeVisible();
  const denial = await page.request.get('/dashboard/status-staf?role=tu', { maxRedirects: 0 });
  expect(denial.status()).toBe(307);
  expect(denial.headers().location).toMatch(/\/dashboard$/u);
});
