import type { ClassRecapSummary, StaffRecap } from '@/types/recap';
import { buildCsv } from '@/utils/csv';

export function buildStaffRecapCsv(rows: StaffRecap[]): string {
  return buildCsv([
    [
      'No',
      'Nama Pegawai',
      'NIP',
      'Hari kerja',
      'Hadir',
      'Terlambat',
      'Izin',
      'Sakit',
      'Alpa',
      'Belum tercatat',
      '% Hadir',
      'Status',
    ],
    ...rows.map((row, index) => [
      index + 1,
      row.nama_pegawai,
      row.nip,
      row.total_hari_kerja,
      row.total_hadir,
      row.total_terlambat,
      row.total_izin,
      row.total_sakit,
      row.total_alpa,
      row.total_belum_tercatat,
      row.total_hari_kerja > 0 ? `${row.persentase_hadir}%` : '',
      row.status_kunci,
    ]),
  ]);
}

export function buildClassRecapCsv(rows: ClassRecapSummary[]): string {
  return buildCsv([
    [
      'No',
      'Kelas',
      'Siswa',
      'Terjadwal',
      'Hadir',
      'Izin',
      'Sakit',
      'Alpa',
      'Belum tercatat',
      '% Hadir',
    ],
    ...rows.map((row, index) => [
      index + 1,
      row.class_name,
      row.student_count,
      row.total_dijadwalkan,
      row.total_hadir,
      row.total_izin,
      row.total_sakit,
      row.total_alpa,
      row.total_belum_tercatat,
      row.total_dijadwalkan > 0 ? `${row.persentase_hadir}%` : '',
    ]),
  ]);
}
