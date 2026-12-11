import type { Envelope } from '@/services/presensiApi';
import { PresensiApiError, recordAttendances } from '@/services/presensiApi';
import type {
  ClassRecapSummary,
  RecapVerification,
  StaffRecap,
  StudentAttendanceStatus,
  StudentDailyAttendance,
  StudentRecap,
} from '@/types/recap';

/**
 * Call the Go backend through the /api/backend passthrough.
 *
 * @param path - Backend path without the host, for example `v1/recaps/students`.
 * @param init - Fetch init options (method, body, etc.).
 * @returns Parsed envelope, whose `data` can be absent on empty lists.
 * @throws {PresensiApiError} When the backend reports an error.
 */
async function recapRequest<T>(path: string, init?: RequestInit): Promise<Envelope<T>> {
  const response = await fetch(`/api/backend/${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
  });
  const envelope: Envelope<T> = await response.json();

  if (envelope.error !== undefined) {
    throw new PresensiApiError({
      code: envelope.error.code,
      message: envelope.error.message,
      status: response.status,
    });
  }

  if (!response.ok) {
    throw new PresensiApiError({
      code: 'internal_error',
      message: `recap request ${path} failed`,
      status: response.status,
    });
  }

  return envelope;
}

/**
 * Take the payload of an envelope that must carry one.
 *
 * @param envelope - Parsed backend envelope.
 * @returns The backend payload.
 * @throws {PresensiApiError} When the payload is missing.
 */
function requireData<T>(envelope: Envelope<T>): T {
  if (envelope.data === undefined) {
    throw new PresensiApiError({
      code: 'empty_response',
      message: 'backend response carries no data',
      status: 500,
    });
  }

  return envelope.data;
}

/**
 * Generate (or refresh) student attendance recaps for a given month and year.
 * Calls POST /v1/recaps/students.
 *
 * @param bulan - Month number (1â€“12).
 * @param tahun - 4-digit year.
 * @returns Array of StudentRecap rows created or updated.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function generateStudentRecaps(bulan: number, tahun: number): Promise<StudentRecap[]> {
  const envelope = await recapRequest<StudentRecap[]>('v1/recaps/students', {
    body: JSON.stringify({ bulan, tahun }),
    method: 'POST',
  });

  return envelope.data ?? [];
}

/**
 * Fetch the existing student recaps for a given period.
 * Calls GET /v1/recaps/students?bulan=&tahun=.
 *
 * @param bulan - Month number (1â€“12).
 * @param tahun - 4-digit year.
 * @returns Array of StudentRecap rows; empty array when none exist yet.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function listStudentRecaps(bulan: number, tahun: number): Promise<StudentRecap[]> {
  const envelope = await recapRequest<StudentRecap[]>(
    `v1/recaps/students?bulan=${bulan}&tahun=${tahun}`,
  );

  return envelope.data ?? [];
}

/**
 * Fetch per-day attendance logs for one student in a month.
 *
 * @param studentId - Student ID.
 * @param bulan - Month number (1â€“12).
 * @param tahun - 4-digit year.
 * @param scope - Class or subject whose dated sessions should be shown.
 * @returns Daily attendance records ordered by date.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function listStudentDailyAttendances(
  studentId: number,
  bulan: number,
  tahun: number,
  scope?: { classId?: number; classSubjectId?: number },
): Promise<StudentDailyAttendance[]> {
  const params = new URLSearchParams({ bulan: String(bulan), tahun: String(tahun) });
  if (scope?.classId !== undefined) {
    params.set('class_id', String(scope.classId));
  }
  if (scope?.classSubjectId !== undefined) {
    params.set('class_subject_id', String(scope.classSubjectId));
  }
  const envelope = await recapRequest<StudentDailyAttendance[]>(
    `v1/recaps/students/${studentId}/daily?${params}`,
  );
  return requireData(envelope);
}

/**
 * Lock (verify) one student recap row.
 * Calls POST /v1/recaps/students/:id/verify.
 *
 * @param id - ID of the StudentRecap to lock.
 * @param sourceRevision - Revision of the data reviewed by the user.
 * @returns The updated verification payload.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function verifyStudentRecap(
  id: number,
  sourceRevision: string,
): Promise<RecapVerification> {
  const envelope = await recapRequest<RecapVerification>(`v1/recaps/students/${id}/verify`, {
    body: JSON.stringify({ revision: sourceRevision }),
    method: 'POST',
  });

  return requireData(envelope);
}

/**
 * Generate (or refresh) staff attendance recaps for a given month and year.
 * Calls POST /v1/recaps/staff.
 *
 * @param bulan - Month number (1â€“12).
 * @param tahun - 4-digit year.
 * @returns Array of StaffRecap rows created or updated.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function generateStaffRecaps(bulan: number, tahun: number): Promise<StaffRecap[]> {
  const envelope = await recapRequest<StaffRecap[]>('v1/recaps/staff', {
    body: JSON.stringify({ bulan, tahun }),
    method: 'POST',
  });

  return envelope.data ?? [];
}

/**
 * Fetch the existing staff recaps for a given period.
 * Calls GET /v1/recaps/staff?bulan=&tahun=.
 *
 * @param bulan - Month number (1â€“12).
 * @param tahun - 4-digit year.
 * @returns Array of StaffRecap rows; empty array when none exist yet.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function listStaffRecaps(bulan: number, tahun: number): Promise<StaffRecap[]> {
  const envelope = await recapRequest<StaffRecap[]>(
    `v1/recaps/staff?bulan=${bulan}&tahun=${tahun}`,
  );

  return envelope.data ?? [];
}

/**
 * Lock (verify) one staff recap row.
 * Calls POST /v1/recaps/staff/:id/verify.
 *
 * @param id - ID of the StaffRecap to lock.
 * @param sourceRevision - Revision of the data reviewed by the user.
 * @returns The updated verification payload.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function verifyStaffRecap(
  id: number,
  sourceRevision: string,
): Promise<RecapVerification> {
  const envelope = await recapRequest<RecapVerification>(`v1/recaps/staff/${id}/verify`, {
    body: JSON.stringify({ revision: sourceRevision }),
    method: 'POST',
  });

  return requireData(envelope);
}

/**
 * Aggregate an array of StudentRecap rows into per-class summaries.
 * The backend sends per-student data; the "Per kelas" tab groups them on the frontend.
 * Uses scheduled sessions as the denominator, including sessions without a recorded status.
 *
 * @param students - Full list of student recap rows for the period.
 * @returns One ClassRecapSummary per unique class_id, sorted by class_name.
 */
export function toClassSummaries(students: StudentRecap[]): ClassRecapSummary[] {
  const map = new Map<number, ClassRecapSummary>();

  for (const s of students) {
    const existing = map.get(s.class_id);

    if (existing === undefined) {
      map.set(s.class_id, {
        class_id: s.class_id,
        class_name: s.class_name,
        student_count: 1,
        total_hadir: s.total_hadir,
        total_sakit: s.total_sakit,
        total_izin: s.total_izin,
        total_alpa: s.total_alpa,
        total_dijadwalkan: s.total_dijadwalkan,
        total_belum_tercatat: s.total_belum_tercatat,
        persentase_hadir: s.persentase_hadir,
      });
    } else {
      existing.student_count += 1;
      existing.total_hadir += s.total_hadir;
      existing.total_sakit += s.total_sakit;
      existing.total_izin += s.total_izin;
      existing.total_alpa += s.total_alpa;
      existing.total_dijadwalkan += s.total_dijadwalkan;
      existing.total_belum_tercatat += s.total_belum_tercatat;
    }
  }

  for (const summary of map.values()) {
    const scheduled = summary.total_dijadwalkan;
    summary.persentase_hadir = scheduled === 0 ? 0 : (summary.total_hadir / scheduled) * 100;
  }

  return [...map.values()].toSorted((a, b) => a.class_name.localeCompare(b.class_name));
}

/**
 * Fields needed to rewrite one student's row on a single day.
 */
export type CorrectDailyAttendanceInput = {
  sessionId: number;
  studentId: number;
  revision: number;
  status: StudentAttendanceStatus;
  keterangan: string | null;
};

/**
 * Correct one row of an existing attendance session using its reviewed revision.
 *
 * @param input - Session, student, reviewed row revision, and corrected status and note.
 * @returns The updated session id.
 * @throws {PresensiApiError} When the attendance write fails.
 */
export async function correctStudentDailyAttendance(
  input: CorrectDailyAttendanceInput,
): Promise<number> {
  await recordAttendances(input.sessionId, [
    {
      keterangan: input.keterangan,
      revision: input.revision,
      status: input.status,
      student_id: input.studentId,
    },
  ]);

  return input.sessionId;
}

type RecapSource = {
  session_id: number;
  tanggal: string;
  class_name: string;
  teacher_name: string;
  total_recorded: number;
};

/**
 * Read finalized daily attendance sessions for a school recap period.
 * @param month - Selected calendar month.
 * @param year - Selected calendar year.
 * @returns Session summaries visible to the signed-in recap manager.
 */
export async function listRecapSources(month: number, year: number): Promise<RecapSource[]> {
  const result = await recapRequest<RecapSource[]>(
    `v1/recaps/students/sources?bulan=${month}&tahun=${year}`,
  );
  return requireData(result);
}
