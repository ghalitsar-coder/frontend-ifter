import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';
import type { CreateSessionInput, Session } from '@/services/presensiApi';

test('preserves a class and date draft and saves only the changed revision', async ({
  context,
  page,
}) => {
  const claims = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
      roles: ['guru'],
      school_id: 1,
    }),
  ).toString('base64url');
  await context.addCookies([
    {
      domain: 'localhost',
      httpOnly: true,
      name: 'ifter_token',
      path: '/',
      value: `fixture.${claims}.signature`,
    },
  ]);
  await page.clock.setFixedTime(new Date('2026-10-05T09:00:00+07:00'));

  const sessions = new Map<number, Session>();
  const aisyah = {
    keterangan: null,
    nama: 'Aisyah Uji',
    approved_letter: 'sakit',
    nis: '100',
    revision: 4,
    status: 'hadir',
    student_id: 17,
  };
  const attendances = [
    aisyah,
    { keterangan: null, nama: 'Budi Uji', nis: '101', revision: 6, status: 'izin', student_id: 18 },
  ];
  await page.route('**/api/auth/session', async (route) => {
    await route.fulfill({ json: { authenticated: true } });
  });
  await page.route('**/api/backend/v1/classes{,?scope=assigned}', async (route) => {
    await route.fulfill({
      json: {
        data: [
          { id: 1, nama_kelas: '1A', tingkat: 1, wali_kelas: null },
          { id: 2, nama_kelas: '1B', tingkat: 1, wali_kelas: null },
        ],
      },
    });
  });
  await page.route('**/api/backend/v1/attendance-sessions', async (route) => {
    const request: CreateSessionInput = route.request().postDataJSON();
    const id = request.class_id * 100 + Number(request.tanggal.slice(-2));
    const session: Session = {
      class_id: request.class_id,
      class_subject_id: null,
      created_at: '2026-10-05T02:00:00Z',
      id,
      is_locked: false,
      recorded_by: 1,
      tanggal: request.tanggal,
    };
    sessions.set(id, session);
    await route.fulfill({ json: { data: session } });
  });
  await page.route('**/api/backend/v1/attendance-sessions/**', async (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/')[5]);
    const session = sessions.get(id);
    if (route.request().method() === 'PUT') {
      attendances[0] = { ...aisyah, revision: 5, status: 'sakit' };
    }
    await route.fulfill({ json: { data: { attendances, session } } });
  });

  await page.goto('/dashboard/presensi?role=guru');
  const roster = page.locator('#presensi-roster');
  await expect(roster.getByText('Aisyah Uji')).toBeVisible();
  await expect(roster.getByText('Surat sakit disetujui')).toHaveCount(1);
  await expect(page.getByText('1 perubahan belum disimpan untuk sesi ini.')).toHaveCount(0);
  await roster.getByRole('button', { name: /Sakit/u }).first().click();
  const draftNotice = page.getByText('1 perubahan belum disimpan untuk sesi ini.');
  await expect(draftNotice).toBeVisible();

  const classPicker = page.getByRole('combobox', { name: 'Pilih kelas' });
  await classPicker.selectOption('2');
  await expect(page.getByRole('heading', { name: /1B/u })).toBeVisible();
  await expect(draftNotice).toHaveCount(0);
  await classPicker.selectOption('1');
  await expect(draftNotice).toBeVisible();

  const datePicker = page.getByRole('button', { name: 'Pilih tanggal presensi' });
  await datePicker.click();
  await page.locator('td[data-day="2026-10-06"] button').click();
  await expect(roster.getByText('Aisyah Uji')).toBeVisible();
  await expect(draftNotice).toHaveCount(0);
  await datePicker.click();
  await page.locator('td[data-day="2026-10-05"] button').click();
  await expect(draftNotice).toBeVisible();

  const saved = page.waitForRequest(
    (request) => request.method() === 'PUT' && request.url().endsWith('/105/attendances'),
  );
  await page.getByRole('button', { name: /Simpan Sementara/u }).click();
  const request = await saved;
  expect(request.postDataJSON()).toStrictEqual({
    attendances: [{ keterangan: null, revision: 4, status: 'sakit', student_id: 17 }],
  });
  await expect(draftNotice).toHaveCount(0);
});
