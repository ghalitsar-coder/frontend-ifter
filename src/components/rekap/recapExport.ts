import type { ClassRecapSummary, StaffRecap, StudentRecap } from '@/types/recap';
import { neutralizeFormula } from '@/utils/excelCell';

type ReportRows =
  | { mode: 'classes'; rows: ClassRecapSummary[] }
  | { mode: 'staff'; rows: StaffRecap[] }
  | { mode: 'students'; rows: StudentRecap[] };

type CellValue = string | number;
type RecapExportTable = {
  title: string;
  subtitle: string;
  sheetName: string;
  fileNameBase: string;
  landscape: boolean;
  headers: string[];
  rows: CellValue[][];
  summaryRow: CellValue[];
  columnWidths: number[];
};

function formatRate(rate: number, scheduled: number) {
  return scheduled === 0
    ? ''
    : new Intl.NumberFormat('id-ID', {
        style: 'percent',
        maximumFractionDigits: 2,
      }).format(Math.min(rate < 100 ? 99.99 : 100, rate) / 100);
}

function attendanceCells(row: StudentRecap | ClassRecapSummary | StaffRecap) {
  const staff = 'total_hari_kerja' in row;
  return [
    staff ? row.total_hari_kerja : row.total_dijadwalkan,
    row.total_hadir,
    ...(staff ? [row.total_terlambat] : []),
    row.total_izin,
    row.total_sakit,
    row.total_alpa,
    row.total_belum_tercatat,
  ];
}

function identityCells(row: StudentRecap | ClassRecapSummary | StaffRecap) {
  if ('student_count' in row) {
    return [row.class_name, row.student_count];
  }
  if ('nama_pegawai' in row) {
    return [row.nama_pegawai, row.nip ?? ''];
  }
  return [row.student_name, row.class_name];
}

export function buildRecapExportTable(
  input: ReportRows & {
    period: string;
    filterLabel: string;
  },
): RecapExportTable {
  const staff = input.mode === 'staff';
  const classes = input.mode === 'classes';
  const group = { classes: 'Per Kelas', students: 'Siswa', staff: 'Pegawai' }[input.mode];
  const title = `Rekap Presensi ${group}`;
  const totals = Array.from({ length: staff ? 7 : 6 }, () => 0);
  function makeRow(row: StudentRecap | ClassRecapSummary | StaffRecap, index: number): CellValue[] {
    const cells = attendanceCells(row);
    for (const [column, value] of cells.entries()) {
      totals[column] = (totals[column] ?? 0) + value;
    }
    return [
      index + 1,
      ...identityCells(row),
      ...cells,
      formatRate(row.persentase_hadir, cells[0] ?? 0),
      ...('status_kunci' in row ? [row.status_kunci === 'dikunci' ? 'Dikunci' : 'Draft'] : []),
    ];
  }
  const rows = input.rows.map(makeRow);
  const scheduled = totals[0] ?? 0;
  const attended = (totals[1] ?? 0) + (staff ? (totals[2] ?? 0) : 0);
  return {
    title,
    subtitle: [input.period, input.filterLabel].filter(Boolean).join(' | '),
    sheetName: `Rekap ${group}`,
    fileNameBase: `rekap-${input.mode}-${input.period.replaceAll(/[^0-9-]/gu, '')}`,
    landscape: true,
    headers: [
      'No',
      ...{
        classes: ['Kelas', 'Siswa'],
        staff: ['Nama Pegawai', 'NIP'],
        students: ['Nama Siswa', 'Kelas'],
      }[input.mode],
      staff ? 'Hari Kerja' : 'Terjadwal',
      'Hadir',
      ...(staff ? ['Terlambat'] : []),
      'Izin',
      'Sakit',
      'Alpa',
      'Belum tercatat',
      '% Hadir',
      ...(classes ? [] : ['Status']),
    ],
    rows,
    summaryRow: [
      '',
      'TOTAL',
      input.mode === 'classes' ? input.rows.reduce((sum, row) => sum + row.student_count, 0) : '',
      ...totals,
      formatRate(scheduled === 0 ? 0 : (attended * 100) / scheduled, scheduled),
      ...(classes ? [] : ['']),
    ],
    columnWidths: [
      6,
      28,
      18,
      14,
      10,
      ...(staff ? [12] : []),
      10,
      10,
      10,
      18,
      12,
      ...(classes ? [] : [12]),
    ],
  };
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Prefix string cells that Excel would read as a formula, keeping numbers untouched.
 *
 * @param row - Row of cell values to neutralize.
 * @returns The row with formula-like strings prefixed.
 */
function neutralizeRow(row: readonly CellValue[]): CellValue[] {
  return row.map((cell) => (typeof cell === 'string' ? neutralizeFormula(cell) : cell));
}

/**
 * Build a formatted `.xlsx` recap workbook with title, subtitle, header row,
 * data rows and summary row, neutralizing formula-like strings.
 *
 * @param table - Recap table data and metadata.
 * @returns The generated workbook as a blob.
 */
async function createRecapWorkbook(table: RecapExportTable) {
  const { default: writeXlsxFile } = await import('write-excel-file/universal');
  return await writeXlsxFile(
    [
      [{ value: table.title, fontSize: 14, fontWeight: 'bold', columnSpan: table.headers.length }],
      [{ value: table.subtitle, columnSpan: table.headers.length }],
      [],
      table.headers.map((value) => ({
        value,
        backgroundColor: '#173F36',
        textColor: '#FFFFFF',
        fontWeight: 'bold',
      })),
      ...table.rows.map(neutralizeRow),
      neutralizeRow(table.summaryRow),
    ],
    {
      sheet: table.sheetName,
      orientation: 'landscape',
      columns: table.columnWidths.map((width) => ({ width })),
    },
  ).toBlob();
}

export async function exportRecapToExcel(table: RecapExportTable) {
  triggerDownload(await createRecapWorkbook(table), `${table.fileNameBase}.xlsx`);
}

/**
 * Generate a formatted `.pdf` report of the active TU recap table.
 *
 * @param table - Filtered report data and metadata.
 * @returns The generated PDF as a blob.
 */
async function createRecapPdf(table: RecapExportTable) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({
    format: 'a4',
    orientation: table.landscape ? 'landscape' : 'portrait',
    unit: 'mm',
  });

  doc.setFontSize(14);
  doc.setTextColor(23, 63, 54);
  doc.text(table.title, 14, 16);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(table.subtitle, 14, 22);

  const body = [...table.rows, table.summaryRow];

  let lastTableY = 60;
  autoTable(doc, {
    didDrawPage({ cursor }) {
      if (cursor) {
        lastTableY = cursor.y;
      }
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    body,
    didParseCell(hookData) {
      if (hookData.section === 'body' && hookData.row.index === body.length - 1) {
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.fillColor = [241, 245, 249];
        hookData.cell.styles.textColor = [23, 63, 54];
      }
    },
    head: [table.headers],
    headStyles: {
      fillColor: [23, 63, 54],
      fontStyle: 'bold',
      textColor: [255, 255, 255],
    },
    margin: { left: 14, right: 14, top: 28 },
    startY: 28,
    styles: {
      cellPadding: 2.5,
      fontSize: 8.5,
    },
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const signatureY = lastTableY + 14;
  if (signatureY + 24 < pageHeight) {
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Mengetahui,', pageWidth - 58, signatureY);
    doc.text('Tata Usaha Sekolah', pageWidth - 58, signatureY + 5);
    doc.text('( ______________________ )', pageWidth - 62, signatureY + 22);
  }

  return doc.output('blob');
}

export async function exportRecapToPdf(table: RecapExportTable) {
  triggerDownload(await createRecapPdf(table), `${table.fileNameBase}.pdf`);
}
