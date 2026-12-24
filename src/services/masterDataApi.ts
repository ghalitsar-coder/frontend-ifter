import type { Envelope } from '@/services/presensiApi';
import { PresensiApiError } from '@/services/presensiApi';

type AcademicYearInput = {
  nama: string;
  semester: string;
  tgl_mulai: string;
  tgl_selesai: string;
};

export type AcademicYearRecord = AcademicYearInput & { id: number; is_active: boolean };

type ClassInput = { academic_year_id: number; nama_kelas: string; tingkat: number };
export type MasterClass = ClassInput & { id: number; wali_kelas_id: number | null };

type StudentIdentity = { nis: string; nama: string; jenis_kelamin: string };
type StudentInput = StudentIdentity & {
  nisn?: string;
  no_hp_ortu?: string;
  class_id: number;
  tgl_masuk: string;
};
type StudentUpdateInput = StudentIdentity & {
  nisn?: string;
  no_hp_ortu?: string;
};
export type MasterStudent = Omit<StudentIdentity, 'nis'> & {
  id: number;
  nis: string | null;
  nisn: string | null;
  no_hp_ortu: string | null;
  class_id: number | null;
  tgl_masuk: string | null;
  is_active: boolean;
};

export const SCHOOL_STAFF_ROLES = ['guru', 'tu', 'kepala_sekolah', 'kesiswaan'] as const;
export type SchoolStaffRole = (typeof SCHOOL_STAFF_ROLES)[number];
type StaffIdentity = { username: string; nama: string };
type StaffInput = StaffIdentity & {
  password: string;
  nip?: string;
  jabatan?: string;
  no_hp?: string;
  roles: SchoolStaffRole[];
};
export type MasterStaff = StaffIdentity & {
  id: number;
  nip: string | null;
  jabatan: string | null;
  no_hp: string | null;
  roles: string[];
  is_active: boolean;
  auth_version: number;
};

type SubjectInput = { kode: string; nama: string };
export type MasterSubject = SubjectInput & { id: number; is_active: boolean; is_shared: boolean };
type MasterAssignment = { id: number; class_id: number; subject_id: number; teacher_id: number };
type HolidayInput = {
  academic_year_id: number;
  tanggal: string;
  keterangan: string;
  jenis: string;
};
export type MasterHoliday = HolidayInput & { id: number };

export type MasterData = {
  school: { id: number; nama: string; jenjang: string; time_zone: string };
  academic_years: AcademicYearRecord[];
  classes: MasterClass[];
  students: MasterStudent[];
  staff: MasterStaff[];
  subjects: MasterSubject[];
  assignments: MasterAssignment[];
  holidays: MasterHoliday[];
};

export const MASTER_DATA_QUERY_KEY = ['master-data'] as const;

function invalidResponse() {
  return new PresensiApiError({
    code: 'invalid_response',
    message: 'master data response is incomplete',
    status: 502,
  });
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend/v1/master-data${path}`, init);
  const envelope: Envelope<T> | null = await response.json().catch(() => null);

  if (envelope?.error || !response.ok) {
    throw new PresensiApiError({
      code: envelope?.error?.code ?? 'request_failed',
      message: envelope?.error?.message ?? 'master data request failed',
      status: response.status,
    });
  }
  if (envelope?.data === null || envelope?.data === undefined) {
    throw invalidResponse();
  }
  return envelope.data;
}

async function write<T extends { id: number }>(options: {
  path: string;
  body?: object;
  method: 'POST' | 'PUT' | 'DELETE';
}) {
  const result = await request<T>(
    options.path,
    options.body === undefined
      ? { method: options.method }
      : {
          body: JSON.stringify(options.body),
          headers: { 'Content-Type': 'application/json' },
          method: options.method,
        },
  );
  if (!Number.isSafeInteger(result.id) || result.id <= 0) {
    throw invalidResponse();
  }
  return result;
}

export async function loadMasterData(expectedSchoolId?: number) {
  const data = await request<MasterData>('');
  if (
    !data.school?.id ||
    ![
      data.academic_years,
      data.classes,
      data.students,
      data.staff,
      data.subjects,
      data.assignments,
      data.holidays,
    ].every(Array.isArray)
  ) {
    throw invalidResponse();
  }
  if (expectedSchoolId !== undefined && data.school.id !== expectedSchoolId) {
    throw new PresensiApiError({
      code: 'session_school_changed',
      message: 'the session school has changed',
      status: 403,
    });
  }
  return data;
}

export async function createAcademicYear(body: AcademicYearInput) {
  return await write<AcademicYearRecord>({ path: '/academic-years', body, method: 'POST' });
}

export async function updateAcademicYear(id: number, body: AcademicYearInput) {
  return await write<AcademicYearRecord>({ path: `/academic-years/${id}`, body, method: 'PUT' });
}

export async function deleteAcademicYear(id: number) {
  return await write<AcademicYearRecord>({ path: `/academic-years/${id}`, method: 'DELETE' });
}

export async function activateAcademicYear(id: number) {
  return await write<AcademicYearRecord>({
    path: `/academic-years/${id}/active`,
    body: {},
    method: 'PUT',
  });
}

export async function createMasterClass(body: ClassInput) {
  return await write<MasterClass>({ path: '/classes', body, method: 'POST' });
}

export async function updateMasterClass(id: number, body: { nama_kelas: string; tingkat: number }) {
  return await write<MasterClass>({ path: `/classes/${id}`, body, method: 'PUT' });
}

export async function deleteMasterClass(id: number) {
  return await write<MasterClass>({ path: `/classes/${id}`, method: 'DELETE' });
}

export async function setHomeroomTeacher(
  classId: number,
  staffId: number | null,
  onlyIfEmpty = false,
) {
  return await write<MasterClass>({
    path: `/classes/${classId}/homeroom`,
    body: { staff_id: staffId, ...(onlyIfEmpty && { only_if_empty: true }) },
    method: 'PUT',
  });
}

export async function createStudent(body: StudentInput) {
  return await write<MasterStudent>({ path: '/students', body, method: 'POST' });
}

export async function updateStudent(id: number, body: StudentUpdateInput) {
  return await write<MasterStudent>({ path: `/students/${id}`, body, method: 'PUT' });
}

export async function deactivateStudent(id: number) {
  return await write<MasterStudent>({ path: `/students/${id}`, method: 'DELETE' });
}

export async function setStudentEnrollment(
  id: number,
  body: {
    class_id: number;
    expected_class_id: number | null;
    tgl_masuk: string;
  },
) {
  return await write<MasterStudent>({ path: `/students/${id}/enrollment`, body, method: 'PUT' });
}

export async function createStaff(body: StaffInput) {
  return await write<MasterStaff>({ path: '/staff', body, method: 'POST' });
}

export async function updateStaffProfile(
  id: number,
  body: { nama: string; nip?: string; jabatan?: string; no_hp?: string },
) {
  return await write<MasterStaff>({ path: `/staff/${id}`, body, method: 'PUT' });
}

export async function updateStaffAccess(
  staff: MasterStaff,
  change: { roles: SchoolStaffRole[] } | { deactivate: true },
) {
  const result = await write<MasterStaff>({
    path: `/staff/${staff.id}/access`,
    body: { expected_auth_version: staff.auth_version, ...change },
    method: 'PUT',
  });
  if (
    result.id !== staff.id ||
    !Number.isSafeInteger(result.auth_version) ||
    result.auth_version < staff.auth_version ||
    result.is_active !== 'roles' in change
  ) {
    throw invalidResponse();
  }
  return result;
}

export async function resetStaffPassword(options: {
  staffId: number;
  expectedAuthVersion: number;
  password: string;
}) {
  const staff = await write<MasterStaff>({
    path: `/staff/${options.staffId}/password-reset`,
    body: { password: options.password, expected_auth_version: options.expectedAuthVersion },
    method: 'POST',
  });
  if (staff.id !== options.staffId || staff.auth_version !== options.expectedAuthVersion + 1) {
    throw invalidResponse();
  }
  return staff;
}

export async function createSubject(body: SubjectInput) {
  return await write<MasterSubject>({ path: '/subjects', body, method: 'POST' });
}

export async function updateSubject(
  id: number,
  body: { kode: string; nama: string; is_active: boolean },
) {
  return await write<MasterSubject>({ path: `/subjects/${id}`, body, method: 'PUT' });
}

export async function unassignSubject(options: { classId: number; subjectId: number }) {
  const result = await request<{ class_id: number; subject_id: number }>(
    `/classes/${options.classId}/subjects/${options.subjectId}`,
    { method: 'DELETE' },
  );
  if (result.class_id !== options.classId || result.subject_id !== options.subjectId) {
    throw invalidResponse();
  }
  return result;
}

export async function assignSubject(options: {
  onlyIfEmpty?: boolean;
  classId: number;
  subjectId: number;
  teacherId: number;
}) {
  return await write<MasterAssignment>({
    path: `/classes/${options.classId}/subjects/${options.subjectId}`,
    body: { teacher_id: options.teacherId, ...(options.onlyIfEmpty && { only_if_empty: true }) },
    method: 'PUT',
  });
}

export async function createHoliday(body: HolidayInput) {
  return await write<MasterHoliday>({ path: '/holidays', body, method: 'POST' });
}

export async function updateHoliday(id: number, body: HolidayInput) {
  return await write<MasterHoliday>({ path: `/holidays/${id}`, body, method: 'PUT' });
}

export async function deleteHoliday(id: number) {
  return await write<MasterHoliday>({ path: `/holidays/${id}`, method: 'DELETE' });
}

export async function updateSchool(body: { nama: string; jenjang: string; time_zone: string }) {
  return await write<MasterData['school']>({ path: '/school', body, method: 'PUT' });
}
