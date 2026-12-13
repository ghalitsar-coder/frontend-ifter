import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

async function setSession(context: BrowserContext, baseURL: string | undefined, role: string) {
  const claims = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
      roles: [role],
      school_id: 5,
    }),
  ).toString('base64url');
  await context.addCookies([
    {
      httpOnly: true,
      name: 'ifter_token',
      url: baseURL ?? 'http://localhost:3008',
      value: `test.${claims}.test`,
    },
  ]);
}

async function downloadRecap(page: Page) {
  const ready = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Ekspor CSV' }).click();
  const download = await ready;
  const path = await download.path();
  return { filename: download.suggestedFilename(), text: await readFile(path, 'utf-8') };
}

test('downloads every filtered student row and disallows export after a failed reload', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession(context, baseURL, 'tu');
  let apiError = false;
  const rows = Array.from({ length: 13 }, (_, index) => ({
    id: index + 10,
    student_id: index + 50,
    student_name: index === 11 ? '=2+2' : `Siswa ${index + 1}`,
    class_id: index === 12 ? 8 : 7,
    class_name: index === 12 ? 'Kelas lain' : 'Kelas uji',
    total_hadir: 1,
    total_sakit: 0,
    total_izin: 0,
    total_alpa: 0,
    total_dijadwalkan: 1,
    total_belum_tercatat: 0,
    persentase_hadir: 100,
    source_revision: 'a'.repeat(64),
    status_kunci: 'draft',
  }));
  await page.route(/\/api\/backend\/v1\/recaps\/students\?/u, async (route) => {
    if (apiError) {
      await route.fulfill({ status: 503, json: { error: { code: 'internal_error' } } });
      return;
    }
    await route.fulfill({ json: { data: rows } });
  });
  await page.goto('/dashboard/rekap', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('row', { name: /Siswa 1\b/u })).toBeVisible();
  await page.getByPlaceholder('Cari nama siswa atau kelas').fill('Kelas uji');
  await expect(page.getByRole('row', { name: /[=]2\+2/u })).toHaveCount(0);

  const checkExport = async (label: string, extension: string, magic: string) => {
    const ready = page.waitForEvent('download');
    await page.getByRole('button', { name: label, exact: true }).click();
    const file = await ready;
    expect(file.suggestedFilename().endsWith(extension)).toBe(true);
    const content = await readFile(await file.path());
    expect(content.subarray(0, magic.length).toString()).toBe(magic);
  };
  await checkExport('Ekspor Excel (.xlsx)', '.xlsx', 'PK');
  await checkExport('Ekspor PDF', '.pdf', '%PDF-');
  const students = await downloadRecap(page);
  expect(students.filename).toMatch(/^rekap-students-\d{4}-\d{2}\.csv$/u);
  expect(students.text.split('\r\n')).toHaveLength(13);
  expect(students.text).toContain("'=2+2,Kelas uji");
  expect(students.text).not.toContain('Kelas lain');

  await page.getByRole('tab', { name: 'Per kelas' }).click();
  await expect(page.getByRole('row', { name: /Kelas uji/u })).toBeVisible();
  const classes = await downloadRecap(page);
  expect(classes.filename).toMatch(/^rekap-classes-/u);
  expect(classes.text).toContain('Kelas uji,12,12,12');

  apiError = true;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByText(/Gagal memuat data rekap/u)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ekspor CSV' })).toBeDisabled();
  await expect(page.getByRole('row', { name: /Siswa 1\b/u })).toHaveCount(0);
});

test('downloads staff reports and gives teachers their scoped student history export', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession(context, baseURL, 'tu');
  await page.route(/\/api\/backend\/v1\/recaps\/students\?/u, async (route) => {
    await route.fulfill({
      json: {
        data: [
          {
            id: 21,
            class_id: 7,
            class_name: 'Kelas guru',
            student_id: 5,
            student_name: 'Siswa guru',
            total_hadir: 1,
            total_sakit: 0,
            total_izin: 0,
            total_alpa: 0,
            total_dijadwalkan: 1,
            total_belum_tercatat: 0,
            persentase_hadir: 100,
            source_revision: 'a'.repeat(64),
            status_kunci: 'draft',
          },
        ],
      },
    });
  });
  await page.route(/\/api\/backend\/v1\/recaps\/staff\?/u, async (route) => {
    await route.fulfill({
      json: {
        data: [
          {
            id: 16,
            staff_id: 7,
            nama_pegawai: 'Pegawai uji',
            nip: '0082',
            total_hari_kerja: 3,
            total_hadir: 1,
            total_terlambat: 1,
            total_izin: 0,
            total_sakit: 0,
            total_alpa: 0,
            total_belum_tercatat: 1,
            persentase_hadir: 66.67,
            status_kunci: 'draft',
            source_revision: 'b'.repeat(64),
          },
        ],
      },
    });
  });
  await page.goto('/dashboard/rekap', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('row', { name: /Siswa guru/u })).toBeVisible();
  await page.getByRole('tab', { name: 'Pegawai' }).click();
  await expect(page.getByRole('row', { name: /Pegawai uji/u })).toBeVisible();
  const staff = await downloadRecap(page);
  expect(staff.filename).toMatch(/^rekap-staff-/u);
  expect(staff.text).toContain('Pegawai uji,0082,3,1,1,0,0,0,1,66.67%');

  await setSession(context, baseURL, 'guru');
  await page.goto('/dashboard/presensi/histori', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Riwayat & rekap kelas' })).toBeVisible();
  const teacher = await downloadRecap(page);
  expect(teacher.filename).toMatch(/^riwayat-presensi-/u);
  expect(teacher.text).toContain('Siswa guru,Kelas guru');
  expect(teacher.text).not.toContain('Pegawai uji');
});

test('retains failed password input and uses the saved account version after reload', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession(context, baseURL, 'admin');
  const teacher = {
    id: 18,
    username: 'guru-uji',
    nama: 'Guru Uji',
    roles: ['guru'],
    is_active: true,
    auth_version: 4,
  };
  const admin = {
    ...teacher,
    id: 19,
    username: 'admin-uji',
    nama: 'Admin Uji',
    roles: ['admin'],
  };
  const submissions: unknown[] = [];
  await page.route('**/api/backend/v1/master-data', async (route) => {
    await route.fulfill({
      json: {
        data: {
          school: { id: 5, nama: 'Sekolah Uji', jenjang: 'SD' },
          academic_years: [],
          classes: [],
          students: [],
          staff: [teacher, admin],
          subjects: [],
          assignments: [],
          holidays: [],
        },
      },
    });
  });
  await page.route('**/api/backend/v1/master-data/staff/18/password-reset', async (route) => {
    submissions.push(route.request().postDataJSON());
    if (submissions.length === 1) {
      await route.fulfill({ status: 503, json: { error: { code: 'internal_error' } } });
      return;
    }
    teacher.auth_version += 1;
    await route.fulfill({ json: { data: { ...teacher } } });
  });

  await page.goto('/dashboard/master-data', { waitUntil: 'domcontentloaded' });
  const open = page.getByRole('button', { name: 'Atur ulang kata sandi Guru Uji' });
  const dialog = page.getByRole('dialog');
  const password = dialog.getByLabel('Kata sandi baru (min. 12 karakter)');
  const confirmation = dialog.getByLabel('Ulangi kata sandi baru');
  const submit = dialog.getByRole('button', { name: 'Simpan kata sandi baru' });
  await open.click();
  await expect(page.getByRole('button', { name: 'Atur ulang kata sandi Admin Uji' })).toHaveCount(
    0,
  );
  await expect(dialog.getByText(/guru-uji/u)).toBeVisible();
  await password.fill('recovery-fixture-1');
  await confirmation.fill('recovery-fixture-other');
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('harus sama');
  expect(submissions).toHaveLength(0);
  await confirmation.fill('recovery-fixture-1');
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('gagal disimpan');
  await expect(password).toHaveValue('recovery-fixture-1');
  await submit.click();
  await expect(page.getByText(/Kata sandi Guru Uji berhasil diperbarui/u)).toBeVisible();
  expect(submissions).toHaveLength(2);
  expect(submissions[1]).toStrictEqual({
    password: 'recovery-fixture-1',
    expected_auth_version: 4,
  });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await open.click();
  await expect(password).toHaveValue('');
  await password.fill('recovery-fixture-2');
  await confirmation.fill('recovery-fixture-2');
  await submit.click();
  await expect(page.getByText(/Kata sandi Guru Uji berhasil diperbarui/u)).toBeVisible();
  expect(submissions[2]).toStrictEqual({
    password: 'recovery-fixture-2',
    expected_auth_version: 5,
  });
});
