import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Real E2E against the seeded local backend (`docs/FE-E2E-SEED-HANDOFF.md`).
 *
 * Unlike the other suites in this folder, nothing here is mocked: the browser talks to the
 * Go API on :8080 through the Next proxy and the seeded Postgres behind it. Requires
 * `make dev` + `db/seed/master-students.sql` to be applied; accounts use password `guru123`.
 */
const PASSWORD = 'guru123';

async function signIn(page: Page, username: string) {
  await page.goto('/sign-in');
  await page.getByRole('tab', { name: /guru|Guru/u }).click();
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('form button[type="submit"]').click();
}

test.describe('Seeded backend', () => {
  test.describe.configure({ timeout: 90_000 });

  test('guru3a signs in and sees the seeded 3A homeroom roster', async ({ page }) => {
    await signIn(page, 'guru3a');

    await expect(page).toHaveURL(/\/dashboard\/presensi/u);
    await expect(
      page.getByRole('heading', { name: 'Kelas 3A — Wali Kelas: Ibu Dewi Anggraini' }),
    ).toBeVisible();

    // 24 students seeded into 3A, served by GET /v1/homeroom/students.
    await expect(page.getByText('Aisyah Lestari')).toBeVisible();
    await expect(page.getByText('3A01', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Semua (24)' })).toBeVisible();
  });

  test('admin1 signs in and lands on master data', async ({ page }) => {
    await signIn(page, 'admin1');

    await expect(page).toHaveURL(/\/dashboard\/master-data/u);
  });

  test('wrong password stays on the sign-in screen', async ({ page }) => {
    await page.goto('/sign-in');
    await page.locator('input[name="username"]').fill('guru3a');
    await page.locator('input[name="password"]').fill('not-the-password');
    await page.locator('form button[type="submit"]').click();

    await expect(page).toHaveURL(/\/sign-in/u);
  });
});
