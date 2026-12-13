import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';

const PRESENSI_URL = '/dashboard/presensi?role=guru';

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

test.describe('Presensi period filter', () => {
  test.describe.configure({ timeout: 90_000 });

  test.beforeEach(async ({ context, page }) => {
    await page.clock.setFixedTime(new Date('2026-07-01T09:00:00+07:00'));
    await page.route('**/api/auth/session', async (route) => {
      await route.fulfill({ json: { authenticated: true } });
    });
    await page.route('**/api/backend/v1/classes{,?scope=assigned}', async (route) => {
      await route.fulfill({
        json: { data: [{ id: 1, nama_kelas: '1A', tingkat: 1, wali_kelas: null }] },
      });
    });
    await page.route('**/api/backend/v1/attendance-sessions', async (route) => {
      const { tanggal } = route.request().postDataJSON();
      await route.fulfill({ json: { data: { id: 1, class_id: 1, tanggal, is_locked: false } } });
    });
    await page.route('**/api/backend/v1/attendance-sessions/1', async (route) => {
      await route.fulfill({
        json: {
          data: {
            session: { id: 1, class_id: 1, is_locked: false },
            attendances: [
              {
                student_id: 17,
                nama: 'Siswa Kalender',
                nis: '17',
                revision: 1,
                status: 'hadir',
                keterangan: null,
              },
            ],
          },
        },
      });
    });
    await context.addCookies([
      {
        httpOnly: true,
        name: 'ifter_token',
        domain: 'localhost',
        path: '/',
        value: sessionToken(['guru']),
      },
    ]);
  });

  test('picks the session through year, semester, month, and day', async ({ page }) => {
    await page.goto(PRESENSI_URL);

    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pilih tanggal presensi' })).toBeVisible();

    await expect(page.locator('#presensi-roster').getByText('Siswa Kalender')).toBeVisible();
  });

  test('limits the month choices to the selected semester', async ({ page }) => {
    await page.goto(PRESENSI_URL);

    await page.getByRole('button', { name: 'Ganjil', exact: true }).click();
    const datePicker = page.getByRole('button', { name: 'Pilih tanggal presensi' });
    await datePicker.click();
    await expect(page.getByRole('grid')).toHaveAccessibleName(/Juli/iu);
    await expect(page.locator('button.rdp-button_previous')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Genap', exact: true }).click();
    await datePicker.click();
    await expect(page.getByRole('grid')).toHaveAccessibleName(/Januari/iu);
    await expect(page.locator('button.rdp-button_previous')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('keeps February inside its real length', async ({ page }) => {
    await page.goto(PRESENSI_URL);
    await page.getByRole('button', { name: 'Genap', exact: true }).click();
    await page.getByRole('button', { name: 'Pilih tanggal presensi' }).click();
    await page.locator('button.rdp-button_next').click();
    const grid = page.getByRole('grid');
    await expect(grid).toHaveAccessibleName(/Februari/iu);
    const gridLabel = await grid.getAttribute('aria-label');
    const calendarYear = Number(gridLabel?.match(/\d{4}/u)?.[0]);
    const lastDay = new Date(calendarYear, 2, 0).getDate();
    await expect(grid.locator('td[data-day]:not([data-outside])')).toHaveCount(lastDay);
  });
});
