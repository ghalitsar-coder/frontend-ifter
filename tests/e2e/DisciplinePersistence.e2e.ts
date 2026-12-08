import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const dashboard = '/dashboard/kedisiplinan';
const day = new Date().toISOString().slice(0, 10);
const student = { id: 8, class_id: 2, nama: 'Siswa Uji', nama_kelas: 'II A', nis: '1408' };
const type = {
  id: 5,
  kode: 'ATR-01',
  nama: 'Dasi',
  kategori: 'atribut',
  poin_default: 20,
  is_active: true,
};
const violation = {
  id: 36,
  student_id: student.id,
  student_name: student.nama,
  nama_kelas: student.nama_kelas,
  nis: student.nis,
  violation_type_id: type.id,
  violation_code: type.kode,
  violation_name: type.nama,
  violation_category: type.kategori,
  tanggal: day,
  created_at: `${day}T09:00:00Z`,
  poin: 7,
  keterangan: 'Catatan asli',
  tindak_lanjut: 'Pembinaan asli',
};

async function stubRoster(page: Page) {
  await page.route('**/api/backend/v1/classes', (route) =>
    route.fulfill({ json: { data: [{ id: student.class_id, nama_kelas: student.nama_kelas }] } }),
  );
  await page.route('**/api/backend/v1/discipline/students**', (route) =>
    route.fulfill({ json: { data: [student] } }),
  );
  await page.route('**/api/backend/v1/discipline/types**', (route) =>
    route.fulfill({ json: { data: [type] } }),
  );
  await page.route('**/api/backend/v1/discipline/watchlist**', (route) =>
    route.fulfill({ json: { data: [] } }),
  );
}

test.beforeEach(async ({ baseURL, context }) => {
  const payload = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
      roles: ['kesiswaan'],
      school_id: 1,
    }),
  ).toString('base64url');
  await context.addCookies([{ name: 'ifter_token', value: `test.${payload}.test`, url: baseURL! }]);
});

test('keeps the incident after the server rejects deletion', async ({ page }) => {
  await stubRoster(page);
  await page.route('**/api/backend/v1/discipline/records', (route) =>
    route.fulfill({ json: { data: [violation] } }),
  );
  await page.route(`**/api/backend/v1/discipline/records/${violation.id}`, (route) =>
    route.fulfill({
      status: 503,
      json: { error: { code: 'unreachable', message: 'Server sibuk' } },
    }),
  );
  await page.goto(dashboard);
  const row = page.getByRole('row', { name: /Siswa Uji/u });
  await row.getByRole('button', { name: 'Hapus Catatan Pelanggaran' }).click();
  await expect(page.getByText('Server sibuk')).toBeVisible();
  await expect(row).toBeVisible();
});

test('retains historical inspection points and students when editing the checklist', async ({
  page,
}) => {
  await stubRoster(page);
  const transferred = { ...violation, id: 37, student_id: 15, student_name: 'Siswa Pindah' };
  const inspection = {
    id: 9,
    class_id: student.class_id,
    nama_kelas: student.nama_kelas,
    inspector_name: 'Petugas Uji',
    tanggal: day,
    jumlah_diperiksa: 2,
    violations: [{ ...violation, tindak_lanjut: null }, transferred],
  };
  await page.route('**/api/backend/v1/discipline/inspections', (route) =>
    route.fulfill({ json: { data: [inspection] } }),
  );
  await page.route(`**/api/backend/v1/discipline/classes/${student.class_id}/students`, (route) =>
    route.fulfill({ json: { data: [student] } }),
  );
  await page.route('**/api/backend/v1/discipline/inspections/9', (route) =>
    route.fulfill({ json: { data: { ...inspection, violations: [transferred] } } }),
  );
  await page.goto(`${dashboard}/pemeriksaan`);
  const row = page.getByRole('row', { name: /Siswa Uji/u });
  await expect(row.getByText('+7', { exact: true })).toBeVisible();
  await row.getByRole('checkbox').uncheck();
  const request = page.waitForRequest(
    (req) => req.method() === 'PUT' && req.url().endsWith('/inspections/9'),
  );
  await page.getByRole('button', { name: 'Simpan Perubahan', exact: true }).click();
  expect((await request).postDataJSON().violations).toEqual([
    { student_id: 15, violation_type_id: 5 },
  ]);
});

test('restores the checklist and reports a conflict when a saved follow-up prevents removal', async ({
  page,
}) => {
  await stubRoster(page);
  const inspection = {
    id: 9,
    class_id: student.class_id,
    nama_kelas: student.nama_kelas,
    inspector_name: 'Petugas Uji',
    tanggal: day,
    jumlah_diperiksa: 1,
    violations: [violation],
  };
  await page.route('**/api/backend/v1/discipline/inspections', (route) =>
    route.fulfill({ json: { data: [inspection] } }),
  );
  await page.route(`**/api/backend/v1/discipline/classes/${student.class_id}/students`, (route) =>
    route.fulfill({ json: { data: [student] } }),
  );
  await page.route('**/api/backend/v1/discipline/inspections/9', (route) =>
    route.fulfill({
      status: 409,
      json: {
        error: {
          code: 'inspection_followup_exists',
          message: 'inspection has violations with follow-up',
        },
      },
    }),
  );
  await page.goto(`${dashboard}/pemeriksaan`);
  const checkbox = page.getByRole('checkbox', { name: 'Siswa Uji - ATR-01' });
  await expect(checkbox).toBeChecked();
  await checkbox.uncheck();
  await page.getByRole('button', { name: 'Simpan Perubahan', exact: true }).click();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Catatan yang sudah ditindaklanjuti tidak dapat dihapus' }),
  ).toBeVisible();
  await expect(checkbox).toBeChecked();
});

test('opens a confirmed WhatsApp draft with minimal information and leaves the letter in draft', async ({
  page,
}) => {
  await stubRoster(page);
  const letter = {
    id: 42,
    student_id: student.id,
    student_name: student.nama,
    nama_kelas: student.nama_kelas,
    nis: student.nis,
    tanggal_surat: day,
    jadwal_pertemuan: `${day}T09:00:00+07:00`,
    nama_ortu: 'Wali Uji',
    no_hp_ortu: '081234567899',
    nomor_surat: '42/UJI',
    alasan: 'Rincian privat',
    ruangan: 'Ruang BK',
    total_points: 22,
    status: 'draft',
  };
  await page.route('**/api/backend/v1/discipline/summons', (route) =>
    route.fulfill({ json: { data: [letter] } }),
  );
  const statusWrites: string[] = [];
  await page.route('**/api/backend/v1/discipline/summons/42/status', (route) => {
    statusWrites.push(route.request().method());
    return route.fulfill({ json: { data: { ...letter, status: 'sent' } } });
  });
  await page
    .context()
    .route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp draft' }));
  await page.goto(`${dashboard}/panggilan`);
  await page.getByRole('button', { name: 'Kirim WA' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Wali Uji');
  await expect(dialog).toContainText('6281234567899');
  const draft = dialog.getByRole('link', { name: 'Buka pesan di WhatsApp' });
  const url = new URL((await draft.getAttribute('href')) ?? '');
  expect(url.origin).toBe('https://wa.me');
  expect(url.searchParams.get('text')).not.toMatch(/Siswa Uji|1408|Rincian privat|22/u);
  const popupPromise = page.waitForEvent('popup');
  await draft.click();
  const popup = await popupPromise;
  await popup.close();
  await dialog.getByRole('button', { name: 'Batal' }).click();
  await expect(page.getByRole('row', { name: /42\/UJI/u })).toContainText(/Draft|Draf/u);
  expect(statusWrites).toEqual([]);
});

test('blocks WhatsApp drafts for missing, invalid, and legacy example numbers', async ({
  page,
}) => {
  await stubRoster(page);
  const cases = [
    { id: 51, no_hp_ortu: null },
    { id: 52, no_hp_ortu: 'nomor-081234567899' },
    { id: 53, no_hp_ortu: '0812-0000-0000' },
  ];
  await page.route('**/api/backend/v1/discipline/summons', (route) =>
    route.fulfill({
      json: {
        data: cases.map((item) => ({
          ...item,
          student_id: student.id,
          student_name: student.nama,
          nama_kelas: student.nama_kelas,
          tanggal_surat: day,
          jadwal_pertemuan: `${day}T09:00:00+07:00`,
          nomor_surat: `${item.id}/UJI`,
          status: 'draft',
        })),
      },
    }),
  );
  let popupCount = 0;
  page.on('popup', () => {
    popupCount += 1;
  });
  await page.goto(`${dashboard}/panggilan`);
  for (const item of cases) {
    const row = page.getByRole('row', { name: new RegExp(`${item.id}/UJI`, 'u') });
    await row.getByRole('button', { name: 'Kirim WA' }).click();
    await expect(
      page.getByText('Masukkan nomor WhatsApp wali yang valid pada surat.'),
    ).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  }
  expect(popupCount).toBe(0);
});
