import { Eye } from 'lucide-react';

/**
 * Shared read-only monitoring notice shown to Principal (Kepala Sekolah) users across Kedisiplinan views.
 */
export function DisciplineReadOnlyBanner() {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2.5 rounded-xl border border-pine-deep/20 bg-pine-light/40 px-4 py-2.5 text-xs font-medium text-pine-deep print:hidden"
    >
      <Eye className="size-4 shrink-0 text-pine-deep" />
      <span>
        <strong className="font-bold">Mode Pantauan Kepala Sekolah (Hanya Baca):</strong> Anda dapat
        melihat riwayat kedisiplinan, profil poin siswa, serta mengekspor/mencetak laporan tanpa
        mengubah data operasional Kesiswaan.
      </span>
    </div>
  );
}
