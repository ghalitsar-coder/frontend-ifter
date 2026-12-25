import type { PresensiStatus, PresensiStudent } from '@/types/presensi';

/**
 * Response wrapper the backend sends for every endpoint.
 */
export type Envelope<T> = {
  data?: T;
  error?: { code: string; message: string; request_id?: string };
  meta?: { request_id?: string };
};

/**
 * Class of the active academic year, from GET /v1/classes.
 */
export type ClassRecord = {
  id: number;
  nama_kelas: string;
  tingkat: number;
  wali_kelas: string | null;
};

/**
 * Attendance session, from POST /v1/attendance-sessions.
 */
export type Session = {
  id: number;
  class_id: number;
  class_subject_id: number | null;
  recorded_by: number;
  tanggal: string;
  is_locked: boolean;
  created_at: string;
};

/**
 * One roster row of a session; `status` and `keterangan` are null until recorded.
 */
export type SessionAttendance = {
  approved_letter?: 'izin' | 'sakit';
  student_id: number;
  nis: string | null;
  nama: string;
  status: Exclude<PresensiStatus, 'none'> | null;
  keterangan: string | null;
  revision: number;
};

/**
 * Session with its active roster, from GET /v1/attendance-sessions/:id.
 */
export type SessionDetail = {
  session: Session;
  attendances: SessionAttendance[];
};

/**
 * Body of POST /v1/attendance-sessions.
 */
export type CreateSessionInput = {
  class_id: number;
  class_subject_id?: number | null;
  tanggal: string;
};

/**
 * One row of the PUT /v1/attendance-sessions/:id/attendances body.
 */
export type AttendanceInput = {
  student_id: number;
  status: Exclude<PresensiStatus, 'none'>;
  keterangan: string | null;
  revision: number;
};

/** Pending changes keyed by student ID. */
export type AttendanceDraft = Record<string, AttendanceInput>;

/**
 * Signed-in staff account as the browser sees it.
 */
export type AuthSession = {
  user_id: number;
  username: string;
  nama: string;
  roles: string[];
};

/**
 * Payload of POST /v1/auth/login; the token stays server-side in the cookie.
 */
export type LoginResult = AuthSession & {
  token: string;
  expires_at: string;
};

/** Staff QR attendance session created by the TU operator. */
export type StaffQrSession = {
  id: number;
  tanggal: string;
  tipe_sesi: 'masuk' | 'pulang';
  jam_buka: string;
  jam_tutup: string;
  batas_terlambat?: string | null;
  rotasi_detik: number;
  status: string;
  created_at: string;
};

/** Short-lived QR code returned for an active staff session. */
export type StaffQrCode = {
  session_id: number;
  payload: string;
  image_png: string;
  valid_until: string;
};

/** Result recorded by POST /v1/staff/attendance/scan. */
export type StaffQrScanResult = {
  staff_id: number;
  tipe_sesi: 'masuk' | 'pulang';
  tanggal: string;
  status: 'hadir' | 'terlambat' | 'pulang';
  waktu_scan: string;
  time_zone: string;
};

export type CreateStaffQrSessionInput = {
  tanggal: string;
  tipe_sesi: 'masuk' | 'pulang';
  jam_buka: string;
  jam_tutup: string;
  batas_terlambat?: string;
  rotasi_detik: number;
};

/**
 * Backend failure that carries the machine-readable code instead of a prose message,
 * so the screen can translate `code` and react to `status`.
 */
export class PresensiApiError extends Error {
  /** Backend error code, for example `invalid_credentials`, `locked` or `unauthorized`. */
  readonly code: string;
  /** HTTP status of the failed call; 401 means the session cookie is gone. */
  readonly status: number;

  /**
   * Build a translatable backend failure.
   *
   * @param details - Code, message and status of the failed call.
   */
  constructor(details: { code: string; message: string; status: number }) {
    super(details.message);
    this.name = 'PresensiApiError';
    this.code = details.code;
    this.status = details.status;
  }
}

/** Daily attendance status stored for one staff member. */
export type StaffAttendanceStatus = 'hadir' | 'terlambat' | 'izin' | 'sakit' | 'alpa';

/** One daily staff attendance record from the personal history endpoint. */
export type StaffAttendanceRecord = {
  tanggal: string;
  status: StaffAttendanceStatus;
  metode: 'qr' | 'manual';
  keterangan: string | null;
  jam_masuk: string | null;
  jam_pulang: string | null;
};

export type DailyStaffAttendance = {
  staff_id: number;
  nama: string;
  revision: number;
  inactive?: boolean;
  period_locked: boolean;
  attendance: StaffAttendanceRecord | null;
};

export type StaffAttendanceDay = {
  tanggal: string;
  today: string;
  time_zone: string;
  staff: DailyStaffAttendance[];
};

/** Personal monthly staff attendance history, from GET /v1/staff/attendance/me. */
export type PersonalStaffHistory = {
  bulan: number;
  tahun: number;
  time_zone: string;
  records: StaffAttendanceRecord[];
};

/**
 * Call the Go backend through the /api/backend passthrough.
 *
 * @param path - Backend path without the host, for example `v1/classes`.
 * @param init - Request options carrying the JSON body.
 * @returns The parsed envelope, whose `data` can be absent.
 * @throws {PresensiApiError} When the backend reports an error.
 */
async function requestEnvelope<T>(path: string, init?: RequestInit): Promise<Envelope<T>> {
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
      message: `backend request ${path} failed`,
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

export async function getStaffAttendanceDay(date: string): Promise<StaffAttendanceDay> {
  const query = date ? `?${new URLSearchParams({ tanggal: date })}` : '';
  return requireData(
    await requestEnvelope<StaffAttendanceDay>(`v1/staff/attendance/daily${query}`),
  );
}

export async function saveStaffAttendance(
  staffID: number,
  input: { tanggal: string; status: string; keterangan: string; revision: number },
): Promise<DailyStaffAttendance> {
  return requireData(
    await requestEnvelope<DailyStaffAttendance>(`v1/staff/attendance/daily/${staffID}`, {
      body: JSON.stringify(input),
      method: 'PUT',
    }),
  );
}

export async function getPersonalStaffAttendance(period: string): Promise<PersonalStaffHistory> {
  const [year = '', month = ''] = period.split('-');
  const query = period ? `?${new URLSearchParams({ bulan: month, tahun: year })}` : '';
  return requireData(await requestEnvelope<PersonalStaffHistory>(`v1/staff/attendance/me${query}`));
}

/**
 * List the classes of the active academic year.
 *
 * @param assignedOnly - Restricts results to classes assigned to the account.
 * @returns Every active class, ordered by tingkat then nama_kelas.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function getClasses(assignedOnly = false): Promise<ClassRecord[]> {
  const envelope = await requestEnvelope<ClassRecord[]>(
    assignedOnly ? 'v1/classes?scope=assigned' : 'v1/classes',
  );

  return requireData(envelope);
}

/**
 * Open an attendance session for one class and date.
 *
 * @param input - Class, optional class subject and tanggal as YYYY-MM-DD.
 * @returns The created session.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function createSession(input: CreateSessionInput): Promise<Session> {
  const envelope = await requestEnvelope<Session>('v1/attendance-sessions', {
    body: JSON.stringify(input),
    method: 'POST',
  });

  return requireData(envelope);
}

/**
 * Load a session with its captured roster and the saved statuses.
 *
 * @param sessionId - Backend session id.
 * @returns Session detail.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function getSession(sessionId: number): Promise<SessionDetail> {
  const envelope = await requestEnvelope<SessionDetail>(`v1/attendance-sessions/${sessionId}`);

  return requireData(envelope);
}

/**
 * Save the statuses of a session and get the refreshed roster back.
 *
 * @param sessionId - Backend session id.
 * @param attendances - Changed rows with their expected revision.
 * @returns Session detail with the saved statuses.
 * @throws {PresensiApiError} When the backend call fails.
 */
export async function recordAttendances(
  sessionId: number,
  attendances: AttendanceInput[],
): Promise<SessionDetail> {
  const envelope = await requestEnvelope<SessionDetail>(
    `v1/attendance-sessions/${sessionId}/attendances`,
    { body: JSON.stringify({ attendances }), method: 'PUT' },
  );

  return requireData(envelope);
}

/**
 * Finalize a complete attendance session.
 *
 * @param sessionId - Backend session ID.
 * @returns The locked session.
 */
export async function lockAttendanceSession(sessionId: number): Promise<Session> {
  return requireData(
    await requestEnvelope<Session>(`v1/attendance-sessions/${sessionId}/lock`, {
      method: 'POST',
    }),
  );
}

/**
 * Load the school's active or next scheduled staff QR session.
 *
 * @returns The open session, or null when every session has ended.
 */
export async function getActiveStaffQrSession(): Promise<StaffQrSession | null> {
  return requireData(await requestEnvelope<StaffQrSession | null>('v1/staff/qr-sessions/active'));
}

/**
 * Read the school's time zone for QR dates and form labels.
 *
 * @returns The configured IANA zone.
 */
export async function getStaffQrTimeZone(): Promise<string> {
  const result = requireData(
    await requestEnvelope<{ time_zone: string }>('v1/staff/qr-sessions/time-zone'),
  );
  return result.time_zone;
}

/**
 * Create a TU managed QR session for staff check-in or check-out.
 *
 * @param input - Attendance date, session type and time window.
 * @returns The created staff QR session.
 */
export async function createStaffQrSession(
  input: CreateStaffQrSessionInput,
): Promise<StaffQrSession> {
  return requireData(
    await requestEnvelope<StaffQrSession>('v1/staff/qr-sessions', {
      body: JSON.stringify(input),
      method: 'POST',
    }),
  );
}

/**
 * Fetch the current rotating QR image for a staff session.
 *
 * @param sessionId - Backend staff QR session id.
 * @returns The current payload and QR image.
 */
export async function getStaffQrCode(sessionId: number): Promise<StaffQrCode> {
  return requireData(await requestEnvelope<StaffQrCode>(`v1/staff/qr-sessions/${sessionId}/code`));
}

/**
 * Close an active staff QR session.
 *
 * @param sessionId - Backend staff QR session id.
 * @returns Nothing when the session is closed.
 */
export async function closeStaffQrSession(sessionId: number): Promise<void> {
  await requestEnvelope<{ id: number; status: string }>(`v1/staff/qr-sessions/${sessionId}/close`, {
    method: 'POST',
  });
}

/**
 * Record staff attendance from the signed QR payload.
 *
 * @param payload - Signed QR value read by the scanner.
 * @returns The backend attendance record.
 */
export async function scanStaffQr(payload: string): Promise<StaffQrScanResult> {
  return requireData(
    await requestEnvelope<StaffQrScanResult>('v1/staff/attendance/scan', {
      body: JSON.stringify({ payload }),
      method: 'POST',
    }),
  );
}

/**
 * Query key of the sign-in check, shared by the gate, the sign-out button and every 401 bounce.
 */
export const AUTH_QUERY_KEY = ['presensi', 'auth'] as const;

/**
 * Check whether the backend accepts this browser's session.
 *
 * @returns True when the backend accepts the session.
 */
export async function getAuthStatus(): Promise<boolean> {
  const response = await fetch('/api/auth/session');
  if (!response.ok) {
    throw new PresensiApiError({
      code: 'auth_unavailable',
      message: 'session service unavailable',
      status: response.status,
    });
  }
  const payload: { authenticated: boolean } = await response.json();

  return payload.authenticated;
}

/**
 * Sign in through the Next session route, which stores the JWT in the httpOnly cookie.
 *
 * @param credentials - Username and password as typed by the teacher.
 * @returns The signed-in staff account.
 * @throws {PresensiApiError} When the backend refuses the credentials or is unreachable.
 */
export async function signIn(credentials: {
  password: string;
  username: string;
}): Promise<AuthSession> {
  const response = await fetch('/api/auth/session', {
    body: JSON.stringify(credentials),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });
  const payload: AuthSession & { code?: string; message?: string } = await response.json();

  if (!response.ok) {
    throw new PresensiApiError({
      code: payload.code ?? 'internal_error',
      message: payload.message ?? 'login failed',
      status: response.status,
    });
  }

  return payload;
}

/**
 * Revoke the current access token and forget the session cookie.
 */
export async function signOut(): Promise<void> {
  const response = await fetch('/api/auth/session', { method: 'DELETE' });
  if (!response.ok) {
    throw new PresensiApiError({
      code: 'auth_unavailable',
      message: 'session could not be revoked',
      status: response.status,
    });
  }
}

/**
 * Track a changed row using the revision seen when the edit began.
 *
 * @param input - Pending changes, displayed row, and selected status.
 * @returns Pending changes, excluding rows that match the server.
 */
export function withAttendanceEdit(input: {
  draft: AttendanceDraft;
  row: SessionAttendance;
  status: AttendanceInput['status'];
}): AttendanceDraft {
  const studentId = String(input.row.student_id);
  const previous = input.draft[studentId];
  if (input.status === input.row.status) {
    return Object.fromEntries(Object.entries(input.draft).filter(([id]) => id !== studentId));
  }

  return {
    ...input.draft,
    [studentId]: {
      keterangan: previous === undefined ? input.row.keterangan : previous.keterangan,
      revision: previous?.revision ?? input.row.revision,
      status: input.status,
      student_id: input.row.student_id,
    },
  };
}

/**
 * Update the absence note of a row, keeping the revision seen when the edit began.
 *
 * @param input - Pending changes, displayed row, note text, and optional status override.
 * @returns Pending changes including the note edit.
 */
export function withAttendanceNote(input: {
  draft: AttendanceDraft;
  row: SessionAttendance;
  note: string;
  status?: AttendanceInput['status'];
}): AttendanceDraft {
  const studentId = String(input.row.student_id);
  const previous = input.draft[studentId];
  const status = input.status ?? previous?.status ?? input.row.status;
  if (status === null) {
    return input.draft;
  }

  const trimmed = input.note.trim();
  const keterangan = trimmed === '' ? null : trimmed;
  if (
    previous === undefined &&
    status === input.row.status &&
    keterangan === input.row.keterangan
  ) {
    return input.draft;
  }

  return {
    ...input.draft,
    [studentId]: {
      keterangan,
      revision: previous?.revision ?? input.row.revision,
      status,
      student_id: input.row.student_id,
    },
  };
}

/**
 * First letters of the two first words of a name, the avatar label of the Stitch roster row.
 *
 * @param name - Full student name from the backend.
 * @returns One or two upper-case letters.
 */
function toInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

/**
 * Convert one backend roster row into the row the Attendly screen renders. The backend sends
 * `nis` where the screen shows `nisn`, `keterangan` becomes the row note, a null status means the
 * student is not recorded yet, and `student_id` becomes the row id so a save sends it back
 * unchanged. An approved letter covering the session date marks the row as carrying a document.
 *
 * @param attendance - Row of `SessionDetail.attendances`.
 * @returns Roster row in the same order as the backend sent it.
 */
export function toPresensiStudent(attendance: SessionAttendance): PresensiStudent {
  return {
    id: String(attendance.student_id),
    initials: toInitials(attendance.nama),
    name: attendance.nama,
    nisn: attendance.nis ?? '',
    ...(attendance.approved_letter && {
      approvedLetter: attendance.approved_letter,
      hasDocument: true,
    }),
    note: attendance.keterangan ?? undefined,
    status: attendance.status ?? 'none',
  };
}

export type LetterCategory = 'izin' | 'sakit';

export type LetterRecord = {
  id: number;
  student_id: number;
  student_name: string;
  class_id: number;
  class_name: string;
  category: LetterCategory;
  starts_on: string;
  ends_on: string;
  note: string;
  filename: string;
  document_size: number;
  status: 'pending' | 'approved' | 'rejected';
  decided_at: string | null;
  decision_reason: string | null;
  created_at: string;
};

export type LetterPage = {
  items: LetterRecord[];
  next_before_id: number | null;
};

export type LetterDocument = {
  filename: string;
  mime_type: string;
  content: string;
};

export type LetterStudent = {
  student_id: number;
  class_id: number;
  nama: string;
  nama_kelas: string;
};

export type LetterSubmission = {
  class_id: number;
  student_id: number;
  request_id: string;
  category: LetterCategory;
  starts_on: string;
  ends_on: string;
  note: string;
  filename: string;
  document: string;
};

/**
 * List the homeroom students of the signed-in teacher.
 *
 * @returns Students whose class the teacher supervises.
 */
export async function getLetterStudents(): Promise<LetterStudent[]> {
  return requireData(await requestEnvelope<LetterStudent[]>('v1/letters/students'));
}

/**
 * List letters visible to the signed-in teacher by status.
 *
 * @param status - Letter decision status.
 * @param before - Last id of the previous page.
 * @returns One page of letter records.
 */
export async function getLetters(
  status: LetterRecord['status'] = 'approved',
  before?: number,
): Promise<LetterPage> {
  const query = new URLSearchParams({ status });
  if (before !== undefined) {
    query.set('before', String(before));
  }
  return requireData(await requestEnvelope<LetterPage>(`v1/letters?${query}`));
}

/**
 * Read every approved letter visible to the signed-in teacher.
 *
 * @returns Approved letter records, newest first.
 */
export async function getApprovedLetters(): Promise<LetterRecord[]> {
  const items: LetterRecord[] = [];
  let before: number | undefined;
  for (;;) {
    // eslint-disable-next-line no-await-in-loop -- the cursor of the next page comes from this response
    const page = await getLetters('approved', before);
    items.push(...page.items);
    if (page.next_before_id === null) {
      return items;
    }
    before = page.next_before_id;
  }
}

/**
 * Read one stored letter document.
 *
 * @param id - Letter id.
 * @returns Filename, MIME type, and base64 content.
 */
export async function getLetterDocument(id: number): Promise<LetterDocument> {
  return requireData(await requestEnvelope<LetterDocument>(`v1/letters/${id}/document`));
}

/**
 * Upload an absence letter for a homeroom student.
 *
 * @param input - Letter metadata and base64 document.
 * @param signal - Optional abort signal for the browser request.
 * @returns The saved approved letter record.
 */
export async function submitLetter(
  input: LetterSubmission,
  signal?: AbortSignal,
): Promise<LetterRecord> {
  return requireData(
    await requestEnvelope<LetterRecord>('v1/letters', {
      body: JSON.stringify(input),
      method: 'POST',
      signal,
    }),
  );
}

export type HomeroomStudent = {
  id: number;
  nama: string;
  nis: string | null;
  nisn: string | null;
  class_id: number;
  nama_kelas: string;
};

export async function getHomeroomStudents() {
  return requireData(await requestEnvelope<HomeroomStudent[]>('v1/homeroom/students'));
}
