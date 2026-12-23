import { Workbook } from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { DisciplineIncident } from '@/types/discipline';
import {
  populateClassStudentsWorkbook,
  populateIncidentsWorkbook,
  populateMatrixWorkbook,
} from './disciplineExcel';
import type { ClassMatrixRow } from './pages/disciplineMatrix';

const sampleIncidents: DisciplineIncident[] = [
  {
    id: '101',
    studentId: 10,
    studentName: 'Rizky Pratama',
    studentNis: '1015',
    studentClass: '5A',
    studentTotalPoints: 50,
    studentPointStatus: 'SP1',
    date: '2026-12-17',
    time: '07:15 WIB',
    category: 'perilaku',
    violationTypeId: 5,
    violationCode: 'PRL-05',
    violationName: 'Perkelahian / bullying',
    points: 50,
    description:
      'Terjadi perselisihan fisik di area kantin saat jam istirahat pertama sehingga memerlukan mediasi.',
    immediateAction: 'Pemanggilan orang tua & konseling',
    reporter: 'Petugas Kesiswaan',
    reporterRole: 'Kesiswaan & BK',
    status: 'perlu_tindak_lanjut',
  },
  {
    id: '102',
    studentId: 11,
    studentName: 'Aisyah Putri',
    studentNis: '0001',
    studentClass: '1A',
    studentTotalPoints: 3,
    studentPointStatus: 'Aman',
    date: '2026-12-17',
    time: '07:05 WIB',
    category: 'kerapihan',
    violationTypeId: 4,
    violationCode: 'KRP-01',
    violationName: 'Rambut tidak rapi',
    points: 3,
    description: 'Pemeriksaan harian pagi',
    immediateAction: 'Teguran lisan',
    reporter: 'Petugas Kesiswaan',
    reporterRole: 'Kesiswaan & BK',
    status: 'selesai',
  },
];

const sampleMatrix: ClassMatrixRow[] = [
  {
    key: '1',
    className: '5A',
    waliKelas: 'Ustadzah Sari',
    grade: 5,
    archived: false,
    studentCount: 2,
    atributCount: 1,
    kerapihanCount: 0,
    perilakuCount: 1,
    totalIncidents: 2,
    totalPoints: 53,
    complianceRate: 50,
    complianceLabel: '50.0%',
    details: [
      {
        id: 10,
        nama: 'Rizky Pratama',
        nis: '1015',
        jenis_kelamin: 'L',
        current: true,
        points: 50,
        incidents: [
          {
            id: 101,
            student_id: 10,
            student_name: 'Rizky Pratama',
            nis: '1015',
            nama_kelas: '5A',
            incident_class_id: 1,
            incident_grade: 5,
            violation_category: 'perilaku',
            violation_code: 'PRL-05',
            tanggal: '2026-12-17',
            poin: 50,
          },
        ],
      },
      {
        id: 12,
        nama: 'Budi Santoso',
        nis: '1016',
        jenis_kelamin: 'L',
        current: true,
        points: 0,
        incidents: [],
      },
    ],
  },
];

describe('disciplineExcel', () => {
  it('builds formatted incidents workbook with letterhead, pine headers, wrapText, borders, and total row', async () => {
    const wb = populateIncidentsWorkbook(new Workbook(), sampleIncidents, {
      exportDate: '2026-12-17',
      filterLabel: 'Semua Kelas',
    });

    const buffer = await wb.xlsx.writeBuffer();
    const parsed = new Workbook();
    await parsed.xlsx.load(buffer);

    const sheet = parsed.getWorksheet('Rekap Kedisiplinan');
    expect(sheet).toBeDefined();
    expect(sheet?.getCell(1, 1).value).toBe(
      'LAPORAN CATATAN KEDISIPLINAN SISWA — SD ISLAM BAKTI ASIH',
    );
    expect(String(sheet?.getCell(2, 1).value)).toContain('Total Insiden: 2');
    expect(sheet?.getRow(4).getCell(1).value).toBe('No');
    expect(sheet?.getRow(4).getCell(9).value).toBe('Poin');
    expect(sheet?.getRow(4).getCell(1).fill).toMatchObject({
      type: 'pattern',
      fgColor: { argb: 'FF173F36' },
    });
    expect(sheet?.views).toStrictEqual([expect.objectContaining({ state: 'frozen', ySplit: 4 })]);
    expect(sheet?.autoFilter).toBeDefined();

    // Long kronologi wraps text and expands height automatically
    expect(sheet?.getRow(5).getCell(10).alignment?.wrapText).toBeTruthy();
    expect(sheet?.getRow(5).height ?? 0).toBeGreaterThan(22);
    expect(sheet?.getRow(5).getCell(5).border?.top?.style).toBe('thin');

    // Summary row at Row 7 (5 + 2 rows)
    expect(sheet?.getRow(7).getCell(2).value).toBe('TOTAL');
    expect(sheet?.getRow(7).getCell(9).value).toBe(53);
    expect(sheet?.getRow(7).getCell(9).font?.bold).toBeTruthy();
  });

  it('builds formatted matrix and per-class workbooks', async () => {
    const matrixWb = populateMatrixWorkbook(new Workbook(), sampleMatrix, {
      exportDate: '2026-12-17',
      filterLabel: 'Kelas 5',
    });
    const matrixSheet = matrixWb.getWorksheet('Matriks Kedisiplinan');
    expect(matrixSheet?.getRow(4).getCell(2).value).toBe('Kelas / Rombel');
    expect(matrixSheet?.getRow(5).getCell(2).value).toBe('Kelas 5A');
    expect(matrixSheet?.getRow(6).getCell(9).value).toBe(53);

    const classWb = populateClassStudentsWorkbook(new Workbook(), sampleMatrix[0]!, {
      exportDate: '2026-12-17',
    });
    const classSheet = classWb.getWorksheet('Kelas 5A');
    expect(classSheet?.getRow(4).getCell(3).value).toBe('Nama Siswa');
    expect(classSheet?.getRow(5).getCell(8).value).toBe('PRL-05 (+50)');
    expect(classSheet?.getRow(7).getCell(6).value).toBe(53);
  });
});
