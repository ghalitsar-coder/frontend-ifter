import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';
import type { BrowserContext } from '@playwright/test';

async function setSession(options: { context: BrowserContext; url: string; role: string }) {
  const claims = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
      roles: [options.role],
      school_id: 5,
    }),
  ).toString('base64url');
  await options.context.addCookies([
    { name: 'ifter_token', value: `test.${claims}.test`, url: options.url, httpOnly: true },
  ]);
}

test('retries an academic year without losing input and reflects the saved active year', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'admin' });
  const formData = {
    nama: '2026/2027',
    semester: 'ganjil',
    tgl_mulai: '2026-07-01',
    tgl_selesai: '2026-12-31',
  };
  const term = { ...formData, id: 8, is_active: false };
  let created = false;
  let attempts = 0;

  await page.route('**/api/backend/v1/master-data', async (route) => {
    await route.fulfill({
      json: {
        data: {
          school: { id: 5, nama: 'Sekolah Uji', jenjang: 'SD' },
          academic_years: created ? [term] : [],
          classes: [],
          students: [],
          staff: [],
          subjects: [],
          assignments: [],
          holidays: [],
        },
      },
    });
  });
  await page.route('**/api/backend/v1/master-data/academic-years', async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await route.fulfill({
        status: 409,
        json: { error: { code: 'conflict', message: 'duplicate' } },
      });
      return;
    }
    created = true;
    await route.fulfill({ status: 201, json: { data: term } });
  });
  await page.route('**/api/backend/v1/master-data/academic-years/8/active', async (route) => {
    term.is_active = true;
    await route.fulfill({ json: { data: term } });
  });

  await page.goto('/dashboard/master-data');
  await expect(page.getByRole('heading', { name: 'Master data sekolah' })).toBeVisible();
  await expect(page.getByText('Sekolah Uji', { exact: true })).toBeVisible();
  const section = page.getByRole('region', { name: 'Tahun ajaran' });
  const name = section.getByLabel('Nama tahun ajaran');
  await name.fill(formData.nama);
  await section.getByLabel('Semester').selectOption(formData.semester);
  await section.getByLabel('Tanggal mulai').fill(formData.tgl_mulai);
  await section.getByLabel('Tanggal selesai').fill(formData.tgl_selesai);
  const save = section.getByRole('button', { name: 'Tambah tahun ajaran' });
  await save.click();
  await expect(section.getByRole('alert')).toContainText('Konflik data');
  await expect(name).toHaveValue(formData.nama);
  await expect(section.getByText(formData.nama, { exact: true })).toHaveCount(0);

  const request = page.waitForRequest('**/api/backend/v1/master-data/academic-years');
  await save.click();
  const submitted = await request;
  expect(submitted.postDataJSON()).toEqual(formData);
  await expect(section.getByText(formData.nama, { exact: true })).toBeVisible();
  await section.getByRole('button', { name: 'Aktifkan' }).click();
  await expect(section.getByText('Aktif', { exact: true })).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(section.getByText('Aktif', { exact: true })).toBeVisible();
  expect(attempts).toBe(2);
});

test('offers a homeroom teacher only for their own class or another semester', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'admin' });
  await page.route('**/api/backend/v1/master-data', async (route) => {
    await route.fulfill({
      json: {
        data: {
          school: { id: 5, nama: 'Sekolah Uji', jenjang: 'SD' },
          academic_years: [8, 9].map((id) => ({
            id,
            nama: '2026/2027',
            semester: id === 8 ? 'ganjil' : 'genap',
            tgl_mulai: '2026-07-01',
            tgl_selesai: '2026-12-31',
            is_active: id === 8,
          })),
          classes: [1, 2, 3].map((id) => ({
            id,
            nama_kelas: String(id),
            tingkat: 1,
            academic_year_id: id === 3 ? 9 : 8,
            wali_kelas_id: id === 1 ? 20 : null,
          })),
          staff: [
            {
              id: 20,
              username: 'guru20',
              nama: 'Guru Uji',
              roles: ['guru'],
              is_active: true,
              auth_version: 1,
              nip: null,
              jabatan: null,
              no_hp: null,
            },
          ],
          students: [],
          assignments: [],
          subjects: [],
          holidays: [],
        },
      },
    });
  });
  await page.goto('/dashboard/master-data');
  const panel = page.locator('#classes');
  const room = panel.locator('select[name="class_id"]');
  const teacher = panel.locator('select[name="staff_id"] option[value="20"]');
  await room.selectOption('1');
  await expect(teacher).toHaveCount(1);
  await room.selectOption('2');
  await expect(teacher).toHaveCount(0);
  await room.selectOption('3');
  await expect(teacher).toHaveCount(1);
});

test('keeps the master data route out of the teacher workspace', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'guru' });
  await page.route('**/api/auth/session', async (route) => {
    await route.fulfill({ json: { authenticated: true } });
  });
  await page.route('**/api/backend/v1/classes{,?scope=assigned}', async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
  await page.goto('/dashboard/master-data');
  await expect(page).toHaveURL(/\/dashboard\/presensi\?role=guru$/u);
  await expect(page.getByRole('heading', { name: 'Master data sekolah' })).toHaveCount(0);
});

test('keeps the selected enrollment precondition when the inventory refreshes', async ({
  baseURL,
  context,
  page,
}) => {
  await setSession({ context, url: baseURL ?? 'http://localhost:3008', role: 'admin' });
  const year = {
    id: 8,
    nama: '2026/2027',
    semester: 'ganjil',
    tgl_mulai: '2026-07-01',
    tgl_selesai: '2026-12-31',
    is_active: true,
  };
  const student = {
    id: 30,
    nis: '6823',
    nisn: null,
    nama: 'Siswa Uji',
    jenis_kelamin: 'L',
    no_hp_ortu: null,
    class_id: 1,
    tgl_masuk: '2026-07-01',
    is_active: true,
  };
  let denyInventory = false;
  await page.route('**/api/backend/v1/master-data', async (route) => {
    if (denyInventory) {
      await route.fulfill({ status: 403, json: { error: { code: 'forbidden' } } });
      return;
    }
    await route.fulfill({
      json: {
        data: {
          school: { id: 5, nama: 'Sekolah Uji', jenjang: 'SD' },
          academic_years: [year],
          classes: ['1A', '1B', '1C'].map((nama_kelas, index) => ({
            id: index + 1,
            academic_year_id: year.id,
            nama_kelas,
            tingkat: 1,
            wali_kelas_id: null,
          })),
          students: [student],
          staff: [],
          subjects: [],
          assignments: [],
          holidays: [],
        },
      },
    });
  });
  await page.route('**/api/backend/v1/master-data/students/30/enrollment', async (route) => {
    denyInventory = true;
    await route.fulfill({ status: 409, json: { error: { code: 'master_conflict' } } });
  });

  await page.goto('/dashboard/master-data');
  const section = page.getByRole('region', { name: 'Siswa dan pendaftaran kelas' });
  const enrollment = section.locator('form').filter({
    has: page.getByRole('button', { name: 'Simpan pendaftaran kelas' }),
  });
  const studentSelect = enrollment.locator('select[name="student_id"]');
  await studentSelect.selectOption('30');
  await enrollment.locator('select[name="class_id"]').selectOption('3');
  await enrollment.locator('input[type="date"]').fill('2026-08-10');

  student.class_id = 2;
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await expect(studentSelect.locator('option:checked')).toContainText('1B');

  const request = page.waitForRequest('**/api/backend/v1/master-data/students/30/enrollment');
  await enrollment.getByRole('button', { name: 'Simpan pendaftaran kelas' }).click();
  const submitted = await request;
  expect(submitted.postDataJSON()).toEqual({
    class_id: 3,
    expected_class_id: 1,
    tgl_masuk: '2026-08-10',
  });
  await expect(page.getByRole('link', { name: 'Masuk kembali' })).toBeVisible();
  await expect(page.getByText('Sekolah Uji', { exact: true })).toHaveCount(0);
  await expect(section).toHaveCount(0);
});
