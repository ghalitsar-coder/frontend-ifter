import type {
  ClassRecapSummary,
  StaffRecap,
  StudentRecap,
  TeacherAttendanceSession,
} from '@/types/recap';

export type RecapExportMode = 'students' | 'classes' | 'staff' | 'sources';

export type RecapExportInput = {
  mode: RecapExportMode;
  periodLabel: string;
  classLabel: string;
  students: StudentRecap[];
  classes: ClassRecapSummary[];
  staff: StaffRecap[];
  sources: TeacherAttendanceSession[];
};

export type RecapExportTable = {
  title: string;
  subtitle: string;
  sheetName: string;
  fileNameBase: string;
  landscape: boolean;
  headers: string[];
  rows: (string | number)[][];
  summaryRow?: (string | number)[];
  columnWidths: number[];
};

function sanitizeFileSegment(value: string): string {
  return value
    .trim()
    .replaceAll(/\s+/gu, '_')
    .replaceAll(/[^a-zA-Z0-9_-]/gu, '');
}

function statusLabel(status: string): string {
  return status === 'dikunci' ? 'Dikunci' : 'Draft';
}

function formatRate(value: number): string {
  return `${Math.round(value)}%`;
}

/**
 * Build a uniform, export-ready tabular representation for any TU recap tab.
 *
 * @param input - Current recap tab mode, period/class metadata, and filtered rows.
 * @returns Title, metadata, column headers, body rows, optional total row, and layout hints.
 */
export function buildRecapExportTable(input: RecapExportInput): RecapExportTable {
  const safePeriod = sanitizeFileSegment(input.periodLabel);
  const exportedAt = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());

  if (input.mode === 'classes') {
    const totalStudents = input.classes.reduce((sum, row) => sum + row.student_count, 0);
    const totalHadir = input.classes.reduce((sum, row) => sum + row.total_hadir, 0);
    const totalIzin = input.classes.reduce((sum, row) => sum + row.total_izin, 0);
    const totalSakit = input.classes.reduce((sum, row) => sum + row.total_sakit, 0);
    const totalAlpa = input.classes.reduce((sum, row) => sum + row.total_alpa, 0);
    const recorded = totalHadir + totalIzin + totalSakit + totalAlpa;
    const avgRate = recorded === 0 ? 0 : Math.round((totalHadir / recorded) * 100);

    return {
      classLabel: input.classLabel,
      columnWidths: [6, 18, 12, 10, 10, 10, 10, 14],
      fileNameBase: `Rekap_Absensi_Per_Kelas_${safePeriod}`,
      headers: ['No', 'Kelas', 'Siswa', 'Hadir', 'Izin', 'Sakit', 'Alpa', '% Hadir'],
      landscape: false,
      rows: input.classes.map((row, index) => [
        index + 1,
        row.class_name,
        row.student_count,
        row.total_hadir,
        row.total_izin,
        row.total_sakit,
        row.total_alpa,
        formatRate(row.persentase_hadir),
      ]),
      sheetName: 'Rekap Per Kelas',
      subtitle: `Periode: ${input.periodLabel} | Filter: ${input.classLabel} | Dicetak: ${exportedAt}`,
      summaryRow: [
        '',
        'TOTAL',
        totalStudents,
        totalHadir,
        totalIzin,
        totalSakit,
        totalAlpa,
        formatRate(avgRate),
      ],
      title: 'REKAPITULASI PRESENSI PER KELAS',
    } as RecapExportTable;
  }

  if (input.mode === 'staff') {
    const totalHadir = input.staff.reduce((sum, row) => sum + row.total_hadir, 0);
    const totalTerlambat = input.staff.reduce((sum, row) => sum + row.total_terlambat, 0);
    const totalIzin = input.staff.reduce((sum, row) => sum + row.total_izin, 0);
    const totalSakit = input.staff.reduce((sum, row) => sum + row.total_sakit, 0);
    const totalAlpa = input.staff.reduce((sum, row) => sum + row.total_alpa, 0);
    const totalWorkdays = input.staff.reduce((sum, row) => sum + row.total_hari_kerja, 0);
    const avgRate =
      totalWorkdays === 0 ? 0 : Math.round(((totalHadir + totalTerlambat) / totalWorkdays) * 100);

    return {
      columnWidths: [6, 28, 18, 12, 10, 12, 10, 10, 10, 12, 12],
      fileNameBase: `Rekap_Absensi_Pegawai_${safePeriod}`,
      headers: [
        'No',
        'Nama Pegawai',
        'NIP',
        'Hari Kerja',
        'Hadir',
        'Terlambat',
        'Izin',
        'Sakit',
        'Alpa',
        '% Hadir',
        'Status',
      ],
      landscape: true,
      rows: input.staff.map((row, index) => [
        index + 1,
        row.nama_pegawai,
        row.nip ?? '-',
        row.total_hari_kerja,
        row.total_hadir,
        row.total_terlambat,
        row.total_izin,
        row.total_sakit,
        row.total_alpa,
        formatRate(row.persentase_hadir),
        statusLabel(row.status_kunci),
      ]),
      sheetName: 'Rekap Pegawai',
      subtitle: `Periode: ${input.periodLabel} | Dicetak: ${exportedAt}`,
      summaryRow: [
        '',
        'TOTAL',
        '',
        '',
        totalHadir,
        totalTerlambat,
        totalIzin,
        totalSakit,
        totalAlpa,
        formatRate(avgRate),
        '',
      ],
      title: 'REKAPITULASI PRESENSI PEGAWAI & GURU',
    };
  }

  if (input.mode === 'sources') {
    const totalHadir = input.sources.reduce((sum, row) => sum + row.total_hadir, 0);
    const totalIzin = input.sources.reduce((sum, row) => sum + row.total_izin, 0);
    const totalSakit = input.sources.reduce((sum, row) => sum + row.total_sakit, 0);
    const totalAlpa = input.sources.reduce((sum, row) => sum + row.total_alpa, 0);
    const totalRecorded = input.sources.reduce((sum, row) => sum + row.total_recorded, 0);

    return {
      columnWidths: [6, 14, 12, 24, 20, 9, 9, 9, 9, 11, 12],
      fileNameBase: `Log_Absensi_Guru_${safePeriod}`,
      headers: [
        'No',
        'Tanggal',
        'Kelas',
        'Guru Penginput',
        'Jenis / Mapel',
        'Hadir',
        'Izin',
        'Sakit',
        'Alpa',
        'Tercatat',
        'Status',
      ],
      landscape: true,
      rows: input.sources.map((row, index) => [
        index + 1,
        row.tanggal,
        row.class_name,
        row.teacher_name,
        row.subject_name,
        row.total_hadir,
        row.total_izin,
        row.total_sakit,
        row.total_alpa,
        row.total_recorded,
        row.is_locked ? 'Terkunci' : 'Draft',
      ]),
      sheetName: 'Absensi Dari Guru',
      subtitle: `Filter: ${input.classLabel} | Dicetak: ${exportedAt}`,
      summaryRow: [
        '',
        'TOTAL',
        '',
        '',
        '',
        totalHadir,
        totalIzin,
        totalSakit,
        totalAlpa,
        totalRecorded,
        '',
      ],
      title: 'LOG ABSENSI SISWA DARI GURU',
    };
  }

  const totalHadir = input.students.reduce((sum, row) => sum + row.total_hadir, 0);
  const totalIzin = input.students.reduce((sum, row) => sum + row.total_izin, 0);
  const totalSakit = input.students.reduce((sum, row) => sum + row.total_sakit, 0);
  const totalAlpa = input.students.reduce((sum, row) => sum + row.total_alpa, 0);
  const recorded = totalHadir + totalIzin + totalSakit + totalAlpa;
  const avgRate = recorded === 0 ? 0 : Math.round((totalHadir / recorded) * 100);

  return {
    columnWidths: [6, 28, 12, 10, 10, 10, 10, 12, 12],
    fileNameBase: `Rekap_Absensi_Siswa_${safePeriod}`,
    headers: ['No', 'Nama Siswa', 'Kelas', 'Hadir', 'Izin', 'Sakit', 'Alpa', '% Hadir', 'Status'],
    landscape: false,
    rows: input.students.map((row, index) => [
      index + 1,
      row.student_name,
      row.class_name,
      row.total_hadir,
      row.total_izin,
      row.total_sakit,
      row.total_alpa,
      formatRate(row.persentase_hadir),
      statusLabel(row.status_kunci),
    ]),
    sheetName: 'Rekap Siswa',
    subtitle: `Periode: ${input.periodLabel} | Kelas: ${input.classLabel} | Dicetak: ${exportedAt}`,
    summaryRow: [
      '',
      'TOTAL',
      '',
      totalHadir,
      totalIzin,
      totalSakit,
      totalAlpa,
      formatRate(avgRate),
      '',
    ],
    title: 'REKAPITULASI PRESENSI SISWA',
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
 * Generate and download a styled `.xlsx` spreadsheet of the active TU recap table.
 *
 * @param input - Active recap tab data and metadata.
 */
export async function exportRecapToExcel(input: RecapExportInput): Promise<void> {
  const excelModule = await import('exceljs');
  const ExcelJS = excelModule.default;
  const table = buildRecapExportTable(input);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'IFTER Tata Usaha';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(table.sheetName);
  const columnCount = table.headers.length;

  sheet.mergeCells(1, 1, 1, columnCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = table.title;
  titleCell.font = { bold: true, color: { argb: 'FF173F36' }, size: 14 };
  titleCell.alignment = { horizontal: 'left', vertical: 'middle' };
  sheet.getRow(1).height = 24;

  sheet.mergeCells(2, 1, 2, columnCount);
  const subtitleCell = sheet.getCell(2, 1);
  subtitleCell.value = table.subtitle;
  subtitleCell.font = { color: { argb: 'FF475569' }, size: 10 };
  sheet.getRow(2).height = 18;

  const headerRow = sheet.getRow(4);
  headerRow.values = table.headers;
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.fill = {
      fgColor: { argb: 'FF173F36' },
      pattern: 'solid',
      type: 'pattern',
    };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  for (const [index, values] of table.rows.entries()) {
    const row = sheet.getRow(5 + index);
    row.values = values;
    row.eachCell((cell, colNumber) => {
      const isNumeric = typeof values[colNumber - 1] === 'number';
      cell.alignment = {
        horizontal: isNumeric ? 'center' : 'left',
        vertical: 'middle',
      };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    });
  }

  if (table.summaryRow !== undefined) {
    const summaryRowIndex = 5 + table.rows.length;
    const summaryRow = sheet.getRow(summaryRowIndex);
    summaryRow.values = table.summaryRow;
    summaryRow.eachCell((cell, colNumber) => {
      const isNumeric = typeof table.summaryRow?.[colNumber - 1] === 'number';
      cell.font = { bold: true, color: { argb: 'FF173F36' }, size: 10 };
      cell.fill = {
        fgColor: { argb: 'FFF1F5F9' },
        pattern: 'solid',
        type: 'pattern',
      };
      cell.alignment = {
        horizontal: isNumeric ? 'center' : 'left',
        vertical: 'middle',
      };
      cell.border = {
        bottom: { style: 'medium', color: { argb: 'FF94A3B8' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        top: { style: 'thin', color: { argb: 'FF94A3B8' } },
      };
    });
  }

  for (const [index, width] of table.columnWidths.entries()) {
    const col = sheet.getColumn(index + 1);
    col.width = width;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, `${table.fileNameBase}.xlsx`);
}

/**
 * Generate and download a formatted `.pdf` report of the active TU recap table.
 *
 * @param input - Active recap tab data and metadata.
 */
export async function exportRecapToPdf(input: RecapExportInput): Promise<void> {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default;
  const table = buildRecapExportTable(input);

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

  const body: (string | number)[][] = [...table.rows];
  if (table.summaryRow !== undefined) {
    body.push(table.summaryRow);
  }

  autoTable(doc, {
    alternateRowStyles: { fillColor: [248, 250, 252] },
    body,
    didParseCell(hookData) {
      if (
        table.summaryRow !== undefined &&
        hookData.section === 'body' &&
        hookData.row.index === body.length - 1
      ) {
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
  const lastTableY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 60;
  const signatureY = lastTableY + 14;
  if (signatureY + 24 < pageHeight) {
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Mengetahui,', pageWidth - 58, signatureY);
    doc.text('Tata Usaha Sekolah', pageWidth - 58, signatureY + 5);
    doc.text('( ______________________ )', pageWidth - 62, signatureY + 22);
  }

  doc.save(`${table.fileNameBase}.pdf`);
}
