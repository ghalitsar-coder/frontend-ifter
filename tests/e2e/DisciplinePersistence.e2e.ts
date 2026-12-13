import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { schoolDate } from '@/utils/schoolDate';

const dashboard = '/dashboard/kedisiplinan';
test.use({ timezoneId: 'UTC' });
const day = schoolDate();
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
  await page.route('**/api/backend/v1/classes', async (route) => {
    await route.fulfill({
      json: {
        data: [
          {
            id: student.class_id,
            nama_kelas: student.nama_kelas,
            wali_kelas: 'Ibu Sari',
            tingkat: 2,
          },
        ],
      },
    });
  });
  await page.route('**/api/backend/v1/discipline/students**', async (route) => {
    await route.fulfill({ json: { data: [student] } });
  });
  await page.route('**/api/backend/v1/discipline/types**', async (route) => {
    await route.fulfill({ json: { data: [type] } });
  });
  await page.route('**/api/backend/v1/discipline/watchlist**', async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
}

test.beforeEach(async ({ baseURL, context }) => {
  const payload = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
      roles: ['kesiswaan'],
      school_id: 1,
    }),
  ).toString('base64url');
  await context.addCookies([
    { name: 'ifter_token', value: `test.${payload}.test`, url: baseURL ?? 'http://localhost:3008' },
  ]);
});

for (const source of ['classes', 'discipline/students', 'discipline/records']) {
  test(`withholds the matrix when ${source} fails and exports after retry`, async ({ page }) => {
    await stubRoster(page);
    await page.route('**/api/backend/v1/discipline/records', async (route) => {
      await route.fulfill({ json: { data: [{ ...violation, violation_category: 'atribut' }] } });
    });
    let offline = true;
    await page.route(`**/api/backend/v1/${source}`, async (route) => {
      if (offline) {
        await route.fulfill({
          status: 503,
          json: { error: { code: 'unavailable', message: 'Offline' } },
        });
        return;
      }

      await route.fallback();
    });
    await page.goto(`${dashboard}/matriks`);
    await expect(page.getByText('Data matriks gagal dimuat.', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: /Ekspor|Cetak/u })).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(0);
    offline = false;
    await page.getByRole('button', { name: 'Muat ulang matriks' }).click();
    await expect(page.getByRole('button', { name: 'Cetak Rekap Kelas' })).toBeEnabled();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Ekspor CSV' }).click();
    const file = await download;
    const stream = await file.createReadStream();
    const chunks = [];
    if (!stream) {
      throw new Error('Missing download stream');
    }
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    expect(Buffer.concat(chunks).toString('utf-8')).toContain('II A,Ibu Sari,1,1,0,0,0,1,7,0');
  });
}

test('distinguishes a pending matrix from an empty report', async ({ page }) => {
  const { promise: pending, resolve: finish } = Promise.withResolvers<boolean>();
  await page.route('**/api/backend/v1/classes', async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
  await page.route('**/api/backend/v1/discipline/students', async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
  await page.route('**/api/backend/v1/discipline/records', async (route) => {
    await pending;
    await route.fulfill({ json: { data: [] } });
  });
  await page.goto(`${dashboard}/matriks`, { waitUntil: 'domcontentloaded' });
  try {
    await expect(page.getByText('Memuat data kelas, siswa, dan pelanggaran...')).toBeVisible();
    await expect(page.getByRole('button', { name: /Ekspor|Cetak/u })).toHaveCount(0);
  } finally {
    finish(true);
  }
  await expect(page.getByText('Belum ada data kelas terdaftar.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ekspor CSV' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Cetak Rekap Kelas' })).toBeDisabled();
});

test('uses the school date for an early morning inspection in a UTC browser', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-31T23:30:00Z'));
  await stubRoster(page);
  await page.route('**/api/backend/v1/discipline/inspections', async (route) => {
    await route.fulfill({ json: { data: [] } });
  });
  await page.route('**/api/backend/v1/discipline/classes/*/students', async (route) => {
    await route.fulfill({ json: { data: [student] } });
  });
  await page.goto(`${dashboard}/pemeriksaan`);
  await expect(page.locator('input[type=date]').first()).toHaveValue('2027-01-01');
});

test('keeps the incident after the server rejects deletion', async ({ page }) => {
  await stubRoster(page);
  await page.route('**/api/backend/v1/discipline/records', async (route) => {
    await route.fulfill({ json: { data: [violation] } });
  });
  await page.route(`**/api/backend/v1/discipline/records/${violation.id}`, async (route) => {
    await route.fulfill({
      status: 503,
      json: { error: { code: 'unreachable', message: 'Server sibuk' } },
    });
  });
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
  await page.route('**/api/backend/v1/discipline/inspections', async (route) => {
    await route.fulfill({ json: { data: [inspection] } });
  });
  await page.route(
    `**/api/backend/v1/discipline/classes/${student.class_id}/students`,
    async (route) => {
      await route.fulfill({ json: { data: [student] } });
    },
  );
  await page.route('**/api/backend/v1/discipline/inspections/9', async (route) => {
    await route.fulfill({ json: { data: { ...inspection, violations: [transferred] } } });
  });
  await page.goto(`${dashboard}/pemeriksaan`);
  const row = page.getByRole('row', { name: /Siswa Uji/u });
  await expect(row.getByText('+7', { exact: true })).toBeVisible();
  await row.getByRole('checkbox').uncheck();
  const request = page.waitForRequest(
    (req) => req.method() === 'PUT' && req.url().endsWith('/inspections/9'),
  );
  await page.getByRole('button', { name: 'Simpan Perubahan', exact: true }).click();
  const submitted = await request;
  expect(submitted.postDataJSON().violations).toEqual([{ student_id: 15, violation_type_id: 5 }]);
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
  await page.route('**/api/backend/v1/discipline/inspections', async (route) => {
    await route.fulfill({ json: { data: [inspection] } });
  });
  await page.route(
    `**/api/backend/v1/discipline/classes/${student.class_id}/students`,
    async (route) => {
      await route.fulfill({ json: { data: [student] } });
    },
  );
  await page.route('**/api/backend/v1/discipline/inspections/9', async (route) => {
    await route.fulfill({
      status: 409,
      json: {
        error: {
          code: 'inspection_followup_exists',
          message: 'inspection has violations with follow-up',
        },
      },
    });
  });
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
  await page.route('**/api/backend/v1/discipline/summons', async (route) => {
    await route.fulfill({ json: { data: [letter] } });
  });
  const statusWrites: string[] = [];
  await page.route('**/api/backend/v1/discipline/summons/42/status', async (route) => {
    statusWrites.push(route.request().method());
    await route.fulfill({ json: { data: { ...letter, status: 'sent' } } });
  });
  await page.context().route('https://wa.me/**', async (route) => {
    await route.fulfill({ body: 'WhatsApp draft' });
  });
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
  ] as const;
  await page.route('**/api/backend/v1/discipline/summons', async (route) => {
    await route.fulfill({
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
    });
  });
  let popupCount = 0;
  page.on('popup', () => {
    popupCount += 1;
  });
  await page.goto(`${dashboard}/panggilan`);
  const checkContact = async (item: (typeof cases)[number]) => {
    const row = page.getByRole('row', { name: new RegExp(`${item.id}/UJI`, 'u') });
    await row.getByRole('button', { name: 'Kirim WA' }).click();
    await expect(
      page.getByText('Masukkan nomor WhatsApp wali yang valid pada surat.'),
    ).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  };
  await checkContact(cases[0]);
  await checkContact(cases[1]);
  await checkContact(cases[2]);
  expect(popupCount).toBe(0);
});

test('preserves the BK draft on conflict and requires reopening the current revision', async ({
  page,
}) => {
  await stubRoster(page);
  let record = {
    id: 20,
    revision: 1,
    student_id: 8,
    student_name: student.nama,
    tanggal: day,
    topik: 'Awal',
    status: 'scheduled',
  };
  await page.route('**/api/backend/v1/discipline/counseling', async (route) => {
    await route.fulfill({ json: { data: [record] } });
  });
  await page.route('**/api/backend/v1/discipline/counseling/20', async (route) => {
    expect(route.request().postDataJSON().expected_revision).toBe(1);
    record = { ...record, revision: 2, topik: 'Perubahan petugas lain' };
    await route.fulfill({
      status: 409,
      json: { error: { code: 'conflict', message: 'Conflict' } },
    });
  });
  await page.goto(`${dashboard}/bimbingan`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.locator('form input[value="Awal"]').fill('Draf saya');
  await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
  await expect(page.locator('form [role=alert]')).toBeVisible();
  await expect(page.locator('form input[value="Draf saya"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Simpan Perubahan' })).toBeDisabled();
  await page.getByRole('button', { name: 'Batal' }).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.locator('form input[value="Perubahan petugas lain"]')).toBeVisible();
});
