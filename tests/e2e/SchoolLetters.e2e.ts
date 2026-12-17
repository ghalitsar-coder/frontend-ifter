import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const routePrefix = '/api/backend/v1/letters';
const school = 91;
const filename = 'Surat kontrol.pdf';
const document = Buffer.from('%PDF-1.7\nSurat simulasi browser');
const reason = 'Tanggal surat perlu dikoreksi';
const student = { student_id: 31, class_id: 12, nama: 'Siswa Surat', nama_kelas: '2A' };

type Actor = { role: 'tu' | 'guru' | 'kepala_sekolah'; schoolId: number; userId: number };
type Submission = { request_id: string; student_id: number; class_id: number; document: string };
type Decision = { status: 'approved' | 'rejected'; reason: string };

async function setActor(page: Page, baseURL: string, actor: Actor) {
  const claims = Buffer.from(
    JSON.stringify({
      sub: String(actor.userId),
      roles: [actor.role],
      school_id: actor.schoolId,
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  ).toString('base64url');
  await page
    .context()
    .addCookies([
      { httpOnly: true, name: 'ifter_token', url: baseURL, value: `test.${claims}.test` },
    ]);
}

test('records the homeroom upload as approved and preserves decisions on older letters', async ({
  page,
  baseURL,
}) => {
  const origin = baseURL ?? 'http://localhost:3008';
  let actor: Actor = { role: 'guru', schoolId: school, userId: 43 };
  const submissions: Submission[] = [];
  const decisions: Decision[] = [];
  const letter = {
    id: 25,
    student_name: student.nama,
    class_name: student.nama_kelas,
    category: 'sakit',
    starts_on: '2026-11-09',
    ends_on: '2026-11-10',
    note: 'Pemulihan',
    status: 'approved',
    decision_reason: null as string | null,
  };
  const olderLetter = { ...letter, id: 24, status: 'pending' };
  await page.route('**/api/auth/session', async (route) => {
    await route.fulfill({ json: { authenticated: true } });
  });
  await page.route(/\/api\/backend\/v1\/letters(?:\/|\?|$)/u, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const canSee = actor.schoolId === school && actor.role === 'guru' && actor.userId === 43;

    if (url.pathname.endsWith('/students')) {
      await route.fulfill({ json: { data: canSee ? [student] : [] } });
    } else if (url.pathname === routePrefix && method === 'POST') {
      const submission: Submission = request.postDataJSON();
      submissions.push(submission);
      await route.fulfill(
        submissions.length === 1
          ? { status: 502, json: { error: { code: 'unreachable' } } }
          : { json: { data: letter } },
      );
    } else if (url.pathname.endsWith('/decision')) {
      expect(url.pathname).toBe(`${routePrefix}/${olderLetter.id}/decision`);
      const decision: Decision = request.postDataJSON();
      decisions.push(decision);
      if (decisions.length === 1) {
        await route.fulfill({ status: 503, json: { error: { code: 'unreachable' } } });
      } else {
        olderLetter.status = decision.status;
        olderLetter.decision_reason = decision.reason;
        await route.fulfill({ json: { data: olderLetter } });
      }
    } else if (url.pathname.endsWith('/document')) {
      await route.fulfill({
        json: {
          data: { filename, mime_type: 'application/pdf', content: document.toString('base64') },
        },
      });
    } else {
      const records = submissions.length ? [letter, olderLetter] : [olderLetter];
      const items = records.filter(
        (row) => canSee && row.status === url.searchParams.get('status'),
      );
      await route.fulfill({ json: { data: { items, next_before_id: null } } });
    }
  });

  await setActor(page, origin, actor);
  await page.goto('/dashboard/surat');
  await expect(page.getByRole('link', { name: 'Surat izin dan sakit' })).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Siswa', exact: true })
    .selectOption(String(student.student_id));
  await page.getByRole('combobox', { name: 'Jenis', exact: true }).selectOption('sakit');
  await page.getByLabel('Mulai', { exact: true }).fill('2026-11-09');
  await page.getByLabel('Sampai', { exact: true }).fill('2026-11-10');
  await page.getByLabel('Keterangan', { exact: true }).fill('Pemulihan');
  await page
    .getByLabel(/Lampiran/u)
    .setInputFiles({ name: filename, mimeType: 'application/pdf', buffer: document });
  const submit = page.getByRole('button', { name: 'Unggah dan setujui surat' });
  await submit.click();
  const form = page.locator('form');
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(form.getByText('Surat tersimpan dengan status disetujui.')).toHaveCount(0);
  await expect(page.getByLabel('Keterangan', { exact: true })).toHaveValue('Pemulihan');
  await submit.click();
  await expect(form.getByText('Surat tersimpan dengan status disetujui.')).toBeVisible();
  expect(submissions).toHaveLength(2);
  expect(submissions[1]).toEqual(submissions[0]);
  expect(submissions[0]).toMatchObject({
    student_id: student.student_id,
    class_id: student.class_id,
    document: document.toString('base64'),
  });
  await page.reload();
  await expect(page.getByText('Siswa Surat - 2A', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Setujui', exact: true })).toHaveCount(0);

  const checkRestrictedReview = async (scopedActor: Actor) => {
    actor = scopedActor;
    await setActor(page, origin, actor);
    await page.reload();
    await expect(page.getByText('Belum ada surat dengan status ini.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Unduh lampiran' })).toHaveCount(0);
    await expect(submit).toBeDisabled();
  };
  await checkRestrictedReview({ role: 'guru', schoolId: school, userId: 52 });
  await checkRestrictedReview({ role: 'guru', schoolId: school + 1, userId: 43 });

  actor = { role: 'guru', schoolId: school, userId: 43 };
  await setActor(page, origin, actor);
  await page.reload();
  await expect(page.getByLabel('Status surat')).toHaveValue('approved');
  await page.getByLabel('Status surat').selectOption('pending');
  const reject = page.getByRole('button', { name: 'Tolak' });
  await expect(reject).toBeDisabled();
  await page.getByLabel('Alasan keputusan').fill(reason);
  await reject.click();
  await expect(page.locator('article').getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Alasan keputusan')).toHaveValue(reason);
  await reject.click();
  await expect(page.getByText('Belum ada surat dengan status ini.')).toBeVisible();
  expect(decisions).toEqual([
    { status: 'rejected', reason },
    { status: 'rejected', reason },
  ]);

  await page.reload();
  await page.getByLabel('Status surat').selectOption('rejected');
  await expect(page.locator('article').getByText(reason)).toBeVisible();
  await expect(reject).toHaveCount(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh lampiran' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(filename);
});

for (const role of ['tu', 'kepala_sekolah'] as const) {
  test(`denies ${role} the letters page`, async ({ page, baseURL }) => {
    await setActor(page, baseURL ?? 'http://localhost:3008', {
      role,
      schoolId: school,
      userId: 53,
    });
    await page.route('**/api/auth/session', async (route) => {
      await route.fulfill({ json: { authenticated: true } });
    });
    await page.goto('/dashboard/surat');
    await expect(page).toHaveURL(/\/dashboard(?:\?role=kepsek)?$/u);
    await expect(page.getByRole('heading', { name: 'Surat izin dan sakit siswa' })).toHaveCount(0);
  });
}
