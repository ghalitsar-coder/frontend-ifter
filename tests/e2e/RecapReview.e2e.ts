import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';

test('shows missing sessions and requires a fresh review when the source revision changes', async ({
  baseURL,
  context,
  page,
}) => {
  const claims = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
      roles: ['tu'],
      school_id: 1,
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

  const reviewedRevision = 'a'.repeat(64);
  const updatedRevision = 'b'.repeat(64);
  let revision = reviewedRevision;
  await page.route(/\/api\/backend\/v1\/recaps\/students\?/u, async (route) => {
    await route.fulfill({
      json: {
        data: [
          {
            id: 21,
            student_id: 1,
            student_name: 'Siswa Diuji',
            class_id: 2,
            class_name: 'II A',
            total_hadir: revision === reviewedRevision ? 1 : 0,
            total_izin: revision === reviewedRevision ? 0 : 1,
            total_sakit: 0,
            total_alpa: 0,
            total_dijadwalkan: 2,
            total_belum_tercatat: 1,
            persentase_hadir: revision === reviewedRevision ? 50 : 0,
            source_revision: revision,
            status_kunci: 'draft',
          },
          {
            id: 0,
            student_id: 5,
            student_name: 'Siswa Baru',
            class_id: 2,
            class_name: 'II A',
            total_hadir: 1,
            total_izin: 0,
            total_sakit: 0,
            total_alpa: 0,
            total_dijadwalkan: 2,
            total_belum_tercatat: 1,
            persentase_hadir: 50,
            source_revision: revision,
            status_kunci: 'draft',
          },
        ],
      },
    });
  });
  await page.route('**/api/backend/v1/recaps/students/21/verify', async (route) => {
    revision = updatedRevision;
    await route.fulfill({
      status: 409,
      json: { error: { code: 'recap_stale', message: 'stale' } },
    });
  });
  await page.route(/\/api\/backend\/v1\/recaps\/staff\?/u, async (route) => {
    await route.fulfill({
      json: {
        data: [
          {
            id: 22,
            staff_id: 1,
            nama_pegawai: 'Pegawai Diuji',
            nip: null,
            total_hari_kerja: 4,
            total_hadir: 2,
            total_terlambat: 1,
            total_izin: 0,
            total_sakit: 0,
            total_alpa: 0,
            total_belum_tercatat: 1,
            persentase_hadir: 75,
            source_revision: reviewedRevision,
            status_kunci: 'draft',
          },
        ],
      },
    });
  });
  await page.goto('/dashboard/rekap');
  await expect(page.getByRole('columnheader', { name: 'Terjadwal' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Belum tercatat' })).toBeVisible();
  const newStudent = page.getByRole('row', { name: /Siswa Baru/u });
  await expect(newStudent.getByRole('button', { name: 'Verifikasi' })).toBeDisabled();

  await page.getByRole('tab', { name: 'Per kelas' }).click();
  await expect(page.getByRole('row', { name: /II A/u })).toContainText('50%');
  await page.getByRole('tab', { name: 'Per siswa' }).click();
  const student = page.getByRole('row', { name: /Siswa Diuji/u });
  await student.getByRole('button', { name: 'Verifikasi' }).click();
  const verify = page.waitForRequest('**/api/backend/v1/recaps/students/21/verify');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Verifikasi' }).click();
  const sent = await verify;
  expect(sent.postDataJSON()).toEqual({ revision: reviewedRevision });
  await expect(page.getByRole('alert').filter({ hasText: /Tinjau kembali/u })).toBeVisible();
  await expect(student).toContainText('0%');
  await expect(student).toContainText('Draft');

  await page.getByRole('tab', { name: 'Pegawai' }).click();
  await expect(page.getByRole('columnheader', { name: 'Belum tercatat' })).toBeVisible();
  const staff = page.getByRole('row', { name: /Pegawai Diuji/u });
  await expect(staff).toContainText('75%');
  await expect(staff.getByRole('button', { name: 'Verifikasi' })).toBeDisabled();
  await expect(staff).toContainText('Lengkapi presensi');
});
