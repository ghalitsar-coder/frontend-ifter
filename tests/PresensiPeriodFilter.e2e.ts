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

  test.beforeEach(async ({ context }) => {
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

    // The old raw date input must be gone, replaced by the four period controls.
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    await expect(page.locator('select')).toHaveCount(3);

    // The seeded roster renders far more than the three pupils of the base demo.
    const rows = page.locator('#presensi-roster tbody tr');
    await expect(rows.first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThan(5);
  });

  test('limits the month choices to the selected semester', async ({ page }) => {
    await page.goto(PRESENSI_URL);

    const monthSelect = page.locator('select').nth(1);

    // Ganjil covers July to December.
    await expect(monthSelect.locator('option')).toHaveCount(6);
    await expect(monthSelect.locator('option').first()).toHaveText('Juli');

    await page.getByRole('button', { name: 'Genap', exact: true }).click();

    // Genap covers January to June.
    await expect(monthSelect.locator('option')).toHaveCount(6);
    await expect(monthSelect.locator('option').first()).toHaveText('Januari');
  });

  test('keeps February inside its real length', async ({ page }) => {
    await page.goto(PRESENSI_URL);

    await page.getByRole('button', { name: 'Genap', exact: true }).click();
    const monthSelect = page.locator('select').nth(1);
    const daySelect = page.locator('select').nth(2);

    // February 2027 is not a leap year, so it ends on the 28th.
    await monthSelect.selectOption('2');
    await expect(daySelect.locator('option')).toHaveCount(28);

    // TA 2025/2026 genap is 2026, also not a leap year.
    await page.locator('select').first().selectOption('2025');
    await expect(daySelect.locator('option')).toHaveCount(28);
  });
});
