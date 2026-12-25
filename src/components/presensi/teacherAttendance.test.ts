import { describe, expect, it } from 'vitest';
import {
  sortTeacherHistory,
  summarizeTeacherAttendance,
  teacherClock,
  teacherDateKey,
  teacherGreeting,
  teacherMonthLabel,
  teacherPeriodKey,
  teacherRecordDate,
  teacherScanClock,
  teacherTime,
  teacherTodayRecord,
} from '@/components/presensi/teacherAttendance';
import type { StaffAttendanceRecord } from '@/services/presensiApi';

function record(
  values: Partial<StaffAttendanceRecord> & Pick<StaffAttendanceRecord, 'tanggal'>,
): StaffAttendanceRecord {
  return {
    jam_masuk: '2026-11-18T06:48:00+07:00',
    jam_pulang: '2026-11-18T15:30:00+07:00',
    keterangan: null,
    metode: 'qr',
    status: 'hadir',
    ...values,
  };
}

describe('teacherAttendance', () => {
  describe('school date helpers', () => {
    it('reads date, period and greeting in the school time zone', () => {
      const now = new Date('2026-11-18T18:30:00Z');
      expect(teacherDateKey('Asia/Jakarta', now)).toBe('2026-11-19');
      expect(teacherPeriodKey('Asia/Jakarta', now)).toBe('2026-11');
      expect(teacherGreeting('Asia/Jakarta', now)).toBe('morning');
      expect(teacherGreeting('Asia/Jakarta', new Date('2026-11-18T10:00:00Z'))).toBe('evening');
    });

    it('formats the live clock and month label for the hero and summary', () => {
      const clock = teacherClock(new Date('2026-11-18T08:35:10Z'), 'Asia/Jakarta');
      expect(clock.time).toBe('15:35:10');
      expect(clock.zone).toBe('WIB');
      expect(teacherMonthLabel(11, 2026)).toContain('November 2026');
    });

    it('formats attendance dates and timestamps', () => {
      expect(teacherRecordDate('2026-11-18')).toContain('18 Nov 2026');
      expect(teacherTime('2026-11-18T06:48:00+07:00', 'Asia/Jakarta')).toBe('06.48 WIB');
      expect(teacherTime(null, 'Asia/Jakarta')).toBeNull();
    });
  });

  describe('attendance summary', () => {
    const records = [
      record({ tanggal: '2026-11-17' }),
      record({ tanggal: '2026-11-18', jam_pulang: null, status: 'terlambat' }),
      record({
        jam_masuk: null,
        jam_pulang: null,
        status: 'sakit',
        tanggal: '2026-11-19',
      }),
      record({
        jam_masuk: null,
        jam_pulang: null,
        status: 'alpa',
        tanggal: '2026-11-20',
      }),
    ];

    it('counts present, late, leave and absent days', () => {
      expect(summarizeTeacherAttendance(records)).toStrictEqual({
        absent: 1,
        late: 1,
        leave: 1,
        present: 2,
        rate: 50,
        total: 4,
      });
    });

    it('returns a zero rate for an empty month', () => {
      expect(summarizeTeacherAttendance([])).toMatchObject({ rate: 0, total: 0 });
    });
  });

  describe('today and history selection', () => {
    it('finds today and orders the newest record first', () => {
      const records = [
        record({ tanggal: '2026-11-17' }),
        record({ tanggal: '2026-11-19' }),
        record({ tanggal: '2026-11-18' }),
      ];
      expect(teacherTodayRecord(records, '2026-11-18')?.tanggal).toBe('2026-11-18');
      expect(teacherTodayRecord(records, '2026-11-20')).toBeUndefined();
      expect(sortTeacherHistory(records).map((item) => item.tanggal)).toStrictEqual([
        '2026-11-19',
        '2026-11-18',
        '2026-11-17',
      ]);
    });

    it('formats a scan clock from its backend time zone', () => {
      expect(
        teacherScanClock({
          staff_id: 1,
          status: 'terlambat',
          tanggal: '2026-11-18',
          tipe_sesi: 'masuk',
          waktu_scan: '2026-11-18T07:30:00+07:00',
          time_zone: 'Asia/Jakarta',
        }),
      ).toBe('07.30 WIB');
    });
  });
});
