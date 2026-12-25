import { describe, expect, it } from 'vitest';
import {
  attendanceNotes,
  filterHomeroomStudents,
  schoolDate,
  semesterLabel,
  shortName,
  shortSpStatus,
  summarizeHomeroomRecaps,
  whatsappNumber,
} from '@/components/dashboard/guruDashboardData';
import type { HomeroomStudent } from '@/services/presensiApi';
import type { StudentRecap } from '@/types/recap';

function recap(overrides: Partial<StudentRecap>): StudentRecap {
  return {
    id: 0,
    student_id: 1,
    student_name: 'Aisyah',
    class_id: 20,
    class_name: '1A',
    bulan: 12,
    tahun: 2026,
    total_hadir: 0,
    total_sakit: 0,
    total_izin: 0,
    total_alpa: 0,
    total_dijadwalkan: 2,
    total_belum_tercatat: 1,
    persentase_hadir: 0,
    source_revision: 'x',
    status_kunci: 'draft',
    verified_by: null,
    created_at: '2026-12-24T00:00:00+07:00',
    ...overrides,
  };
}

const students: HomeroomStudent[] = [
  { id: 1, nama: 'Aisyah Puspita', nis: '1A11', nisn: '0101', class_id: 20, nama_kelas: '1A' },
  { id: 2, nama: 'Bagas Santoso', nis: '1A03', nisn: '0102', class_id: 20, nama_kelas: '1A' },
];

describe('guruDashboardData', () => {
  describe('school date formatting', () => {
    it('formats the date in the school time zone', () => {
      const date = schoolDate('Asia/Jakarta', new Date('2026-12-24T18:30:00Z'));
      expect(date).toMatchObject({ dateKey: '2026-12-25', day: 25, month: 12, year: 2026 });
      expect(date.label).toContain('Desember');
    });
  });

  describe('semester labels', () => {
    it('reads the semester word from the profile period', () => {
      expect(semesterLabel('2026/2027 ganjil')).toBe('Semester Ganjil');
      expect(semesterLabel('2026/2027 genap')).toBe('Semester Genap');
      expect(semesterLabel()).toBe('Semester Aktif');
    });
  });

  describe('recap totals', () => {
    it('totals attendance and counts incomplete students', () => {
      const totals = summarizeHomeroomRecaps([
        recap({ student_id: 1, total_hadir: 1, total_izin: 1, total_belum_tercatat: 0 }),
        recap({ student_id: 2, total_sakit: 1, total_dijadwalkan: 2, total_belum_tercatat: 2 }),
      ]);
      expect(totals).toMatchObject({
        scheduled: 4,
        hadir: 1,
        izin: 1,
        sakit: 1,
        belum: 2,
        incompleteStudents: 1,
        rate: 25,
      });
    });

    it('returns zero rate without scheduled sessions', () => {
      expect(summarizeHomeroomRecaps([]).rate).toBe(0);
    });
  });

  describe('attendance notes', () => {
    it('lists sick and permitted students up to the limit', () => {
      const notes = attendanceNotes(
        [
          recap({ student_name: 'Aisyah Puspita', total_sakit: 1 }),
          recap({ student_name: 'Bagas Santoso', total_izin: 2 }),
          recap({ student_name: 'Citra', total_sakit: 1 }),
        ],
        2,
      );
      expect(notes).toStrictEqual(['Aisyah Puspita (Sakit)', 'Bagas Santoso (Izin)']);
    });
  });

  describe('SP status labels', () => {
    it('maps backend status sentences to short labels', () => {
      expect(shortSpStatus('SP1 (Surat Peringatan 1)')).toBe('SP1');
      expect(shortSpStatus('Panggilan Orang Tua')).toBe('Panggilan Ortu');
      expect(shortSpStatus('Peringatan Lisan / Pembinaan Wali Kelas')).toBe('Peringatan Lisan');
      expect(shortSpStatus('Aman')).toBe('Aman');
      expect(shortSpStatus(null)).toBe('Aman');
    });
  });

  describe('student filtering', () => {
    it('matches name or NIS and the completeness filter', () => {
      const recaps = [
        recap({ student_id: 1, total_belum_tercatat: 0 }),
        recap({ student_id: 2, total_belum_tercatat: 2, total_alpa: 1 }),
      ];
      expect(
        filterHomeroomStudents({ students, recaps, query: '1a03', filter: 'all' }).map(
          (student) => student.id,
        ),
      ).toStrictEqual([2]);
      expect(
        filterHomeroomStudents({ students, recaps, query: '', filter: 'incomplete' }).map(
          (student) => student.id,
        ),
      ).toStrictEqual([2]);
      expect(
        filterHomeroomStudents({ students, recaps, query: '', filter: 'alpa' }).map(
          (student) => student.id,
        ),
      ).toStrictEqual([2]);
    });
  });

  describe('whatsapp phone normalization', () => {
    it('normalizes local and international numbers', () => {
      expect(whatsappNumber('0812-0100')).toBe('628120100');
      expect(whatsappNumber('628120100')).toBe('628120100');
      expect(whatsappNumber('')).toBeNull();
      expect(whatsappNumber(null)).toBeNull();
    });
  });

  describe('short display names', () => {
    it('keeps the first two words', () => {
      expect(shortName('Aisyah Puspita Maharani')).toBe('Aisyah Puspita');
    });
  });
});
