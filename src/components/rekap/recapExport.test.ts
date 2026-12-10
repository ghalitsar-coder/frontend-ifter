import { describe, expect, it } from 'vitest';
import { buildRecapExportTable } from '@/components/rekap/recapExport';

describe(buildRecapExportTable, () => {
  it('builds student recap rows and a computed summary row', () => {
    const table = buildRecapExportTable({
      classLabel: 'Semua kelas',
      classes: [],
      mode: 'students',
      periodLabel: 'Desember 2026',
      sources: [],
      staff: [],
      students: [
        {
          bulan: 12,
          class_id: 1,
          class_name: '1A',
          created_at: '2026-12-09T00:00:00Z',
          id: 10,
          persentase_hadir: 80,
          status_kunci: 'draft',
          student_id: 1,
          student_name: 'Aisyah Putri',
          tahun: 2026,
          total_alpa: 1,
          total_hadir: 8,
          total_izin: 1,
          total_sakit: 0,
          verified_by: null,
        },
        {
          bulan: 12,
          class_id: 1,
          class_name: '1A',
          created_at: '2026-12-09T00:00:00Z',
          id: 11,
          persentase_hadir: 100,
          status_kunci: 'dikunci',
          student_id: 2,
          student_name: 'Budi Santoso',
          tahun: 2026,
          total_alpa: 0,
          total_hadir: 10,
          total_izin: 0,
          total_sakit: 0,
          verified_by: 2,
        },
      ],
    });

    expect(table.title).toBe('REKAPITULASI PRESENSI SISWA');
    expect(table.fileNameBase).toBe('Rekap_Absensi_Siswa_Desember_2026');
    expect(table.rows).toStrictEqual([
      [1, 'Aisyah Putri', '1A', 8, 1, 0, 1, '80%', 'Draft'],
      [2, 'Budi Santoso', '1A', 10, 0, 0, 0, '100%', 'Dikunci'],
    ]);
    expect(table.summaryRow).toStrictEqual(['', 'TOTAL', '', 18, 1, 0, 1, '90%', '']);
  });

  it('builds teacher source sessions table in landscape layout', () => {
    const table = buildRecapExportTable({
      classLabel: '1A',
      classes: [],
      mode: 'sources',
      periodLabel: 'Desember 2026',
      sources: [
        {
          bulan: 12,
          class_id: 1,
          class_name: '1A',
          is_locked: false,
          session_id: 42,
          subject_name: 'Presensi Harian',
          tahun: 2026,
          tanggal: '2026-12-09',
          teacher_id: 1,
          teacher_name: 'Ibu Sari, S.Pd',
          total_alpa: 0,
          total_hadir: 2,
          total_izin: 1,
          total_recorded: 3,
          total_sakit: 0,
        },
      ],
      staff: [],
      students: [],
    });

    expect(table.landscape).toBeTruthy();
    expect(table.rows[0]).toStrictEqual([
      1,
      '2026-12-09',
      '1A',
      'Ibu Sari, S.Pd',
      'Presensi Harian',
      2,
      1,
      0,
      0,
      3,
      'Draft',
    ]);
    expect(table.summaryRow).toStrictEqual(['', 'TOTAL', '', '', '', 2, 1, 0, 0, 3, '']);
  });
});
