// One-off screenshot script for the staging frontend. Not a test suite.
// Usage: node scripts/screenshot.mjs [baseUrl]
//
// The dashboard is role-gated: /dashboard/presensi only opens for guru, /dashboard/kedisiplinan
// only for kesiswaan, /dashboard/qr only for tu. A session is opened per role and reused.
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const OUT = 'screenshots';
const PASSWORD = process.env.SEED_PASS ?? 'guru123';

// localePrefix is 'as-needed', so the default locale needs no prefix.
const PUBLIC = ['/', '/sign-in', '/sign-up', '/pendaftaran'];

// Each role gets its own browser context so the ifter_token cookies do not collide.
const ROLES = {
  guru: ['/dashboard', '/dashboard/presensi', '/dashboard/presensi/histori', '/dashboard/absen'],
  kesiswaan: [
    '/dashboard/kedisiplinan',
    '/dashboard/kedisiplinan/bimbingan',
    '/dashboard/kedisiplinan/matriks',
    '/dashboard/kedisiplinan/panggilan',
    '/dashboard/kedisiplinan/pedoman',
    '/dashboard/kedisiplinan/pemeriksaan',
    '/dashboard/kedisiplinan/waspada',
  ],
  tu: ['/dashboard/qr', '/dashboard/scan-qr', '/dashboard/rekap', '/dashboard/segera'],
};

const ACCOUNTS = { guru: 'guru1', kesiswaan: 'kesiswaan1', tu: 'tu1' };

const slug = (role, path) =>
  `${role}-${path.replace(/^\//, '').replaceAll('/', '-') || 'home'}`;

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const failures = [];

async function shoot(page, role, path) {
  try {
    const res = await page.goto(`${BASE}${path}`, {
      waitUntil: 'networkidle',
      timeout: 45000,
    });
    await page.waitForTimeout(1500);

    // A role gate that bounces the request shows up as a different pathname.
    const landed = new URL(page.url()).pathname;
    if (landed !== path) {
      failures.push(`${role} ${path} -> redirected to ${landed}`);
    }

    await page.screenshot({ path: `${OUT}/${slug(role, path)}.png`, fullPage: true });
    console.log(`${res?.status() ?? 0}  ${role.padEnd(10)} ${path}`);
  } catch (err) {
    console.log(`ERR ${role} ${path}: ${err.message.split('\n')[0]}`);
    failures.push(`${role} ${path} -> ${err.message.split('\n')[0]}`);
  }
}

async function login(page, username) {
  await page.goto(`${BASE}/sign-in`, { waitUntil: 'networkidle', timeout: 45000 });
  await page.fill('#username', username);
  await page.fill('#password', PASSWORD);
  await Promise.all([
    page.waitForURL(/\/dashboard/, { timeout: 30000 }),
    page.click('button[type="submit"]'),
  ]);
}

// Public pages need no session.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  for (const path of PUBLIC) await shoot(page, 'public', path);
  await context.close();
}

// One context per role, because the session cookie is role-specific.
for (const [role, paths] of Object.entries(ROLES)) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  try {
    await login(page, ACCOUNTS[role]);
    console.log(`\n-- signed in as ${ACCOUNTS[role]} (${role}) --`);
    for (const path of paths) await shoot(page, role, path);
  } catch (err) {
    console.log(`!! login ${role} failed: ${err.message.split('\n')[0]}`);
    failures.push(`login ${role} -> ${err.message.split('\n')[0]}`);
  }
  await context.close();
}

await browser.close();

console.log('\n=== summary ===');
console.log(`captured: ${(await import('node:fs')).readdirSync(OUT).length} files`);
if (failures.length === 0) {
  console.log('no redirects, no errors');
} else {
  for (const f of failures) console.log(`FAIL ${f}`);
  process.exitCode = 1;
}
