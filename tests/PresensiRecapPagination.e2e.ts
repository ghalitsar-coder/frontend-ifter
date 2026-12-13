import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const HISTORY_URL = '/dashboard/presensi/histori';

const FIRST_NAMES = [
  'Aditya',
  'Aisyah',
  'Budi',
  'Cahaya',
  'Dimas',
  'Eka',
  'Fajar',
  'Gita',
  'Hadi',
  'Indah',
  'Joko',
  'Kartika',
  'Lukman',
  'Maya',
  'Naufal',
  'Olivia',
  'Putra',
  'Qory',
  'Rian',
  'Siti',
  'Taufik',
  'Umi',
  'Vanesha',
  'Wahyu',
  'Xaverius',
  'Yuni',
  'Zainal',
  'Annisa',
  'Bambang',
  'Citra',
  'Doni',
  'Eri',
  'Farel',
  'Giring',
  'Hanum',
  'Irfan',
  'Jihan',
  'Kirana',
];

/**
 * Build the recap rows the page will render, one per seeded student.
 *
 * @returns Thirty-eight recap payloads shaped like the backend response.
 */
function recapRows() {
  return FIRST_NAMES.map((firstName, index) => ({
    class_id: 8,
    class_name: 'VIII A',
    created_at: '2026-10-31T00:00:00Z',
    id: index + 1,
    bulan: 10,
    persentase_hadir: index % 13 === 0 ? 78 : 100 - (index % 5),
    status_kunci: index % 2 === 0 ? 'dikunci' : 'draft',
    student_id: 1001 + index,
    student_name: `${firstName} Pratama`,
    tahun: 2026,
    total_alpa: index % 13 === 0 ? 4 : 0,
    total_belum_tercatat: 0,
    total_dijadwalkan: 20,
    total_hadir: 18 - (index % 5),
    total_izin: index % 7 === 0 ? 1 : 0,
    total_sakit: index % 3 === 0 ? 1 : 0,
    source_revision: 'a'.repeat(64),
    verified_by: index % 2 === 0 ? 1 : null,
  }));
}

/**
 * Serve the recap list from a fixture instead of the Go backend.
 *
 * @param page - Playwright page whose backend calls are intercepted.
 */
async function stubRecapApi(page: Page) {
  await page.route('**/api/backend/v1/recaps/students**', async (route) => {
    await route.fulfill({
      body: JSON.stringify({ data: recapRows() }),
      contentType: 'application/json',
      status: 200,
    });
  });
}

/**
 * Build an unsigned session token the proxy accepts for the given roles.
 *
 * @param roles - Staff roles carried in the token claims.
 * @returns A JWT-shaped token string.
 */
function sessionToken(roles: string[]) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
  const claims = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
      roles,
      school_id: 1,
    }),
  ).toString('base64url');
  return `${header}.${claims}.test-signature`;
}

test.describe('Presensi recap pagination', () => {
  test.describe.configure({ timeout: 90_000 });

  test.beforeEach(async ({ context }) => {
    await context.addCookies([
      {
        httpOnly: true,
        name: 'ifter_token',
        url: test.info().project.use.baseURL ?? 'http://localhost:3008',
        value: sessionToken(['guru']),
      },
    ]);
  });

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/auth/session', async (route) => {
      await route.fulfill({ json: { authenticated: true } });
    });
    await stubRecapApi(page);
  });

  test('splits the roster into ten rows per page', async ({ page }) => {
    await page.goto(HISTORY_URL);

    await expect(page.locator('h1', { hasText: 'Riwayat & rekap kelas' })).toBeVisible();

    await expect(page.locator('tbody tr')).toHaveCount(10);
    await expect(page.getByText(/Menampilkan 1–10 dari 38 siswa/u)).toBeVisible();
  });

  test('moves to the next page and back', async ({ page }) => {
    await page.goto(HISTORY_URL);

    const rows = page.locator('tbody tr');
    const counter = page.getByText(/Menampilkan/u).first();

    await expect(counter).toHaveText(/Menampilkan 1–10 dari 38 siswa/u);
    await expect(rows).toHaveCount(10);
    const firstStudentOnPageOne = rows.first().getByRole('rowheader');

    await expect(firstStudentOnPageOne).toContainText('Aditya Pratama');

    await page.getByRole('button', { name: 'Go to next page' }).click();
    await expect(counter).toHaveText(/Menampilkan 11–20 dari 38 siswa/u);
    await expect(rows).toHaveCount(10);
    await expect(firstStudentOnPageOne).toContainText('Joko Pratama');

    await page.getByRole('button', { name: 'Go to previous page' }).click();
    await expect(counter).toHaveText(/Menampilkan 1–10 dari 38 siswa/u);
    await expect(rows).toHaveCount(10);
    await expect(firstStudentOnPageOne).toContainText('Aditya Pratama');
  });

  test('jumps to the last page through its page number', async ({ page }) => {
    await page.goto(HISTORY_URL);

    await page.getByRole('button', { name: '4', exact: true }).click();

    await expect(page.getByText(/Menampilkan 31–38 dari 38 siswa/u)).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(8);
  });

  test('resets to the first page when search narrows the roster', async ({ page }) => {
    await page.goto(HISTORY_URL);

    await page.getByRole('button', { name: 'Go to next page' }).click();
    await expect(page.getByText(/Menampilkan 11–20 dari 38 siswa/u)).toBeVisible();

    await page.getByPlaceholder('Cari nama siswa...').fill('Aditya');

    await expect(page.getByText(/Menampilkan 1–1 dari 1 siswa/u)).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(1);
  });
});
