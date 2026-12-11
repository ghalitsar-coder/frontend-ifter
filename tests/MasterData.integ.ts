import { randomUUID } from 'node:crypto';
import { expect, request as playwrightRequest, test } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';

const master = '/api/backend/v1/master-data';
const password = 'Onboarding-fixture-password-4';
const adminA = process.env.IFTER_E2E_MASTER_ADMIN_A ?? '';
const adminB = process.env.IFTER_E2E_MASTER_ADMIN_B ?? '';
const adminPassword = process.env.IFTER_E2E_MASTER_ADMIN_PASSWORD ?? '';

type MasterItem = { id: number };
type MasterOverview = {
  school: { id: number; nama: string };
  academic_years: (MasterItem & { is_active: boolean })[];
  classes: (MasterItem & { wali_kelas_id: number | null })[];
  students: (MasterItem & { class_id: number | null; nis: string })[];
  staff: (MasterItem & { username: string; roles: string[] })[];
  subjects: (MasterItem & { kode: string })[];
  assignments: (MasterItem & { class_id: number; teacher_id: number })[];
  holidays: (MasterItem & { tanggal: string })[];
};

/**
 * Sign in as an administrator provisioned in the isolated test database.
 * @param session - Browser API session.
 * @param username - Fixture administrator username.
 */
async function signInAdmin(session: APIRequestContext, username: string) {
  const login = await session.post('/api/auth/session', {
    data: { username, password: adminPassword },
  });
  expect(login.status()).toBe(200);
  const account: { roles: string[] } = await login.json();
  expect(account.roles).toContain('admin');
}

/**
 * Verify a successful API envelope before reading its payload.
 * @param response - Received response.
 * @param status - Expected success status.
 * @returns Payload from the response envelope.
 */
async function data<T>(response: APIResponse, status = 200): Promise<T> {
  expect(response.status(), await response.text()).toBe(status);
  const envelope: { data: T } = await response.json();
  return envelope.data;
}

/**
 * Check a standalone success or failure status.
 * @param request - Pending or completed response.
 * @param statuses - Acceptable HTTP statuses.
 */
async function expectStatus(request: Promise<APIResponse> | APIResponse, ...statuses: number[]) {
  const response = await request;
  expect(statuses, await response.text()).toContain(response.status());
}

test('configures existing schools and protects master data across roles, schools, and repeated actions', async ({
  request,
  baseURL,
}) => {
  test.skip(
    process.env.IFTER_E2E_MASTER_DATA !== '1' || !adminA || !adminB || !adminPassword,
    'Requires an isolated database with two empty schools and their administrator accounts.',
  );
  const otherSchool = await playwrightRequest.newContext({ baseURL });
  const teacher = await playwrightRequest.newContext({ baseURL });
  const suffix = randomUUID().slice(0, 8);
  const term = {
    nama: '2026/2027',
    semester: 'ganjil',
    tgl_mulai: '2026-07-01',
    tgl_selesai: '2026-12-31',
  };
  const student = {
    nis: 'LOCAL-001',
    nama: 'Siswa Uji',
    jenis_kelamin: 'P',
    tgl_masuk: '2026-07-01',
  };

  try {
    await signInAdmin(request, adminA);
    await signInAdmin(otherSchool, adminB);
    const initial = await data<MasterOverview>(await request.get(master));
    const otherInitial = await data<MasterOverview>(await otherSchool.get(master));
    expect(initial.school.id).not.toBe(otherInitial.school.id);
    expect(initial.academic_years).toEqual([]);
    expect(initial.classes).toEqual([]);
    expect(initial.students).toEqual([]);

    const year = await data<MasterItem>(
      await request.post(`${master}/academic-years`, { data: term }),
      201,
    );
    const foreignYear = await data<MasterItem>(
      await otherSchool.post(`${master}/academic-years`, { data: term }),
      201,
    );
    const activate = `${master}/academic-years/${year.id}/active`;
    await expectStatus(request.put(activate), 200);
    await expectStatus(request.put(activate), 200);
    await expectStatus(otherSchool.put(activate), 404);
    await expectStatus(request.post(`${master}/academic-years`, { data: term }), 409);

    const classPayload = { academic_year_id: year.id, nama_kelas: '1A Uji', tingkat: 1 };
    const room = await data<MasterItem>(
      await request.post(`${master}/classes`, { data: classPayload }),
      201,
    );
    const foreignRoom = await data<MasterItem>(
      await otherSchool.post(`${master}/classes`, {
        data: { ...classPayload, academic_year_id: foreignYear.id },
      }),
      201,
    );
    await expectStatus(request.post(`${master}/classes`, { data: classPayload }), 409);

    // Invalid relations and foreign keys must leave no partial student row.
    const invalidStudent = await request.post(`${master}/students`, {
      data: { ...student, class_id: foreignRoom.id },
    });
    await expectStatus(invalidStudent, 404, 422);
    const afterInvalid = await data<MasterOverview>(await request.get(master));
    expect(afterInvalid.students).toEqual([]);
    const pupil = await data<MasterItem>(
      await request.post(`${master}/students`, {
        data: { ...student, class_id: room.id },
      }),
      201,
    );
    const foreignPupil = await data<MasterItem>(
      await otherSchool.post(`${master}/students`, {
        data: { ...student, class_id: foreignRoom.id },
      }),
      201,
    );
    expect(foreignPupil.id).not.toBe(pupil.id);
    const enrollment = {
      class_id: room.id,
      expected_class_id: room.id,
      tgl_masuk: student.tgl_masuk,
    };
    const enrollmentPath = `${master}/students/${pupil.id}/enrollment`;
    await expectStatus(request.put(enrollmentPath, { data: enrollment }), 200);
    await expectStatus(request.put(enrollmentPath, { data: enrollment }), 200);

    const staffInput = {
      username: `guru-${suffix}`,
      password,
      nama: 'Guru Uji',
      roles: ['guru'],
    };
    const staff = await data<MasterItem>(
      await request.post(`${master}/staff`, { data: staffInput }),
      201,
    );
    expect(staff).not.toHaveProperty('password');
    expect(staff).not.toHaveProperty('password_hash');
    await expectStatus(request.post(`${master}/staff`, { data: staffInput }), 409);
    await expectStatus(
      request.post(`${master}/staff`, {
        data: { ...staffInput, password: 'Different-fixture-password-4' },
      }),
      409,
    );
    await expectStatus(
      request.post(`${master}/staff`, {
        data: { ...staffInput, username: `blocked-${suffix}`, roles: ['admin'] },
      }),
      422,
    );
    const homeroom = { staff_id: staff.id };
    const homeroomPath = `${master}/classes/${room.id}/homeroom`;
    await expectStatus(request.put(homeroomPath, { data: homeroom }), 200);
    await expectStatus(request.put(homeroomPath, { data: homeroom }), 200);
    await expectStatus(
      otherSchool.put(`${master}/classes/${foreignRoom.id}/homeroom`, {
        data: homeroom,
      }),
      404,
      422,
    );

    const subject = await data<MasterItem>(
      await request.post(`${master}/subjects`, {
        data: { kode: 'UJI', nama: 'Pelajaran Uji' },
      }),
      201,
    );
    const subjectURL = `${master}/classes/${room.id}/subjects/${subject.id}`;
    const assignmentBody = { teacher_id: staff.id };
    const assignment = await data<MasterItem>(
      await request.put(subjectURL, { data: assignmentBody }),
    );
    const repeatedAssignment = await data<MasterItem>(
      await request.put(subjectURL, { data: assignmentBody }),
    );
    expect(repeatedAssignment.id).toBe(assignment.id);
    const holiday = {
      academic_year_id: year.id,
      tanggal: '2026-11-13',
      keterangan: 'Libur uji',
      jenis: 'sekolah',
    };
    await expectStatus(request.post(`${master}/holidays`, { data: holiday }), 201);
    await expectStatus(request.post(`${master}/holidays`, { data: holiday }), 409);

    const persisted = await data<MasterOverview>(await request.get(master));
    expect(persisted.academic_years).toEqual([
      expect.objectContaining({ id: year.id, is_active: true }),
    ]);
    expect(persisted.classes).toEqual([
      expect.objectContaining({ id: room.id, wali_kelas_id: staff.id }),
    ]);
    expect(persisted.students).toEqual([
      expect.objectContaining({ id: pupil.id, class_id: room.id }),
    ]);
    expect(persisted.staff.filter((item) => item.username === staffInput.username)).toHaveLength(1);
    expect(persisted.assignments).toEqual([
      expect.objectContaining({ id: assignment.id, teacher_id: staff.id }),
    ]);
    expect(persisted.holidays).toEqual([expect.objectContaining({ tanggal: holiday.tanggal })]);
    const foreign = await data<MasterOverview>(await otherSchool.get(master));
    expect(foreign.staff.some((item) => item.username === staffInput.username)).toBe(false);
    expect(foreign.students).toEqual([
      expect.objectContaining({ id: foreignPupil.id, class_id: foreignRoom.id }),
    ]);
    expect(foreign.subjects.some((item) => item.id === subject.id)).toBe(false);

    const login = await teacher.post('/api/auth/session', {
      data: { username: staffInput.username, password },
    });
    expect(login.status()).toBe(200);
    await expectStatus(teacher.get(master), 403);
    await expectStatus(teacher.post(`${master}/classes`, { data: classPayload }), 403);
    expect(await data<MasterItem[]>(await teacher.get('/api/backend/v1/classes'))).toEqual([
      expect.objectContaining({ id: room.id }),
    ]);

    const attendance = '/api/backend/v1/attendance-sessions';
    const firstSession = await data<MasterItem>(
      await teacher.post(attendance, { data: { class_id: room.id, tanggal: '2026-11-16' } }),
      201,
    );
    const roster = await data<{ attendances: { student_id: number; status: string | null }[] }>(
      await teacher.get(`${attendance}/${firstSession.id}`),
    );
    expect(roster.attendances).toEqual([
      expect.objectContaining({ student_id: pupil.id, status: null }),
    ]);
  } finally {
    await teacher.dispose();
    await otherSchool.dispose();
  }
});
