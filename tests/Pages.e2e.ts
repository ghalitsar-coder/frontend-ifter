import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';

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
      sub: '1',
    }),
  ).toString('base64url');
  return `${header}.${claims}.test-signature`;
}

/**
 * Attach the session cookie so the proxy treats the request as signed in.
 *
 * @param context - Browser context to seed.
 * @param roles - Roles to encode in the token.
 */
async function signIn(context: import('@playwright/test').BrowserContext, roles: string[]) {
  await context.clearCookies();
  await context.addCookies([
    {
      httpOnly: true,
      name: 'ifter_token',
      domain: 'localhost',
      path: '/',
      value: sessionToken(roles),
    },
  ]);
}

// Every page under src/app/[locale]/(auth), with the roles allowed to open it.
// Public pages carry null roles.
const PAGES: { path: string; roles: string[] | null; name: string }[] = [
  { name: 'root', path: '/', roles: null },
  { name: 'sign-in', path: '/sign-in', roles: null },
  { name: 'sign-up', path: '/sign-up', roles: null },
  { name: 'pendaftaran', path: '/pendaftaran', roles: null },
  { name: 'dashboard', path: '/dashboard', roles: ['guru'] },
  { name: 'dashboard-absen', path: '/dashboard/absen', roles: ['guru'] },
  { name: 'dashboard-presensi', path: '/dashboard/presensi', roles: ['guru'] },
  { name: 'dashboard-presensi-histori', path: '/dashboard/presensi/histori', roles: ['guru'] },
  { name: 'dashboard-rekap', path: '/dashboard/rekap', roles: ['tu'] },
  { name: 'dashboard-qr', path: '/dashboard/qr', roles: ['tu'] },
  { name: 'dashboard-scan-qr', path: '/dashboard/scan-qr', roles: ['tu'] },
  { name: 'dashboard-segera', path: '/dashboard/segera', roles: ['guru'] },
  { name: 'kedisiplinan', path: '/dashboard/kedisiplinan', roles: ['kesiswaan'] },
  {
    name: 'kedisiplinan-bimbingan',
    path: '/dashboard/kedisiplinan/bimbingan',
    roles: ['kesiswaan'],
  },
  { name: 'kedisiplinan-matriks', path: '/dashboard/kedisiplinan/matriks', roles: ['kesiswaan'] },
  {
    name: 'kedisiplinan-panggilan',
    path: '/dashboard/kedisiplinan/panggilan',
    roles: ['kesiswaan'],
  },
  { name: 'kedisiplinan-pedoman', path: '/dashboard/kedisiplinan/pedoman', roles: ['kesiswaan'] },
  {
    name: 'kedisiplinan-pemeriksaan',
    path: '/dashboard/kedisiplinan/pemeriksaan',
    roles: ['kesiswaan'],
  },
  { name: 'kedisiplinan-waspada', path: '/dashboard/kedisiplinan/waspada', roles: ['kesiswaan'] },
];

test.describe('Page availability', () => {
  test.describe.configure({ mode: 'serial', timeout: 120_000 });

  for (const page of PAGES) {
    test(`${page.name} renders without a server error`, async ({ browser }) => {
      const context = await browser.newContext();
      if (page.roles) {
        await signIn(context, page.roles);
      }
      const tab = await context.newPage();

      // Both a hard navigation and the DOM must be free of a crash page.
      const response = await tab.goto(page.path, {
        waitUntil: 'domcontentloaded',
        timeout: 60_000,
      });
      expect(response?.status(), `HTTP status for ${page.path}`).toBeLessThan(500);

      const body = await tab.locator('body').textContent();
      expect(body.length, `body should not be empty for ${page.path}`).toBeGreaterThan(0);
      expect(body).not.toContain('Application error');
      expect(body).not.toContain('Unhandled Runtime Error');

      await context.close();
    });
  }
});

test.describe('Access control', () => {
  test('redirects a signed-out visitor to sign-in', async ({ browser }) => {
    const context = await browser.newContext();
    const tab = await context.newPage();
    await tab.goto('/dashboard/presensi');
    await expect(tab).toHaveURL(/\/sign-in/);
    await context.close();
  });

  test('blocks a guru from the kesiswaan-only discipline page', async ({ browser }) => {
    const context = await browser.newContext();
    await signIn(context, ['guru']);
    const tab = await context.newPage();
    await tab.goto('/dashboard/kedisiplinan');
    await expect(tab).not.toHaveURL(/\/dashboard\/kedisiplinan$/);
    await context.close();
  });

  test('blocks a guru from the TU-only recap page', async ({ browser }) => {
    const context = await browser.newContext();
    await signIn(context, ['guru']);
    const tab = await context.newPage();
    await tab.goto('/dashboard/rekap');
    await expect(tab).not.toHaveURL(/\/dashboard\/rekap$/);
    await context.close();
  });
});
