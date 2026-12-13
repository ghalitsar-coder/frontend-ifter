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

test('retains a TU submission through a lost response and shows the wali decision after reload', async ({
  page,
  baseURL,
}) => {
  const origin = baseURL ?? 'http://localhost:3008';
  let actor: Actor = { role: 'tu', schoolId: school, userId: 42 };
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
    status: 'pending',
    decision_reason: null as string | null,
  };
  await page.route('**/api/auth/session', async (route) => {
    await route.fulfill({ json: { authenticated: true } });
  });
  await page.route(/\/api\/backend\/v1\/letters(?:\/|\?|$)/u, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const canSee = actor.schoolId === school && (actor.role === 'tu' || actor.userId === 43);

    if (url.pathname.endsWith('/students')) {
      await route.fulfill({ json: { data: [student] } });
    } else if (url.pathname === routePrefix && method === 'POST') {
      const submission: Submission = request.postDataJSON();
      submissions.push(submission);
      await route.fulfill(
        submissions.length === 1
          ? { status: 502, json: { error: { code: 'unreachable' } } }
          : { json: { data: letter } },
      );
    } else if (url.pathname.endsWith('/decision')) {
      const decision: Decision = request.postDataJSON();
      decisions.push(decision);
      if (decisions.length === 1) {
        await route.fulfill({ status: 503, json: { error: { code: 'unreachable' } } });
      } else {
        letter.status = decision.status;
        letter.decision_reason = decision.reason;
        await route.fulfill({ json: { data: letter } });
      }
    } else if (url.pathname.endsWith('/document')) {
      await route.fulfill({
        json: {
          data: { filename, mime_type: 'application/pdf', content: document.toString('base64') },
        },
      });
    } else {
      const items =
        canSee && submissions.length > 0 && url.searchParams.get('status') === letter.status
          ? [letter]
          : [];
      await route.fulfill({ json: { data: { items, next_before_id: null } } });
    }
  });

  await setActor(page, origin, actor);
  await page.goto('/dashboard/surat');
  await expect(page.getByRole('link', { name: 'Legalisir Surat Sakit' })).toBeVisible();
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
  const submit = page.getByRole('button', { name: 'Ajukan ke wali kelas' });
  await submit.click();
  const form = page.locator('form');
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(form.getByText('Surat tersimpan.')).toHaveCount(0);
  await expect(page.getByLabel('Keterangan', { exact: true })).toHaveValue('Pemulihan');
  await submit.click();
  await expect(form.getByText('Surat tersimpan.')).toBeVisible();
  expect(submissions).toHaveLength(2);
  expect(submissions[1]).toEqual(submissions[0]);
  expect(submissions[0]).toMatchObject({
    student_id: student.student_id,
    class_id: student.class_id,
    document: document.toString('base64'),
  });
  await page.reload();
  await expect(page.getByText('Siswa Surat - 2A', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Setujui' })).toHaveCount(0);

  const checkRestrictedReview = async (scopedActor: Actor) => {
    actor = scopedActor;
    await setActor(page, origin, actor);
    await page.reload();
    await expect(page.getByText('Belum ada surat dengan status ini.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Unduh lampiran' })).toHaveCount(0);
  };
  await checkRestrictedReview({ role: 'guru', schoolId: school, userId: 52 });
  await checkRestrictedReview({ role: 'guru', schoolId: school + 1, userId: 43 });

  actor = { role: 'guru', schoolId: school, userId: 43 };
  await setActor(page, origin, actor);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Persetujuan Surat Siswa' })).toBeVisible();
  await expect(submit).toHaveCount(0);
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

test('denies the school principal the letters page', async ({ page, baseURL }) => {
  await setActor(page, baseURL ?? 'http://localhost:3008', {
    role: 'kepala_sekolah',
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
