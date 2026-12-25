import { describe, expect, it } from 'vitest';
import { toPresensiStudent, withAttendanceEdit, withAttendanceNote } from '@/services/presensiApi';
import type { SessionAttendance } from '@/services/presensiApi';

function attendanceRow(overrides: Partial<SessionAttendance>): SessionAttendance {
  return {
    keterangan: null,
    nama: 'Budi Santoso',
    nis: '00829107',
    revision: 1,
    status: 'hadir',
    student_id: 7,
    ...overrides,
  };
}

describe('Presensi roster mapper', () => {
  it('maps a recorded row onto the roster shape', () => {
    expect(toPresensiStudent(attendanceRow({}))).toStrictEqual({
      id: '7',
      initials: 'BS',
      name: 'Budi Santoso',
      nisn: '00829107',
      note: undefined,
      status: 'hadir',
    });
  });

  it('marks a row without a saved status as unrecorded', () => {
    expect(toPresensiStudent(attendanceRow({ status: null })).status).toBe('none');
  });

  it('carries keterangan into the row note', () => {
    const row = toPresensiStudent(attendanceRow({ keterangan: 'Surat dokter', status: 'sakit' }));

    expect(row.note).toBe('Surat dokter');
    expect(row.status).toBe('sakit');
  });

  it('takes initials from the first two words of the name', () => {
    expect(toPresensiStudent(attendanceRow({ nama: 'Intan Permata Sari' })).initials).toBe('IP');
    expect(toPresensiStudent(attendanceRow({ nama: 'budi' })).initials).toBe('B');
  });

  it('leaves nisn empty when the student has no nis', () => {
    expect(toPresensiStudent(attendanceRow({ nis: null })).nisn).toBe('');
  });

  it('round-trips student_id through the row id', () => {
    const row = toPresensiStudent(attendanceRow({ student_id: 1204 }));

    expect(Number(row.id)).toBe(1204);
    expect(row.id).toBe('1204');
  });

  it('leaves the fields the backend cannot source unset', () => {
    const row = toPresensiStudent(attendanceRow({ keterangan: null }));

    expect([row.hasDocument, row.note]).toStrictEqual([undefined, undefined]);
  });

  it('marks a row with an approved letter as carrying a document', () => {
    const row = toPresensiStudent(attendanceRow({ approved_letter: 'sakit', status: 'sakit' }));

    expect(row.approvedLetter).toBe('sakit');
    expect(row.hasDocument).toBe(true);
  });
});

describe('Presensi save payload', () => {
  it('keeps only changed rows using the displayed revision', () => {
    const row = attendanceRow({ keterangan: 'Surat dokter', revision: 4 });
    const draft = withAttendanceEdit({ draft: {}, row, status: 'sakit' });
    const sameStatus = withAttendanceEdit({
      draft,
      row: attendanceRow({ student_id: 8 }),
      status: 'hadir',
    });

    expect(Object.values(sameStatus)).toStrictEqual([
      { keterangan: 'Surat dokter', revision: 4, status: 'sakit', student_id: 7 },
    ]);
  });

  it('preserves the first revision until the pending change is discarded', () => {
    const row = attendanceRow({ revision: 0, status: null });
    const draft = withAttendanceEdit({ draft: {}, row, status: 'sakit' });
    const updated = withAttendanceEdit({
      draft,
      row: { ...row, revision: 1, status: 'hadir' },
      status: 'izin',
    });

    expect(updated['7']?.revision).toBe(0);
    expect(
      withAttendanceEdit({ draft, row: { ...row, status: 'hadir' }, status: 'hadir' }),
    ).toStrictEqual({});
  });
});

describe('Presensi absence note draft', () => {
  it('adds a note to a recorded row with its current revision', () => {
    const row = attendanceRow({ keterangan: 'Surat dokter', revision: 4, status: 'sakit' });
    const draft = withAttendanceNote({ draft: {}, note: 'Kontrol pagi', row });

    expect(draft['7']).toStrictEqual({
      keterangan: 'Kontrol pagi',
      revision: 4,
      status: 'sakit',
      student_id: 7,
    });
  });

  it('keeps a pending status override when the note is saved', () => {
    const row = attendanceRow({ revision: 0, status: null });
    const pending = withAttendanceEdit({ draft: {}, row, status: 'alpa' });
    const draft = withAttendanceNote({ draft: pending, note: 'Tanpa konfirmasi', row });

    expect(draft['7']).toStrictEqual({
      keterangan: 'Tanpa konfirmasi',
      revision: 0,
      status: 'alpa',
      student_id: 7,
    });
  });

  it('ignores a note on a row with no status', () => {
    const row = attendanceRow({ status: null });

    expect(withAttendanceNote({ draft: {}, note: 'Catatan', row })).toStrictEqual({});
  });

  it('stores an empty note as null', () => {
    const row = attendanceRow({ keterangan: 'Surat dokter', status: 'sakit' });
    const draft = withAttendanceNote({ draft: {}, note: '   ', row });

    expect(draft['7']?.keterangan).toBeNull();
  });
});
