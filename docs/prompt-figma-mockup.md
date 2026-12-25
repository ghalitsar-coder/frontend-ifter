# Prompt Figma AI — Mockup Apply "Attendly"

Dokumen kerja untuk menghasilkan mockup 6 halaman kunci ke Figma AI
(Figma Make / First Draft). Setiap prompt berdiri sendiri — tempel satu per satu.

---

## Cara pakai

1. **Kalibrasi dulu.** Jalankan hanya Prompt 1. Koreksi hasilnya sampai cocok.
2. Setelah gaya terkunci, jalankan Prompt 2–6. Konsistensi lebih penting
   daripada hasil terbaik per halaman.
3. Ekspor: pilih frame → *Export PNG @2x*. Taruh di `mockup/` laporan.

**Kalau hasil pertama meleset:** jangan tulis ulang dari nol. Tambahkan koreksi
di akhir prompt, mis. `Keep the layout but make the sidebar darker (#173f36).`

---

## Design token — tempel di setiap prompt

Figma AI tidak membaca variabel proyek Anda, jadi token harus ditulis eksplisit.
Blok ini dipakai di semua prompt:

```
Palette:
- Pine deep   #173f36  (sidebar, primary button, headings)
- Pine hover  #1f4f44
- Amber gold  #f2c96c  (accent, warning, CTA highlight)
- Canvas      #f8f9f8  (page background)
- Card        #ffffff  (surfaces, 12px radius, 1px border #e6e6e2)
- Text        #191c1c  (primary)
- Text muted  #414846  (secondary)

Status pastel (badge background):
- Hadir      #c5dcd8
- Sakit      #e9d9a7
- Izin       #c7d5e5
- Alpa       #e7b9b9

Type: Inter. Headline 36–48px/700, tracking -0.02em.
Body 14–16px/400. Label 12–13px/500.
Radius 8px (small), 12px (cards), 999px (pills).
Shadow: soft, 0 1px 3px rgba(0,0,0,0.06).
Density: comfortable, 24px card padding, 16px gaps.
```

---

## Prompt 1 — Landing page

```
Design a desktop landing page (1440×900) for "Attendly", an Indonesian school
attendance and administration system for SD/SMP. Audience: principals and
school administrators. Language: Bahasa Indonesia.

[PALETTE BLOCK]

Layout, top to bottom:
1. Navbar: "A" wordmark in an amber rounded square + "Attendly" wordmark with
   "LOGISTIK & ADMINISTRASI" in small caps beneath. Menu: Fitur, Alur Kerja,
   Harga, Dokumentasi. Right: "Masuk" text link + "Coba Demo" primary button
   (pine deep).
2. Hero, two columns. Left: eyebrow pill "Sistem Presensi Sekolah", H1
   "Presensi dan Kedisiplinan Siswa dalam Satu Dasbor", one paragraph of body
   text, two buttons ("Mulai Sekarang" pine, "Lihat Demo" outline). Right: a
   floating product card showing an attendance table with 3 student rows and
   pastel status badges (Hadir/Sakit/Izin/Alpa).
3. Three feature cards: "Presensi QR", "Rekap Otomatis", "Kedisiplinan & BK".
   Each: small icon in a pastel square, title, two lines of body text.
4. Trust strip: "Dipercaya 120+ sekolah dasar" with 4 gray logo placeholders.
5. Footer: 4 columns of links, muted text on canvas background.

Style: calm, institutional, generous whitespace. No glassmorphism, no gradients.
Rounded but not playful. Think government-grade SaaS.
```

---

## Prompt 2 — Login (pemilihan peran)

```
Design a desktop login screen (1440×900) for "Attendly" school system.

[PALETTE BLOCK]

Layout: two columns, 55/45 split.
Left panel (45%, pine deep #173f36 background):
- "A" wordmark + Attendly wordmark in white at top.
- Centered quote in white, headline 32px: "Satu sistem untuk presensi,
  kedisiplinan, dan administrasi sekolah."
- Beneath, three small role chips with icons, semi-transparent white outline:
  "Guru", "Tata Usaha", "Kesiswaan".
- Fine subtle texture only — no photo, no illustration.

Right panel (55%, white):
- Card 400px wide, vertically centered. Card radius 16px, no heavy shadow.
- Heading "Masuk ke Akun Anda" 24px/700.
- Subtext "Gunakan akun yang diberikan admin sekolah." muted 14px.
- Role selector at top of card: three segmented pills (Guru | Tata Usaha |
  Kesiswaan), selected pill filled pine deep with white text.
- Field "Username atau NIP" — 44px height, radius 12px, 1px border #e1e1dd,
  leading person icon muted.
- Field "Kata Sandi" — same, trailing eye icon.
- Row: checkbox "Ingat saya" + link "Lupa kata sandi?" right-aligned, 13px.
- Primary button full width, 44px, pine deep, "Masuk".
- Divider "atau" with hairlines.
- Secondary outline button "Daftarkan Sekolah Baru".
- Footer micro-text 12px muted: "Butuh bantuan? Hubungi admin sekolah Anda."

Style: confident, uncluttered. One focal point.
```

---

## Prompt 3 — Presensi kelas (guru)

```
Design a desktop dashboard screen (1440×900) for a teacher taking class
attendance in "Attendly".

[PALETTE BLOCK]

App shell:
- Left sidebar 264px, pine deep #173f36, full height. White text at 70% opacity
  for inactive items, 100% for active. Active item has a lighter pine pill
  background #1f4f44.
- Sidebar sections with muted 11px uppercase gray-green headers:
  "AKTIVITAS MENGAJAR" → Dashboard Guru, Presensi Kelas Binaan (active, with
  amber badge "2 Belum"), Riwayat & Rekap Kelas.
  "PERWALIAN SISWA" → Data Siswa Kelas Saya, Laporan Rapor & Absen.
  "PRESENSI PRIBADI" → Absensi guru.
  Bottom: avatar circle + "Siti Wahyuni, S.Pd." + "Wali Kelas VII-A" muted.
- Top bar 72px white: school name "SD Islam Bakti Asih" bold with a small pill
  "TA 2026/2027 Ganjil", below it a date line with calendar icon. Right: search
  field (rounded 999px, 320px, placeholder "Cari NIS, Siswa, Guru..."),
  bell icon, user chip.

Main content (canvas #f8f9f8, 24px padding):
- Slim amber-tinted info banner across the top: "Mode demo: acuan reset diambil
  saat halaman pertama dibuka", right side two ghost buttons "Rekam acuan",
  "Reset data".
- Breadcrumb row: "← Kembali ke Daftar Kelas / Presensi Harian". Right: green
  dot + "Sesi Aktif Sedang Berjalan (0%)".
- Hero card (white, radius 16px): "TAHUN AJARAN 2026/2027 · Semester Ganjil"
  tiny caps, then H1 "Kelas 1A" 36px bold + "Wali Kelas: Ibu Sari" muted.
  Row of selectors: TA dropdown, segmented Ganji/Genap, month "Desember", day
  "8", "Ruang Kelas 204" with icon. Far right: dark pine button
  "Tandai Siswa Hadir" with check icon and a small refresh icon button.
- Dark pine band card: bell icon in amber circle, "Sesi Presensi Sedang
  Berlangsung" white bold, below "0 dari 3 siswa telah diabsen (0%)".
  Right: amber button "Tandai 3 Siswa Hadir" + outline button "Fokus Siswa".
- Stat row, 5 cards: TOTAL SISWA (dark pine, "3"), Belum Tercatat (amber tint,
  "3", warning!), Hadir (mint #c5dcd8 tint), Sakit (yellow tint), Izin (blue
  tint), Alpa (red tint). Each shows big number + small percentage.
- Table (white card): header "NO. | NIS | BIODATA & INFORMASI SISWA | STATUS
  PRESENSI SISWA | KETERANGAN". Three rows: Aisyah Putri/0001/P, Budi
  Santoso/0002/L, Citra Lestari/0003/P. Avatar initials in pastel circles
  (AP/BS/CL). Status cell: 4 small radio pills — Hadir (selected, mint fill),
  Izin, Sakit, Alpa.
- Sticky bottom bar, white, top border: left "0 / 3 Siswa", center outline
  "Simpan Sementara", right amber-gold primary "Tandai Siswa Hadir & Simpan".

Style: data-dense but calm. Numbers legible at a glance. No decorative art.
```

---

## Prompt 4 — Kedisiplinan (kesiswaan)

```
Design a desktop dashboard screen (1440×900) for the school discipline module
in "Attendly".

[PALETTE BLOCK]

Same app shell as other pages (pine deep sidebar 264px, 72px white top bar).
Sidebar active item: "Dashboard Kedisiplinan" (pill background).
Sidebar sections: "PUSAT TATA TERTIB" → Dashboard Kedisiplinan, Absensi QR,
Pemeriksaan Harian (badge "Kelas"), Buku Pedoman Tata Tertib.
"MONITORING & BIMBINGAN (BK)" → Pembinaan & SP (red badge "Pantau"),
Pemanggilan Orang Tua (badge "2 Siap"), Rekam Bimbingan BK.
"LAPORAN & MATRIKS" → Matriks Kedisiplinan (badge "XLSX").
Bottom user: "Ibu Rina, S.Pd." / "Bagian Kesiswaan & Tata Tertib".

Main content:
- Page header block: tiny caps "Tahun Ajaran 2026/2027 · Semester Ganjil" +
  pill "Modul Kedisiplinan & Poin". H1 "Manajemen Tata Tertib & Poin
  Kedisiplinan" 40px. Subtext 2 lines. Right column: buttons stacked —
  "+ Kategori Tata Tertib", "Ekspor Excel (.xlsx)", "+ Pemeriksaan Kelas
  Harian", and a dark pine primary "+ Catat Pelanggaran Siswa".
- Four KPI cards: "TOTAL BULAN INI / 2 Insiden" (with small red delta "+4
  insiden vs bulan lalu"), "AKUMULASI POIN / 5 Poin", "PERLU TINDAK LANJUT /
  2 Kasus", "SANKSI TERELESAIKAN / 0 Kasus" with a small progress ring 0%.
- Card "KATALOG BOBOT POIN & TINGKATAN SANKSI (BUKU PEDOMAN TATA TERTIB)".
  Right side of header: legend "Ambang Batas: Panggilan Ortu ≥30 poin ·
  SP 1 ≥50 poin · SP 2 ≥75 poin". Below: horizontal wrap grid of compact
  violation chips, 5 per row: code small mono uppercase (ATR-01) + label +
  amber circle with "+3". Examples: ATR-01 Seragam tidak lengkap +3,
  ATR-02 Tidak memakai sepatu +3, ATR-03 Tidak memakai atribut +2,
  KRP-01 Rambut tidak rapi +3, KRP-02 Kuku panjang +2.
- Filter row: search field rounded, dropdowns "Semua Kelas", "Semua Kategori",
  "Semua Status", "Bulan Ini". Below: tab pills "Semua (2)", "Perlu Tindak
  Lanjut 2", "Selesai (0)", "Poin Tinggi ≥30 (0)".
- Table: columns WAKTU KEJADIAN | SISWA & KELAS | KATEGORI & BOBOT |
  KRONOLOGI & LOKASI | GURU. Two rows:
  "2026-11-19 12:36 WIB · BS · Budi Santoso · 1A · NIS 0002 · PRL-01
  Terlambat masuk sekolah (+2) · terlambat · Lokasi: SD Islam Bakti Asih"
  "2026-11-19 12:36 WIB · AP · Aisyah Putri · 1A · NIS 0001 · ATR-01 Seragam
  tidak lengkap (+3) · uji smoke"
  Avatar initials in pastel circles. Category chip pastel-tinted.
  Footer: "Menampilkan 2 dari 42 insiden" + pagination.

Right rail (320px, separate column):
- Card "Perlu Pemanggilan Orang Tua" with badge "2 Siswa", muted explanation,
  then two student rows (avatar, name, class · NIS, amber point pill "3 Poin",
  "Status: Aman", outline link "Tinjau Riwayat Siswa").
- Card "ALUR BIMBINGAN & KONSELING" with numbered steps 1–3.
- Link footer "Unduh Buku Pedoman Tata Tertib (.PDF)".
- Small dark pine status card at bottom: "STATUS SINKRONISASI / Terhubung
  otomatis dengan absensi dan catatan akademik orang tua".

Style: serious, administrative, trustworthy. Pastel badges carry all the color.
```

---

## Prompt 5 — QR presensi pegawai (TU)

```
Design a desktop screen (1440×900) for creating a staff QR attendance session
in "Attendly".

[PALETTE BLOCK]

Same app shell (pine deep sidebar, white 72px top bar). Sidebar active:
"Presensi Guru dengan QR".

Main content, two columns:
Left (wider, ~60%):
- H1 "Presensi Guru dengan QR" + subtext.
- Card "Sesi Aktif": a large QR code centered on white with quiet-zone
  padding, 280×280. Below the QR: a countdown ring showing "24s" with caption
  "Kode berganti otomatis setiap 30 detik". Beneath: pill "Sesi Masuk ·
  07:00–12:00" and pill "Batas terlambat 07:15".
- Row of 3 ghost buttons: "Perbarui kode", "Tutup sesi", "Unduh QR".
Right (~40%):
- Card "Buat Sesi Baru": fields Tipe Sesi (segmented Masuk/Pulang),
  Jam Buka, Jam Tutup, Batas Terlambat, Rotasi (dropdown 30s/60s/statis).
  Primary pine button "Buat Sesi".
- Card "Ringkasan Hari Ini": three stacked stat rows — "Hadir 12",
  "Terlambat 2", "Belum scan 4", each with pastel badge and small bar.

Style: the QR is the hero of the page. Plenty of white space around it.
Calm and operational.
```

---

## Prompt 6 — Rekap bulanan

```
Design a desktop report screen (1440×900) for monthly attendance recap in
"Attendly".

[PALETTE BLOCK]

Same app shell (pine deep sidebar, white 72px top bar). Sidebar active:
"Rekap Absensi Siswa".

Main content:
- Header: tiny caps "Tahun Ajaran 2026/2027 · Semester Ganjil", H1 "Rekap
  Absensi Siswa", subtext. Right: month/year selectors (Desember 2026), class
  dropdown "1A", primary pine "Ekspor Excel", outline "Verifikasi & Kunci".
- Four KPI cards: "Persentase Hadir 96,4%", "Total Hadir 312", "Total Alpa 8",
  "Hari Efektif 22". Persentase card slightly emphasized (pine tint).
- Main table card: "NO. | NIS | NAMA SISWA | HADIR | SAKIT | IZIN | ALPA |
  % HADIR | STATUS". 6–8 rows of students with initials avatars. Percentages
  as small horizontal bars, mint for >90%, amber 75–90%, red <75%. Status
  column: pill "Terkunci" (muted) or "Draft" (amber).
- Right side or below: slim card "Progres Verifikasi" with a segmented progress
  bar and text "18 dari 25 siswa terverifikasi".
- Footer row: "Menampilkan 8 dari 25 siswa" + pagination.

Style: report-like, tabular, quiet. Numbers must read as trustworthy.
No icons beyond table utility.
```

---

## Catatan integritas untuk laporan

Mockup ini dibuat **setelah** implementasi ada, bukan sebelumnya. Saran
penulisan di laporan agar tidak menyesatkan pembaca:

**Hindari:**
> "Gambar 4.1 — Mockup awal halaman presensi sebelum implementasi."

**Pakai:**
> "Gambar 4.1 — Rancangan visual (mockup) halaman presensi, direkonstruksi dari
> implementasi akhir untuk keperluan dokumentasi desain."

Atau, kalau laporan memang membahas proses AI:
> "Gambar 4.1 — Visualisasi rancangan halaman presensi. Antarmuka akhir
> dikembangkan langsung bersama kode; mockup ini disusun untuk mendokumentasikan
> keputusan desainnya."

Keduanya jujur dan tetap memenuhi kebutuhan laporan.

---

## Ekspor untuk laporan

- Figma → pilih frame → panel Export → **PNG, 2x**
- Konsisten 1440×900 untuk semua halaman
- Simpan ke `mockup/01-landing.png` … `mockup/06-rekap.png`
- Kalau perlu PDF: Figma → *File → Export frames to PDF* (satu file, urut)
