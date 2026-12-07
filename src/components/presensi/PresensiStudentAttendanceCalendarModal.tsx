import { useState } from 'react';

/**
 * Attendly student daily attendance calendar modal component converted 1:1 from HTML spec.
 */
export function PresensiStudentAttendanceCalendarModal() {
  const [isOpen, setIsOpen] = useState(true);
  const [activePopoverDate, setActivePopoverDate] = useState<number | null>(19);
  const [newStatus, setNewStatus] = useState<'Hadir' | 'Terlambat' | 'Izin' | 'Sakit' | 'Alpa'>(
    'Sakit',
  );
  const [reason, setReason] = useState('Klarifikasi Wali Murid / Surat Susulan');
  const [notes, setNotes] = useState(
    'Surat dokter susulan diserahkan wali murid via WhatsApp pada 20 Okt. Siswa mengalami demam tinggi.',
  );

  if (!isOpen) {
    return (
      <div className="flex justify-center p-8">
        <button
          onClick={() =>{  setIsOpen(true); }}
          className="rounded-xl bg-[#173F36] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#12322b]"
          type="button"
        >
          Buka Modal Kalender Presensi Siswa
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all duration-200">
        <header className="flex flex-col justify-between gap-4 bg-[#173F36] px-6 py-4 text-white md:flex-row md:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-[#E57373] text-lg font-bold text-white shadow-inner">
              FM
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl leading-tight font-bold tracking-tight text-white">
                  Fajar Maulana
                </h1>
                <span className="inline-flex items-center rounded bg-amber-400 px-2 py-0.5 text-xs font-semibold text-amber-950">
                  Perlu Perhatian
                </span>
              </div>
              <p className="mt-1 flex items-center gap-2 text-xs text-slate-300">
                <span>
                  NIS: <strong className="font-medium text-white">00829106</strong>
                </span>
                <span>•</span>
                <span>Kelas VIII A</span>
                <span>•</span>
                <span className="rounded bg-[#245248] px-2 py-0.5 text-[11px] font-medium text-white">
                  Oktober 2026 • 1–31 Oktober
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <div className="flex items-center gap-1.5 rounded-lg border border-[#23584c] bg-[#102d27] p-1.5">
              <span className="rounded bg-white px-2 py-1 text-xs font-semibold text-slate-800 shadow-sm">
                Hadir: 15
              </span>
              <span className="rounded bg-amber-300 px-2 py-1 text-xs font-semibold text-amber-900 shadow-sm">
                Terlambat: 3
              </span>
              <span className="rounded bg-sky-200 px-2 py-1 text-xs font-semibold text-sky-900 shadow-sm">
                Izin: 0
              </span>
              <span className="rounded bg-yellow-200 px-2 py-1 text-xs font-semibold text-yellow-900 shadow-sm">
                Sakit: 1
              </span>
              <span className="rounded bg-rose-300 px-2 py-1 text-xs font-semibold text-rose-950 shadow-sm">
                Alpa: 2
              </span>
            </div>
            <button
              onClick={() =>{  setIsOpen(false); }}
              aria-label="Tutup Dialog"
              className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg bg-[#245248] text-slate-200 transition-colors hover:bg-[#2c6357] hover:text-white focus:ring-2 focus:ring-white/40 focus:outline-none"
              type="button"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  d="M6 18L18 6M6 6l12 12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                />
              </svg>
            </button>
          </div>
        </header>

        <main className="relative bg-slate-50/50 p-6">
          <div className="mb-2 grid grid-cols-7 gap-2 text-center">
            <div className="py-1 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              SENIN
            </div>
            <div className="py-1 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              SELASA
            </div>
            <div className="py-1 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              RABU
            </div>
            <div className="py-1 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              KAMIS
            </div>
            <div className="py-1 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              JUMAT
            </div>
            <div className="py-1 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              SABTU
            </div>
            <div className="py-1 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              MINGGU
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2.5">
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-100/70 p-2 opacity-60">
              <span className="text-xs font-semibold text-slate-400">28</span>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-100/70 p-2 opacity-60">
              <span className="text-xs font-semibold text-slate-400">29</span>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-100/70 p-2 opacity-60">
              <span className="text-xs font-semibold text-slate-400">30</span>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">1</span>
              <div className="rounded border border-amber-200 bg-amber-50 px-1.5 py-1 text-center text-[10px] font-medium text-amber-800">
                Terlambat • +12m
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">2</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:45
              </div>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-50 p-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">3</span>
              <div className="rounded bg-slate-200/70 px-1.5 py-1 text-center text-[10px] font-normal text-slate-500">
                Libur Akhir Pekan
              </div>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-50 p-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">4</span>
              <div className="rounded bg-slate-200/70 px-1.5 py-1 text-center text-[10px] font-normal text-slate-500">
                Libur Akhir Pekan
              </div>
            </div>

            <div className="min-h-[74px] cursor-pointer rounded-xl border border-rose-200 bg-white p-2 transition hover:border-rose-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-bold text-rose-600">5</span>
              <div className="rounded border border-rose-200 bg-rose-50 px-1 py-1 text-center text-[10px] font-semibold text-rose-700">
                Alpa • Tanpa Ket.
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">6</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:48
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">7</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:42
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">8</span>
              <div className="rounded border border-amber-200 bg-amber-50 px-1.5 py-1 text-center text-[10px] font-medium text-amber-800">
                Terlambat • +08m
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">9</span>
              <div className="rounded border border-yellow-200 bg-yellow-50 px-1.5 py-1 text-center text-[10px] font-medium text-yellow-800">
                Sakit • Surat Dokter
              </div>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-50 p-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">10</span>
              <div className="rounded bg-slate-200/70 px-1.5 py-1 text-center text-[10px] font-normal text-slate-500">
                Libur Akhir Pekan
              </div>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-50 p-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">11</span>
              <div className="rounded bg-slate-200/70 px-1.5 py-1 text-center text-[10px] font-normal text-slate-500">
                Libur Akhir Pekan
              </div>
            </div>

            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">12</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:50
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">13</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:44
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">14</span>
              <div className="rounded border border-amber-200 bg-amber-50 px-1.5 py-1 text-center text-[10px] font-medium text-amber-800">
                Terlambat • +15m
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">15</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:47
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">16</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:41
              </div>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-50 p-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">17</span>
              <div className="rounded bg-slate-200/70 px-1.5 py-1 text-center text-[10px] font-normal text-slate-500">
                Libur Akhir Pekan
              </div>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-50 p-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">18</span>
              <div className="rounded bg-slate-200/70 px-1.5 py-1 text-center text-[10px] font-normal text-slate-500">
                Libur Akhir Pekan
              </div>
            </div>

            {/* Date 19 with Popover */}
            <div className="relative z-30 min-h-[74px] cursor-pointer rounded-xl border-2 border-[#173F36] bg-amber-50/40 p-2 shadow-md ring-2 ring-[#173F36]/20">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[#173F36]">19</span>
                <span className="inline-flex items-center gap-0.5 rounded bg-[#173F36] px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white shadow-xs">
                  <svg
                    className="h-2.5 w-2.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                    />
                  </svg>
                  EDIT
                </span>
              </div>
              <div className="rounded border border-rose-200 bg-rose-50 px-1 py-1 text-center text-[10px] font-semibold text-rose-700">
                Alpa • Tanpa Ket.
              </div>

              {activePopoverDate === 19 && (
                <div className="absolute top-[calc(100%+10px)] left-0 z-50 w-[390px] cursor-default rounded-2xl border border-slate-300/90 bg-white p-4 text-left shadow-2xl transition-all duration-200 sm:left-auto sm:w-[430px] sm:-translate-x-12">
                  <div className="absolute -top-2 left-6 h-4 w-4 rotate-45 transform border-t border-l border-slate-300 bg-white sm:left-16" />

                  <div className="relative z-10 mb-3 flex items-start justify-between border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                        <h3 className="text-sm font-bold tracking-tight text-slate-900">
                          Koreksi Presensi — 19 Okt 2026
                        </h3>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        Fajar Maulana • NIS: 00829106 • Kelas VIII A
                      </p>
                    </div>
                    <button
                      onClick={() =>{  setActivePopoverDate(null); }}
                      type="button"
                      className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                      aria-label="Tutup Popover"
                    >
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          d="M6 18L18 6M6 6l12 12"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                        />
                      </svg>
                    </button>
                  </div>

                  <div className="mb-3.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                        Pilih Status Baru
                      </label>
                      <span className="text-[10px] text-slate-500">
                        Status asal: <strong className="font-semibold text-rose-600">Alpa</strong>
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
                      {(['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>{  setNewStatus(st); }}
                          className={`flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-semibold transition-all ${
                            newStatus === st
                              ? 'bg-[#173F36] font-bold text-white shadow-sm ring-1 ring-[#173F36]'
                              : 'text-slate-600 hover:bg-white/80'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${st === 'Hadir' ? 'bg-emerald-500' : st === 'Terlambat' ? 'bg-amber-500' : st === 'Izin' ? 'bg-sky-500' : st === 'Sakit' ? 'bg-yellow-300' : 'bg-rose-500'}`}
                          />
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="mb-1 block text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                      Alasan Koreksi Presensi
                    </label>
                    <select
                      value={reason}
                      onChange={(e) =>{  setReason(e.target.value); }}
                      className="w-full cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-[#173F36]/40 focus:outline-none"
                    >
                      <option>Klarifikasi Wali Murid / Surat Susulan</option>
                      <option>Koreksi Manual Wali Kelas</option>
                      <option>Dispensasi Kegiatan Sekolah / Lomba</option>
                      <option>Kendala Mesin Presensi / Kartu RFID Rusak</option>
                    </select>
                  </div>

                  <div className="mb-3">
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                        Catatan / Keterangan
                      </label>
                      <span className="text-[10px] text-slate-400">Wajib diisi</span>
                    </div>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) =>{  setNotes(e.target.value); }}
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2 text-xs leading-relaxed font-normal text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#173F36]/40 focus:outline-none"
                      placeholder="Tambahkan keterangan koreksi..."
                    />
                  </div>

                  <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-200/90 bg-emerald-50/70 p-2">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.8"
                          />
                        </svg>
                      </div>
                      <div className="truncate">
                        <p className="truncate text-xs font-semibold text-emerald-950">
                          surat_dokter_fajar_19okt.pdf
                        </p>
                        <p className="text-[10px] text-emerald-700">240 KB • Terverifikasi</p>
                      </div>
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        className="px-1 py-0.5 text-[10px] font-semibold text-emerald-800 underline hover:text-emerald-950"
                      >
                        Ganti
                      </button>
                      <button
                        type="button"
                        className="px-1 py-0.5 text-[10px] font-semibold text-rose-600 hover:text-rose-800"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>

                  <div className="mb-3 flex items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-2 py-1.5 text-[10px] text-slate-500">
                    <svg
                      className="h-3.5 w-3.5 flex-shrink-0 text-slate-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                      />
                    </svg>
                    <span className="leading-tight">
                      Dicatat:{' '}
                      <strong className="font-medium text-slate-700">Siti Wahyuni, S.Pd.</strong>{' '}
                      (Wali Kelas) • 24 Okt 2026, 08:30 WIB •{' '}
                      <span className="font-mono text-[9px] text-slate-600">FR-E06</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2">
                    <button
                      onClick={() =>{  setActivePopoverDate(null); }}
                      type="button"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-800"
                    >
                      Batal
                    </button>
                    <button
                      onClick={() =>{  setActivePopoverDate(null); }}
                      type="button"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#173F36] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#12322b]"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          d="M5 13l4 4L19 7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.2"
                        />
                      </svg>
                      Simpan Koreksi
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">20</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:46
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">21</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:43
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">22</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:49
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">23</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:40
              </div>
            </div>
            <div className="relative min-h-[74px] rounded-xl border-2 border-amber-400 bg-amber-50/60 p-2 shadow-sm">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900">24</span>
                <span className="py-0.2 rounded bg-amber-400 px-1.5 text-[9px] font-extrabold tracking-wider text-amber-950 uppercase">
                  HARI INI
                </span>
              </div>
              <div className="rounded bg-slate-200/70 px-1.5 py-1 text-center text-[10px] font-normal text-slate-500">
                Libur Akhir Pekan
              </div>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-50 p-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">25</span>
              <div className="rounded bg-slate-200/70 px-1.5 py-1 text-center text-[10px] font-normal text-slate-500">
                Libur Akhir Pekan
              </div>
            </div>

            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">26</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:45
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">27</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:44
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">28</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:48
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">29</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:42
              </div>
            </div>
            <div className="min-h-[74px] cursor-pointer rounded-xl border border-slate-200 bg-white p-2 transition hover:border-slate-400 hover:shadow-sm">
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">30</span>
              <div className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-center text-[10px] font-medium text-emerald-800">
                Hadir • 06:46
              </div>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-50 p-2">
              <span className="mb-1.5 block text-xs font-semibold text-slate-500">31</span>
              <div className="rounded bg-slate-200/70 px-1.5 py-1 text-center text-[10px] font-normal text-slate-500">
                Libur Akhir Pekan
              </div>
            </div>
            <div className="min-h-[74px] rounded-xl border border-slate-200/80 bg-slate-100/70 p-2 opacity-60">
              <span className="text-xs font-semibold text-slate-400">1</span>
            </div>
          </div>
        </main>

        <footer className="flex flex-col justify-between gap-4 border-t border-slate-200 bg-white px-6 py-4 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Legenda:</span>
            <div className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span>Hadir</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              <span>Terlambat</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              <span>Izin</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
              <span>Sakit</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              <span>Alpa</span>
            </div>
            <span className="hidden text-slate-300 sm:inline">•</span>
            <div className="flex items-center gap-1.5 text-slate-500">
              <svg
                className="h-3.5 w-3.5 text-slate-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                />
              </svg>
              <span className="italic">Klik tanggal untuk koreksi presensi</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
            <button
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              type="button"
            >
              Ekspor PDF Siswa
            </button>
            <button
              className="inline-flex items-center gap-2 rounded-lg bg-[#173F36] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#12322b]"
              type="button"
            >
              Hubungi Wali Murid
            </button>
            <button
              onClick={() =>{  setIsOpen(false); }}
              className="rounded-lg border border-slate-200 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-200"
              type="button"
            >
              Tutup
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
