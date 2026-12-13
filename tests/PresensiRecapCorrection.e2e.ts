import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const HISTORY_URL = '/dashboard/presensi/histori';
const CLASS_ID = 8;
const STUDENT_ID = 1001;
const CORRECTION_NOTE = 'Klarifikasi Wali Murid / Surat Susulan';

/**
 * Build the single recap row the page renders.
 *
 * @returns One recap payload shaped like the backend response.
 */
function recapRow() {
  return {
    bulan: 10,
    class_id: CLASS_ID,
    class_name: 'VIII A',
    created_at: '2026-10-31T00:00:00Z',
    id: 1,
    persentase_hadir: 90,
    status_kunci: 'draft',
    student_id: STUDENT_ID,
    student_name: 'Aisyah Pratama',
    tahun: 2026,
    total_alpa: 0,
    total_belum_tercatat: 1,
    total_dijadwalkan: 20,
    total_hadir: 18,
    total_izin: 1,
    total_sakit: 0,
    source_revision: 'a'.repeat(64),
    verified_by: null,
  };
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

/**
 * Serve the recap list, daily rows, and the revision-checked correction from fixtures.
 *
 * The daily fixture flips only after the attendance write lands, so reopening the modal proves
 * the screen re-reads the backend rather than trusting local state.
 *
 * @param page - Playwright page whose backend calls are intercepted.
 * @returns Collected write calls, inspected by the assertions.
 */
async function stubCorrectionApi(page: Page) {
  let corrected = false;
  const writes: string[] = [];

  await page.route('**/api/backend/v1/recaps/students**', async (route) => {
    await route.fulfill({
      body: JSON.stringify({ data: [recapRow()] }),
      contentType: 'application/json',
      status: 200,
    });
  });

  await page.route(`**/api/backend/v1/recaps/students/${STUDENT_ID}/daily**`, async (route) => {
    const data = [
      {
        keterangan: corrected ? CORRECTION_NOTE : null,
        status: corrected ? 'hadir' : 'izin',
        tanggal: '2026-10-05',
        class_id: CLASS_ID,
        class_subject_id: null,
        session_id: 555,
        is_locked: false,
        period_locked: false,
        revision: corrected ? 4 : 3,
      },
      {
        keterangan: null,
        status: 'izin',
        tanggal: '2026-10-12',
        class_id: CLASS_ID,
        class_subject_id: null,
        session_id: 556,
        is_locked: true,
        period_locked: false,
        revision: 1,
      },
    ];

    await route.fulfill({
      body: JSON.stringify({ data }),
      contentType: 'application/json',
      status: 200,
    });
  });

  await page.route('**/api/backend/v1/attendance-sessions', async (route) => {
    writes.push(`session:${route.request().postData() ?? ''}`);
    await route.fulfill({
      body: JSON.stringify({
        data: {
          class_id: CLASS_ID,
          class_subject_id: null,
          created_at: '2026-10-05T00:00:00Z',
          id: 555,
          is_locked: false,
          recorded_by: 1,
          tanggal: '2026-10-05',
        },
      }),
      contentType: 'application/json',
      status: 200,
    });
  });

  await page.route('**/api/backend/v1/attendance-sessions/555/attendances', async (route) => {
    writes.push(`attendance:${route.request().postData() ?? ''}`);
    corrected = true;
    await route.fulfill({
      body: JSON.stringify({ data: {} }),
      contentType: 'application/json',
      status: 200,
    });
  });

  return writes;
}

test.describe('Presensi recap calendar correction', () => {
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

  test('persists the correction through the backend instead of local state', async ({ page }) => {
    await page.route('**/api/auth/session', async (route) => {
      await route.fulfill({ json: { authenticated: true } });
    });
    await page.clock.setFixedTime(new Date('2026-10-20T08:00:00+07:00'));
    const writes = await stubCorrectionApi(page);
    await page.goto(HISTORY_URL);

    await page.locator('button', { hasText: 'Kalender & Koreksi' }).first().click();
    await expect(page.locator('h2', { hasText: 'Aisyah Pratama' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tanggal 6, Tidak ada sesi' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Tanggal 12, Izin' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Verifikasi & Kunci Rekap' })).toHaveCount(0);

    // Pick day 5 and switch it to hadir, then save the correction.
    await page.getByRole('button', { name: /^Tanggal 5,/u }).click();
    await page.locator('button', { hasText: /^Hadir$/u }).click();
    await page.getByRole('button', { name: 'Simpan Koreksi' }).click();

    await expect(page.getByText('Koreksi presensi berhasil disimpan.')).toBeVisible();

    expect(writes).toHaveLength(1);
    expect(writes[0]).toContain(`"student_id":${STUDENT_ID}`);
    expect(writes[0]).toContain('"status":"hadir"');
    expect(writes[0]).toContain('"revision":3');

    // Reopen the same student: the value must come back from the backend, not from memory.
    await page.locator('button', { hasText: 'Tutup' }).click();
    await page.locator('button', { hasText: 'Kalender & Koreksi' }).first().click();
    await expect(page.locator('h2', { hasText: 'Aisyah Pratama' })).toBeVisible();
    // Day 5 must now read hadir, which only the backend fixture can have produced.
    await expect(page.getByRole('button', { name: /^Tanggal 5, Hadir/u })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Tanggal 12, Izin/u })).toBeVisible();
  });
});
