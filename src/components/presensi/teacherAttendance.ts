import type { StaffAttendanceRecord, StaffQrScanResult } from '@/services/presensiApi';

export type TeacherGreeting = 'morning' | 'afternoon' | 'evening' | 'night';

export type TeacherAttendanceSummary = {
  total: number;
  present: number;
  late: number;
  leave: number;
  absent: number;
  rate: number;
};

/**
 * Read the current calendar date in the school's time zone.
 *
 * @param timeZone - IANA time zone from the dashboard profile.
 * @param now - Clock instant to format.
 * @returns ISO date key as YYYY-MM-DD in the school zone.
 */
export function teacherDateKey(timeZone: string | undefined, now: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone,
    year: 'numeric',
  }).format(now);
}

/**
 * Read the current month period in the school's time zone.
 *
 * @param timeZone - IANA time zone from the dashboard profile.
 * @param now - Clock instant to format.
 * @returns Period key as YYYY-MM in the school zone.
 */
export function teacherPeriodKey(timeZone: string | undefined, now: Date) {
  const [year = '', month = ''] = teacherDateKey(timeZone, now).split('-');
  return `${year}-${month}`;
}

/**
 * Pick the greeting that matches the school's local hour.
 *
 * @param timeZone - IANA time zone from the dashboard profile.
 * @param now - Clock instant to classify.
 * @returns Greeting slot for the current time of day.
 */
export function teacherGreeting(timeZone: string | undefined, now: Date): TeacherGreeting {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone,
    }).format(now),
  );
  if (hour < 11) {
    return 'morning';
  }
  if (hour < 15) {
    return 'afternoon';
  }
  if (hour < 18) {
    return 'evening';
  }
  return 'night';
}

/**
 * Format the live school clock and its zone abbreviation.
 *
 * @param now - Clock instant to format.
 * @param timeZone - IANA time zone from the dashboard profile.
 * @returns Clock parts separated for tabular display.
 */
export function teacherClock(now: Date, timeZone?: string) {
  const parts = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    second: '2-digit',
    timeZone,
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  const zoneParts = new Intl.DateTimeFormat('id-ID', {
    timeZone,
    timeZoneName: 'short',
  }).formatToParts(now);
  const zone = zoneParts.find((part) => part.type === 'timeZoneName')?.value ?? '';

  return {
    time: `${read('hour')}:${read('minute')}:${read('second')}`,
    zone,
  };
}

/**
 * Format the current school date for the hero card.
 *
 * @param now - Clock instant to format.
 * @param timeZone - IANA time zone from the dashboard profile.
 * @returns Full date label in Indonesian.
 */
export function teacherTodayLabel(now: Date, timeZone?: string) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeZone,
  }).format(now);
}

/**
 * Format one attendance timestamp in the school's time zone.
 *
 * @param value - ISO timestamp from an attendance record.
 * @param timeZone - IANA time zone from the dashboard profile.
 * @returns Display time such as 06.48 WIB, or null when the value is absent or invalid.
 */
export function teacherTime(value: string | null, timeZone?: string) {
  if (value === null || value === '') {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(date);
}

/**
 * Format one attendance date as a weekday label.
 *
 * @param tanggal - Attendance date as YYYY-MM-DD.
 * @returns Indonesian weekday and date label.
 */
export function teacherRecordDate(tanggal: string) {
  const [year, month, day] = tanggal.split('-').map(Number);
  if (!year || !month || !day) {
    return tanggal;
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    weekday: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

/**
 * Format a month number and year as the monthly summary heading.
 *
 * @param bulan - Backend month number, 1-based.
 * @param tahun - Backend year.
 * @returns Indonesian month and year label.
 */
export function teacherMonthLabel(bulan: number, tahun: number) {
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric',
  }).format(new Date(Date.UTC(tahun, bulan - 1, 1)));
}

/**
 * Pick today's attendance row from the monthly history.
 *
 * @param records - Personal attendance records for the month.
 * @param today - Today's date key in the school zone.
 * @returns Today's row when present.
 */
export function teacherTodayRecord(records: StaffAttendanceRecord[], today: string) {
  return records.find((record) => record.tanggal === today);
}

/**
 * Order attendance history with the newest day first.
 *
 * @param records - Personal attendance records.
 * @returns New array ordered by descending date.
 */
export function sortTeacherHistory(records: StaffAttendanceRecord[]) {
  return records.toSorted((left, right) => right.tanggal.localeCompare(left.tanggal));
}

/**
 * Summarize recorded workdays for the monthly attendance card.
 *
 * @param records - Personal attendance records for the month.
 * @returns Counts and the attendance rate over recorded days.
 */
export function summarizeTeacherAttendance(records: StaffAttendanceRecord[]): TeacherAttendanceSummary {
  const total = records.length;
  const present = records.filter(
    (record) => record.status === 'hadir' || record.status === 'terlambat',
  ).length;
  const late = records.filter((record) => record.status === 'terlambat').length;
  const leave = records.filter(
    (record) => record.status === 'izin' || record.status === 'sakit',
  ).length;
  const absent = records.filter((record) => record.status === 'alpa').length;
  const rate = total === 0 ? 0 : Math.round((present / total) * 1000) / 10;

  return { absent, late, leave, present, rate, total };
}

/**
 * Format the scan time in the zone returned by the backend.
 *
 * @param result - Successful staff QR scan result.
 * @returns Indonesian date and time label.
 */
export function teacherScanTime(result: StaffQrScanResult) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: result.time_zone,
  }).format(new Date(result.waktu_scan));
}

/**
 * Format the scan time as a short clock for toasts.
 *
 * @param result - Successful staff QR scan result.
 * @returns Time label such as 06.50 WIB.
 */
export function teacherScanClock(result: StaffQrScanResult) {
  return teacherTime(result.waktu_scan, result.time_zone) ?? result.waktu_scan;
}
