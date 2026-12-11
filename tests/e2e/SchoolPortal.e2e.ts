import { expect, test } from '@playwright/test';

test('returns 404 for the former registration pages and endpoint', async ({ request }) => {
  await Promise.all(
    ['/pendaftaran', '/sign-up', '/fr/pendaftaran', '/fr/sign-up'].map(async (path) => {
      const page = await request.get(path, { maxRedirects: 0 });
      expect(page.status(), path).toBe(404);
    }),
  );

  const legacyEndpoint = await request.post('/api/auth/register', { data: {} });
  expect(legacyEndpoint.status()).toBe(404);
});

test('offers sign-in for the school in desktop and mobile navigation', async ({ page }) => {
  const retiredLinks = page.locator('a[href$="/pendaftaran"], a[href$="/sign-up"]');
  await page.goto('/');
  await expect(page.getByText('SD Islam Bakti Asih', { exact: true }).first()).toBeVisible();
  await expect(retiredLinks).toHaveCount(0);
  await page.getByRole('link', { name: 'Masuk ke portal sekolah' }).first().click();
  await expect(page).toHaveURL(/\/sign-in$/u);
  await expect(retiredLinks).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Buka menu navigasi' }).click();
  await expect(page.getByRole('navigation').getByRole('link', { name: /masuk/iu })).toBeVisible();
  await expect(retiredLinks).toHaveCount(0);
});
