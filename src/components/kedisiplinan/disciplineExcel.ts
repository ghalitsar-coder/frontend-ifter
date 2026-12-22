import type { Borders, Workbook } from 'exceljs';
import type { DisciplineIncident } from '@/types/discipline';
import { neutralizeFormula } from '@/utils/excelCell';
import type { ClassMatrixRow } from './pages/disciplineMatrix';
import { getStudentStatusLabel } from './pages/disciplineMatrix';

type StructuredColumn = {
  header: string;
  key: string;
  width: number;
  align?: 'left' | 'center' | 'right';
  numFmt?: string;
  wrapText?: boolean;
};

type CellHighlight = {
  fillArgb?: string;
  fontArgb?: string;
  bold?: boolean;
};

type StructuredSheetOptions = {
  sheetName: string;
  title: string;
  subtitle: string;
  columns: StructuredColumn[];
  rows: Record<string, string | number>[];
  summaryRow?: Record<string, string | number>;
  highlightCell?: (
    row: Record<string, string | number>,
    colKey: string,
  ) => CellHighlight | undefined;
};

const PINE_DARK = 'FF173F36';
const KOP_BG = 'FFF0F5F3';
const SUB_BG = 'FFF8FAFC';
const ZEBRA_ALT = 'FFF8FAFC';
const SUMMARY_BG = 'FFE9F0EE';
const BORDER_COLOR = 'FFCBD5E1';
const TEXT_DARK = 'FF0F172A';
const TEXT_MUTED = 'FF475569';

const THIN_CELL_BORDER: Partial<Borders> = {
  top: { style: 'thin', color: { argb: BORDER_COLOR } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

function sanitizeSheetName(name: string): string {
  const cleaned = name.replaceAll(/[\\/?*[\]:]/g, ' ').trim();
  return (cleaned === '' ? 'Laporan' : cleaned).slice(0, 31);
}

function estimateRowHeight(
  row: Record<string, string | number>,
  columns: StructuredColumn[],
): number {
  let maxLines = 1;
  for (const col of columns) {
    if (!col.wrapText) {
      continue;
    }
    const raw = String(row[col.key] ?? '');
    if (!raw) {
      continue;
    }
    const charsPerLine = Math.max(10, col.width - 2);
    const segments = raw.split('\n');
    let wrapped = 0;
    for (const seg of segments) {
      wrapped += Math.max(1, Math.ceil(seg.length / charsPerLine));
    }
    if (wrapped > maxLines) {
      maxLines = wrapped;
    }
  }
  return Math.max(22, Math.min(130, Math.round(maxLines * 14.5 + 8)));
}

function formatIncidentStatusLabel(status: DisciplineIncident['status']): string {
  if (status === 'perlu_tindak_lanjut') {
    return 'Perlu Tindak Lanjut';
  }
  if (status === 'dalam_peninjauan') {
    return 'Dalam Peninjauan';
  }
  return 'Selesai';
}

/**
 * Populate an ExcelJS workbook with formatted letterhead, frozen pine headers,
 * auto-wrapped rows with dynamic heights, thin grid borders, summary footer, and print setup.
 */
function populateStructuredSheet(
  workbook: Workbook,
  options: StructuredSheetOptions,
): Workbook {
  const sheet = workbook.addWorksheet(sanitizeSheetName(options.sheetName), {
    views: [{ state: 'frozen', ySplit: 4 }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.5,
        bottom: 0.5,
        header: 0.2,
        footer: 0.2,
      },
    },
  });

  const colCount = Math.max(1, options.columns.length);

  // Set explicit column widths & keys without auto-writing header on Row 1.
  sheet.columns = options.columns.map((col) => ({
    key: col.key,
    width: col.width,
  }));

  // Row 1: Kop / Title Banner
  sheet.mergeCells(1, 1, 1, colCount);
  const titleRow = sheet.getRow(1);
  titleRow.height = 28;
  const titleCell = titleRow.getCell(1);
  titleCell.value = options.title;
  titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: PINE_DARK } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: KOP_BG } };

  // Row 2: Subtitle / Metadata Banner
  sheet.mergeCells(2, 1, 2, colCount);
  const subRow = sheet.getRow(2);
  subRow.height = 20;
  const subCell = subRow.getCell(1);
  subCell.value = options.subtitle;
  subCell.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: TEXT_MUTED } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUB_BG } };
  for (let c = 1; c <= colCount; c++) {
    subRow.getCell(c).border = {
      bottom: { style: 'medium', color: { argb: PINE_DARK } },
    };
  }

  // Row 3: Visual Spacer
  sheet.getRow(3).height = 8;

  // Row 4: Styled Table Header
  const headerRow = sheet.getRow(4);
  headerRow.height = 26;
  options.columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PINE_DARK } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'center',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: PINE_DARK } },
      left: { style: 'thin', color: { argb: 'FF24574B' } },
      bottom: { style: 'thin', color: { argb: PINE_DARK } },
      right: { style: 'thin', color: { argb: 'FF24574B' } },
    };
  });

  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4, column: colCount },
  };

  // Data rows start at Row 5
  options.rows.forEach((rowData, rowIdx) => {
    const excelRow = sheet.getRow(5 + rowIdx);
    excelRow.height = estimateRowHeight(rowData, options.columns);
    const zebraFill = rowIdx % 2 === 1 ? ZEBRA_ALT : 'FFFFFFFF';

    options.columns.forEach((col, colIdx) => {
      const cell = excelRow.getCell(colIdx + 1);
      const val = rowData[col.key];
      cell.value = typeof val === 'string' ? neutralizeFormula(val) : (val ?? '');
      if (col.numFmt) {
        cell.numFmt = col.numFmt;
      }

      const custom = options.highlightCell?.(rowData, col.key);
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: custom?.bold ?? false,
        color: { argb: custom?.fontArgb ?? TEXT_DARK },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: custom?.fillArgb ?? zebraFill },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: col.align ?? 'left',
        wrapText: col.wrapText ?? false,
      };
      cell.border = THIN_CELL_BORDER;
    });
  });

  // Optional Summary / Total Footer Row
  if (options.summaryRow) {
    const summaryExcelRow = sheet.getRow(5 + options.rows.length);
    summaryExcelRow.height = 24;
    options.columns.forEach((col, colIdx) => {
      const cell = summaryExcelRow.getCell(colIdx + 1);
      const val = options.summaryRow?.[col.key];
      cell.value = typeof val === 'string' ? neutralizeFormula(val) : (val ?? '');
      if (col.numFmt && typeof val === 'number') {
        cell.numFmt = col.numFmt;
      }
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: PINE_DARK } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUMMARY_BG } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: col.align ?? 'left',
        wrapText: col.wrapText ?? false,
      };
      cell.border = {
        top: { style: 'medium', color: { argb: PINE_DARK } },
        left: { style: 'thin', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'medium', color: { argb: PINE_DARK } },
        right: { style: 'thin', color: { argb: 'FF94A3B8' } },
      };
    });
  }

  return workbook;
}

/**
 * Trigger browser `.xlsx` download from an ExcelJS Workbook.
 */
async function triggerExcelDownload(workbook: Workbook, filename: string): Promise<void> {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Populate an ExcelJS workbook for Discipline Incidents table export.
 */
export function populateIncidentsWorkbook(
  workbook: Workbook,
  incidents: DisciplineIncident[],
  meta: { exportDate: string; filterLabel?: string },
): Workbook {
  const totalPoin = incidents.reduce((sum, item) => sum + item.points, 0);
  const columns: StructuredColumn[] = [
    { header: 'No', key: 'no', width: 6, align: 'center', numFmt: '#,##0' },
    { header: 'Tanggal', key: 'date', width: 14, align: 'center' },
    { header: 'Waktu', key: 'time', width: 12, align: 'center' },
    { header: 'NIS', key: 'nis', width: 13, align: 'center' },
    { header: 'Nama Siswa', key: 'student', width: 24, align: 'left', wrapText: true },
    { header: 'Kelas', key: 'kelas', width: 10, align: 'center' },
    { header: 'Kode', key: 'code', width: 11, align: 'center' },
    { header: 'Pelanggaran', key: 'violation', width: 32, align: 'left', wrapText: true },
    { header: 'Poin', key: 'points', width: 9, align: 'center', numFmt: '#,##0' },
    { header: 'Kronologi / Catatan', key: 'desc', width: 38, align: 'left', wrapText: true },
    { header: 'Tindak Lanjut', key: 'action', width: 28, align: 'left', wrapText: true },
    { header: 'Status', key: 'status', width: 19, align: 'center' },
  ];

  const rows = incidents.map((item, idx) => ({
    no: idx + 1,
    date: item.date,
    time: item.time,
    nis: item.studentNis,
    student: item.studentName,
    kelas: item.studentClass,
    code: item.violationCode,
    violation: item.violationName,
    points: item.points,
    desc: item.description || '-',
    action: item.immediateAction || '-',
    status: formatIncidentStatusLabel(item.status),
  }));

  return populateStructuredSheet(workbook, {
    sheetName: 'Rekap Kedisiplinan',
    title: 'LAPORAN CATATAN KEDISIPLINAN SISWA — SD ISLAM BAKTI ASIH',
    subtitle: `Tanggal Ekspor: ${meta.exportDate}  •  Filter: ${meta.filterLabel || 'Semua Data'}  •  Total Insiden: ${incidents.length}  •  Akumulasi Poin: ${totalPoin}`,
    columns,
    rows,
    summaryRow: {
      no: '',
      date: 'TOTAL',
      time: '',
      nis: '',
      student: `${incidents.length} Catatan Insiden`,
      kelas: '',
      code: '',
      violation: 'Akumulasi Total Poin',
      points: totalPoin,
      desc: '',
      action: '',
      status: '',
    },
    highlightCell: (row, colKey) => {
      if (colKey === 'points' && Number(row.points) >= 25) {
        return { fillArgb: 'FFFEE2E2', fontArgb: 'FFB91C1C', bold: true };
      }
      if (colKey === 'status' && row.status === 'Perlu Tindak Lanjut') {
        return { fillArgb: 'FFFEF3C7', fontArgb: 'FF92400E', bold: true };
      }
      if (colKey === 'status' && row.status === 'Selesai') {
        return { fillArgb: 'FFD1FAE5', fontArgb: 'FF065F46', bold: true };
      }
      return undefined;
    },
  });
}

/**
 * Populate an ExcelJS workbook for Per-Class Discipline Matrix export.
 */
export function populateMatrixWorkbook(
  workbook: Workbook,
  classRows: ClassMatrixRow[],
  meta: { exportDate: string; filterLabel?: string },
): Workbook {
  const totalStudents = classRows.reduce((s, r) => s + r.studentCount, 0);
  const totalAtribut = classRows.reduce((s, r) => s + r.atributCount, 0);
  const totalKerapihan = classRows.reduce((s, r) => s + r.kerapihanCount, 0);
  const totalPerilaku = classRows.reduce((s, r) => s + r.perilakuCount, 0);
  const totalIncidents = classRows.reduce((s, r) => s + r.totalIncidents, 0);
  const totalPoints = classRows.reduce((s, r) => s + r.totalPoints, 0);
  const populated = classRows.filter((r) => r.complianceRate !== null);
  const avgCompliance = populated.length
    ? `${(populated.reduce((sum, r) => sum + (r.complianceRate ?? 0), 0) / populated.length).toFixed(1)}%`
    : '-';

  const columns: StructuredColumn[] = [
    { header: 'No', key: 'no', width: 6, align: 'center', numFmt: '#,##0' },
    { header: 'Kelas / Rombel', key: 'kelas', width: 18, align: 'center' },
    { header: 'Wali Kelas', key: 'wali', width: 24, align: 'left', wrapText: true },
    { header: 'Total Siswa', key: 'siswa', width: 13, align: 'center', numFmt: '#,##0' },
    { header: 'Atribut', key: 'atribut', width: 11, align: 'center', numFmt: '#,##0' },
    { header: 'Kerapihan', key: 'kerapihan', width: 12, align: 'center', numFmt: '#,##0' },
    { header: 'Perilaku', key: 'perilaku', width: 11, align: 'center', numFmt: '#,##0' },
    { header: 'Total Insiden', key: 'insiden', width: 14, align: 'center', numFmt: '#,##0' },
    { header: 'Akumulasi Poin', key: 'poin', width: 15, align: 'center', numFmt: '#,##0' },
    { header: 'Tingkat Kepatuhan', key: 'kepatuhan', width: 17, align: 'center' },
  ];

  const rows = classRows.map((r, idx) => ({
    no: idx + 1,
    kelas: r.archived ? `${r.className} (Riwayat)` : `Kelas ${r.className}`,
    wali: r.waliKelas,
    siswa: r.studentCount,
    atribut: r.atributCount,
    kerapihan: r.kerapihanCount,
    perilaku: r.perilakuCount,
    insiden: r.totalIncidents,
    poin: r.totalPoints,
    kepatuhan: r.complianceLabel,
  }));

  return populateStructuredSheet(workbook, {
    sheetName: 'Matriks Kedisiplinan',
    title: 'MATRIKS KEDISIPLINAN PER KELAS — SD ISLAM BAKTI ASIH',
    subtitle: `Tanggal Ekspor: ${meta.exportDate}  •  Cakupan: ${meta.filterLabel || 'Semua Tingkat (1–6)'}  •  Total Kelas: ${classRows.length} (${totalStudents} Siswa)`,
    columns,
    rows,
    summaryRow: {
      no: '',
      kelas: 'TOTAL / RATA-RATA',
      wali: `${classRows.length} Kelas`,
      siswa: totalStudents,
      atribut: totalAtribut,
      kerapihan: totalKerapihan,
      perilaku: totalPerilaku,
      insiden: totalIncidents,
      poin: totalPoints,
      kepatuhan: avgCompliance,
    },
    highlightCell: (row, colKey) => {
      if (colKey === 'poin' && Number(row.poin) >= 30) {
        return { fillArgb: 'FFFEE2E2', fontArgb: 'FFB91C1C', bold: true };
      }
      return undefined;
    },
  });
}

/**
 * Populate an ExcelJS workbook for a single class student roster breakdown.
 */
export function populateClassStudentsWorkbook(
  workbook: Workbook,
  classRow: ClassMatrixRow,
  meta: { exportDate: string },
): Workbook {
  const columns: StructuredColumn[] = [
    { header: 'No', key: 'no', width: 6, align: 'center', numFmt: '#,##0' },
    { header: 'NIS', key: 'nis', width: 13, align: 'center' },
    { header: 'Nama Siswa', key: 'nama', width: 26, align: 'left', wrapText: true },
    { header: 'L/P', key: 'jk', width: 7, align: 'center' },
    { header: 'Jumlah Catatan', key: 'jumlah', width: 15, align: 'center', numFmt: '#,##0' },
    { header: 'Total Poin', key: 'poin', width: 12, align: 'center', numFmt: '#,##0' },
    { header: 'Status Pembinaan', key: 'status', width: 22, align: 'center' },
    { header: 'Rincian Pelanggaran', key: 'rincian', width: 42, align: 'left', wrapText: true },
  ];

  const rows = classRow.details.map((stu, idx) => ({
    no: idx + 1,
    nis: stu.nis || '-',
    nama: stu.nama,
    jk: stu.jenis_kelamin,
    jumlah: stu.incidents.length,
    poin: stu.points,
    status: getStudentStatusLabel(stu.points),
    rincian:
      stu.incidents.length > 0
        ? stu.incidents.map((v) => `${v.violation_code} (+${v.poin})`).join(', ')
        : 'Tertib / Tidak ada catatan',
  }));

  return populateStructuredSheet(workbook, {
    sheetName: `Kelas ${classRow.className}`,
    title: `LAPORAN KEDISIPLINAN SISWA KELAS ${classRow.className} — SD ISLAM BAKTI ASIH`,
    subtitle: `Tanggal Ekspor: ${meta.exportDate}  •  Wali Kelas: ${classRow.waliKelas}  •  Siswa: ${classRow.studentCount}  •  Kepatuhan: ${classRow.complianceLabel}`,
    columns,
    rows,
    summaryRow: {
      no: '',
      nis: 'TOTAL',
      nama: `${classRow.details.length} Siswa`,
      jk: '',
      jumlah: classRow.totalIncidents,
      poin: classRow.totalPoints,
      status: `Kepatuhan ${classRow.complianceLabel}`,
      rincian: '',
    },
    highlightCell: (row, colKey) => {
      if (colKey === 'poin' && Number(row.poin) >= 30) {
        return { fillArgb: 'FFFEE2E2', fontArgb: 'FFB91C1C', bold: true };
      }
      if (colKey === 'status' && row.status === 'Tertib') {
        return { fillArgb: 'FFD1FAE5', fontArgb: 'FF065F46', bold: true };
      }
      return undefined;
    },
  });
}

/**
 * Dynamically import ExcelJS and export discipline incidents to `.xlsx`.
 */
export async function exportDisciplineIncidentsExcel(
  incidents: DisciplineIncident[],
  meta: { exportDate: string; filterLabel?: string },
): Promise<void> {
  const { Workbook } = await import('exceljs');
  const wb = populateIncidentsWorkbook(new Workbook(), incidents, meta);
  await triggerExcelDownload(wb, `Rekap_Kedisiplinan_SD_Islam_Bakti_Asih_${meta.exportDate}.xlsx`);
}

/**
 * Dynamically import ExcelJS and export per-class discipline matrix to `.xlsx`.
 */
export async function exportDisciplineMatrixExcel(
  classRows: ClassMatrixRow[],
  meta: { exportDate: string; filterLabel?: string },
): Promise<void> {
  const { Workbook } = await import('exceljs');
  const wb = populateMatrixWorkbook(new Workbook(), classRows, meta);
  await triggerExcelDownload(
    wb,
    `Matriks_Kedisiplinan_SD_Islam_Bakti_Asih_${meta.exportDate}.xlsx`,
  );
}

/**
 * Dynamically import ExcelJS and export single-class student discipline report to `.xlsx`.
 */
export async function exportDisciplineClassExcel(
  classRow: ClassMatrixRow,
  meta: { exportDate: string },
): Promise<void> {
  const { Workbook } = await import('exceljs');
  const wb = populateClassStudentsWorkbook(new Workbook(), classRow, meta);
  await triggerExcelDownload(
    wb,
    `Laporan_Kedisiplinan_Kelas_${classRow.className}_${meta.exportDate}.xlsx`,
  );
}
