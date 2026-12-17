import type { ViolationTypeRecord } from '@/services/disciplineApi';

/**
 * Generate and download the official SD Islam Bakti Asih Discipline Handbook as a PDF.
 *
 * @param violationTypes - Violation rule catalog records to include in the table.
 * @param filename - Output PDF filename.
 */
export async function downloadHandbookPdf(
  violationTypes?: ViolationTypeRecord[],
  filename = 'Buku_Pedoman_Disiplin_SD_Bakti_Asih.pdf',
) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ format: 'a4', orientation: 'portrait', unit: 'mm' });
  doc.setFontSize(14);
  doc.setTextColor(23, 63, 54);
  doc.text('Buku Pedoman Tata Tertib & Sanksi', 14, 18);

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text('SD Islam Bakti Asih • Kesiswaan & Bimbingan Konseling', 14, 24);
  doc.text(
    'Ambang Batas: Pembinaan >=15 | Panggilan Ortu >=30 | SP1 >=50 | SP2 >=75 | SP3 >=100 poin',
    14,
    31,
  );

  const activeRules = (violationTypes ?? []).filter((item) => item.is_active);
  if (activeRules.length > 0) {
    autoTableModule.default(doc, {
      startY: 37,
      head: [['Kode', 'Kategori', 'Jenis Pelanggaran', 'Bobot Poin']],
      body: activeRules.map((item) => [
        item.kode,
        item.kategori.toUpperCase(),
        item.nama,
        `+${item.poin_default}`,
      ]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [23, 63, 54] },
    });
  }

  doc.save(filename);
}
