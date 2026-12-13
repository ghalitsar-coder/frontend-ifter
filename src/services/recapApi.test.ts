import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  correctStudentDailyAttendance,
  listStudentDailyAttendances,
  toClassSummaries,
  verifyStaffRecap,
  verifyStudentRecap,
} from '@/services/recapApi';
import type { StudentRecap } from '@/types/recap';

function makeStudentRecap(
  overrides: Partial<StudentRecap> & { class_id: number; class_name: string },
): StudentRecap {
  return {
    id: 1,
    student_id: 1,
    student_name: 'Andi Susanto',
    bulan: 9,
    tahun: 2026,
    total_hadir: 20,
    total_sakit: 1,
    total_izin: 0,
    total_alpa: 0,
    total_belum_tercatat: 0,
    total_dijadwalkan: 21,
    persentase_hadir: 95,
    source_revision: 'a'.repeat(64),
    status_kunci: 'draft',
    verified_by: null,
    created_at: '2026-09-01T00:00:00Z',
    ...overrides,
  };
}

describe(toClassSummaries, () => {
  it('returns an empty array for an empty input', () => {
    expect(toClassSummaries([])).toStrictEqual([]);
  });

  it('groups a single student into one class summary', () => {
    const summaries = toClassSummaries([makeStudentRecap({ class_id: 1, class_name: '1A' })]);

    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toMatchObject({
      class_id: 1,
      class_name: '1A',
      student_count: 1,
      total_hadir: 20,
      total_sakit: 1,
      total_izin: 0,
      total_alpa: 0,
    });
    expect(summaries[0]?.persentase_hadir).toBeCloseTo(95.24);
  });

  it('sums attendance totals for multiple students in the same class', () => {
    const summaries = toClassSummaries([
      makeStudentRecap({
        class_id: 2,
        class_name: '2B',
        total_hadir: 18,
        total_alpa: 2,
      }),
      makeStudentRecap({
        id: 2,
        student_id: 2,
        class_id: 2,
        class_name: '2B',
        total_hadir: 20,
        total_sakit: 0,
      }),
    ]);

    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toMatchObject({
      student_count: 2,
      total_hadir: 38,
      total_sakit: 1,
      total_alpa: 2,
    });
    expect(summaries[0]?.persentase_hadir).toBeCloseTo(90.48);
  });

  it('produces one summary per distinct class_id', () => {
    const summaries = toClassSummaries([
      makeStudentRecap({ class_id: 1, class_name: '1A' }),
      makeStudentRecap({ id: 2, student_id: 2, class_id: 2, class_name: '2A' }),
    ]);

    expect(summaries).toHaveLength(2);
    expect(summaries.map((summary) => summary.class_id)).toStrictEqual([1, 2]);
  });

  it('sorts summaries alphabetically by class_name', () => {
    const summaries = toClassSummaries([
      makeStudentRecap({ class_id: 2, class_name: '2B' }),
      makeStudentRecap({ id: 2, student_id: 2, class_id: 1, class_name: '1A' }),
    ]);

    expect(summaries.map((summary) => summary.class_name)).toStrictEqual(['1A', '2B']);
  });

  it('uses all scheduled sessions and preserves missing attendance separately', () => {
    const summaries = toClassSummaries([
      makeStudentRecap({
        class_id: 1,
        class_name: '1A',
        total_hadir: 1,
        total_sakit: 0,
        total_izin: 0,
        total_alpa: 0,
        total_dijadwalkan: 3,
        total_belum_tercatat: 2,
      }),
      makeStudentRecap({
        id: 2,
        student_id: 2,
        class_id: 1,
        class_name: '1A',
        total_hadir: 1,
        total_sakit: 0,
        total_izin: 0,
        total_alpa: 8,
        total_dijadwalkan: 9,
      }),
    ]);

    expect(summaries[0]).toMatchObject({
      total_dijadwalkan: 12,
      total_belum_tercatat: 2,
      total_alpa: 8,
    });
    expect(summaries[0]?.persentase_hadir).toBeCloseTo(16.67);
  });

  it('returns zero when a class has no recorded attendance sessions', () => {
    const summaries = toClassSummaries([
      makeStudentRecap({
        class_id: 1,
        class_name: '1A',
        total_hadir: 0,
        total_sakit: 0,
        total_izin: 0,
        total_alpa: 0,
        total_dijadwalkan: 0,
      }),
    ]);

    expect(summaries[0]?.persentase_hadir).toBe(0);
  });
});

describe('Recap requests', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['students', verifyStudentRecap],
    ['staff', verifyStaffRecap],
  ] as const)('sends the reviewed revision when verifying %s', async (kind, verify) => {
    const response = { id: 12, status_kunci: 'dikunci', verified_by: 2 };
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(Response.json({ data: response }));
    vi.stubGlobal('fetch', fetch);
    const revision = 'e'.repeat(64);

    await expect(verify(12, revision)).resolves.toStrictEqual(response);
    expect(fetch).toHaveBeenCalledWith(
      `/api/backend/v1/recaps/${kind}/12/verify`,
      expect.objectContaining({ body: JSON.stringify({ revision }), method: 'POST' }),
    );
  });

  it('requests the exact class for a student with daily attendance', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ data: [] }));
    vi.stubGlobal('fetch', fetch);

    await expect(
      listStudentDailyAttendances(12, 3, 2026, { classId: 8, classSubjectId: 5 }),
    ).resolves.toStrictEqual([]);
    expect(fetch).toHaveBeenCalledWith(
      '/api/backend/v1/recaps/students/12/daily?bulan=3&tahun=2026&class_id=8&class_subject_id=5',
      expect.anything(),
    );
  });

  it('corrects the reviewed session with the displayed row revision', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(Response.json({ data: { session: {}, attendances: [] } }));
    vi.stubGlobal('fetch', fetch);

    await expect(
      correctStudentDailyAttendance({
        sessionId: 91,
        studentId: 17,
        revision: 4,
        status: 'izin',
        keterangan: 'Surat izin',
      }),
    ).resolves.toBe(91);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      '/api/backend/v1/attendance-sessions/91/attendances',
      expect.objectContaining({
        body: JSON.stringify({
          attendances: [{ keterangan: 'Surat izin', revision: 4, status: 'izin', student_id: 17 }],
        }),
        method: 'PUT',
      }),
    );
  });
});
