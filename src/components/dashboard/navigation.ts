export type DashboardRole = 'admin' | 'guru' | 'kepsek' | 'tu' | 'kesiswaan';

export type NavBadgeTone =
  | 'amber'
  | 'sick'
  | 'permission'
  | 'error'
  | 'pine'
  | 'muted'
  | 'surface'
  | 'present';

export type NavSubItem = {
  icon: string;
  label: string;
  href: string;
};

export type NavItem = {
  icon: string;
  label: string;
  labelKey?:
    | 'nav_teacher_attendance'
    | 'nav_staff_attendance'
    | 'nav_student_daily_attendance'
    | 'nav_master_data'
    | 'nav_master_students'
    | 'nav_master_staff'
    | 'nav_student_letters'
    | 'nav_master_subjects';
  href?: string;

  badge?: { label: string; tone: NavBadgeTone; box?: boolean };
  dot?: 'amber' | 'absent';
  arrow?: boolean;
  /**
   * Nested destinations rendered as an indented list under this row. Used by the admin "Draft"
   * workspace, whose sub-pages used to live in the in-page master-data tab bar.
   */
  children?: NavSubItem[];
};

type NavSection = {
  title: string;
  items: NavItem[];
};

export type RoleCallout = { kind: 'mandate'; title: string; text: string };

export type RoleConfig = {
  workspace: string;
  activeClassName: string;
  activeIconClassName: string;
  sections: NavSection[];
  callout?: RoleCallout;
  user: { avatarClassName: string };
  headerRole: string;
};

export const roleConfigs: Record<DashboardRole, RoleConfig> = {
  admin: {
    workspace: 'Admin Workspace',
    activeClassName: 'bg-pine-hover text-on-primary',
    activeIconClassName: 'text-amber-gold',
    headerRole: 'Admin',
    user: {
      avatarClassName: 'bg-amber-gold text-pine-deep',
    },
    sections: [
      {
        title: 'Pusat Kendali',
        items: [
          {
            icon: 'dashboard',
            label: 'Dashboard Utama',
            href: '/dashboard',
            dot: 'amber',
          },
          {
            icon: 'pending_actions',
            label: 'Audit Log',
            href: '/dashboard/audit-log',
          },
        ],
      },
      {
        title: 'Draft',
        items: [
          {
            icon: 'description',
            label: 'Master Data',
            children: [
              {
                icon: 'dashboard',
                label: 'Ringkasan',
                href: '/dashboard/master-data',
              },
              {
                icon: 'menu_book',
                label: 'Mata Pelajaran',
                href: '/dashboard/master-data/mata-pelajaran',
              },
              {
                icon: 'calendar_month',
                label: 'Tahun Ajaran',
                href: '/dashboard/master-data/tahun-ajaran',
              },
              {
                icon: 'groups',
                label: 'Siswa & Rombel',
                href: '/dashboard/master-data/siswa',
              },
              {
                icon: 'badge',
                label: 'Guru & Pegawai',
                href: '/dashboard/master-data/guru-pegawai',
              },
              {
                icon: 'event_note',
                label: 'Kalender Akademik',
                href: '/dashboard/master-data/kalender',
              },
              {
                icon: 'swap_vert',
                label: 'Import & Export',
                href: '/dashboard/master-data/import-export',
              },
              {
                icon: 'account_balance',
                label: 'Profil Sekolah',
                href: '/dashboard/master-data/profil-sekolah',
              },
            ],
          },
        ],
      },
      {
        title: 'Presensi & Regulasi',
        items: [
          { icon: 'summarize', label: 'Rekap Bulanan & Verifikasi', href: '/dashboard/rekap' },
          { icon: 'qr_code_scanner', label: 'Scan QR Kehadiran', href: '/dashboard/scan-qr' },
        ],
      },
    ],
  },
  guru: {
    workspace: 'Wali Kelas Portal',
    activeClassName: 'bg-amber-gold font-semibold text-pine-deep shadow-sm',
    activeIconClassName: '',
    headerRole: 'Guru',
    user: {
      avatarClassName: 'bg-status-present text-pine-deep',
    },
    sections: [
      {
        title: 'Aktivitas Mengajar',
        items: [
          {
            icon: 'description',
            label: '',
            labelKey: 'nav_student_letters',
            href: '/dashboard/surat',
          },
          { icon: 'history', label: 'Riwayat Presensi Saya', href: '/dashboard/riwayat-presensi' },
          { icon: 'co_present', label: 'Dashboard Guru', href: '/dashboard/guru' },
          {
            icon: 'checklist_rtl',
            label: 'Presensi Kelas Binaan',
            href: '/dashboard/presensi',
          },
          {
            icon: 'history',
            label: 'Riwayat & Rekap Kelas',
            href: '/dashboard/presensi/histori',
          },
        ],
      },
      {
        title: 'Perwalian Siswa',
        items: [
          {
            icon: 'group',
            label: 'Data Siswa Kelas Saya',
            href: '/dashboard/siswa-kelas',
          },
        ],
      },
      {
        title: 'Presensi Pribadi',
        items: [
          {
            icon: 'qr_code_scanner',
            label: '',
            labelKey: 'nav_teacher_attendance',
            href: '/dashboard/absen',
          },
        ],
      },
    ],
    callout: {
      kind: 'mandate',
      title: 'Lingkup Mandat',
      text: 'Guru dapat mencatat presensi siswa pada kelas yang ditugaskan oleh admin.',
    },
  },
  kepsek: {
    workspace: 'Executive Suite',
    activeClassName: 'bg-pine-hover text-on-primary',
    activeIconClassName: 'text-amber-gold',
    headerRole: 'Kepala Sekolah',
    user: {
      avatarClassName: 'bg-secondary-fixed text-amber-dark',
    },
    sections: [
      {
        title: 'Ikhtisar Institusi',
        items: [{ icon: 'insights', label: 'Dashboard Eksekutif', href: '/dashboard?role=kepsek' }],
      },
      {
        title: 'Evaluasi & Pengawasan',
        items: [
          { icon: 'qr_code_scanner', label: 'Scan QR Kehadiran', href: '/dashboard/scan-qr' },
          {
            icon: 'supervisor_account',
            label: 'Evaluasi Kehadiran & Guru',
            href: '/dashboard/rekap',
          },
          {
            icon: 'gavel',
            label: 'Pantauan Kedisiplinan & SP',
            href: '/dashboard/kedisiplinan?role=kepsek',
          },
          {
            icon: 'table_view',
            label: 'Matriks Kedisiplinan Kelas',
            href: '/dashboard/kedisiplinan/matriks?role=kepsek',
          },
          {
            icon: 'rule',
            label: 'Jenis Pelanggaran',
            href: '/dashboard/kedisiplinan/jenis-pelanggaran?role=kepsek',
          },
        ],
      },
    ],
  },
  tu: {
    workspace: 'Logistik & TU',
    activeClassName: 'bg-pine-hover text-on-primary',
    activeIconClassName: 'text-amber-gold',
    headerRole: 'Tata Usaha',
    user: {
      avatarClassName: 'bg-status-permission text-pine-deep',
    },
    sections: [
      {
        title: 'Layanan Administrasi',
        items: [
          { icon: 'edit_calendar', label: 'Status Staf Manual', href: '/dashboard/status-staf' },
          { icon: 'receipt_long', label: 'Dashboard Layanan TU', href: '/dashboard?role=tu' },
          { icon: 'summarize', label: 'Rekap Absensi Siswa', href: '/dashboard/rekap' },
          { icon: 'qr_code_2', label: 'Presensi Guru dengan QR', href: '/dashboard/qr' },
          { icon: 'qr_code_scanner', label: 'Scan QR Kehadiran', href: '/dashboard/scan-qr' },
        ],
      },
    ],
  },
  kesiswaan: {
    workspace: 'Kesiswaan & BK Workspace',
    activeClassName: 'bg-pine-hover text-on-primary font-medium',
    activeIconClassName: 'text-amber-gold',
    headerRole: 'Bagian Kesiswaan & Tata Tertib',
    user: {
      avatarClassName: 'bg-amber-gold text-pine-deep',
    },
    sections: [
      {
        title: 'Pusat Tata Tertib',
        items: [
          {
            icon: 'gavel',
            label: 'Dashboard Kedisiplinan',
            href: '/dashboard/kedisiplinan',
            dot: 'amber',
          },
          {
            icon: 'rule',
            label: 'Jenis Pelanggaran',
            href: '/dashboard/kedisiplinan/jenis-pelanggaran',
          },
          {
            icon: 'checklist_rtl',
            label: 'Pemeriksaan Harian',
            href: '/dashboard/kedisiplinan/pemeriksaan',
            badge: { label: 'Kelas', tone: 'present' },
          },
          {
            icon: 'menu_book',
            label: 'Buku Pedoman Tata Tertib',
            href: '/dashboard/kedisiplinan/pedoman',
          },
        ],
      },
      {
        title: 'Presensi',
        items: [
          {
            icon: 'qr_code_scanner',
            label: '',
            labelKey: 'nav_staff_attendance',
            href: '/dashboard/absen',
          },
        ],
      },
      {
        title: 'Monitoring & Bimbingan (BK)',
        items: [
          {
            icon: 'warning',
            label: 'Pembinaan & SP',
            href: '/dashboard/kedisiplinan/waspada',
            badge: { label: 'Pantau', tone: 'error' },
          },
          {
            icon: 'mark_email_read',
            label: 'Pemanggilan Orang Tua',
            href: '/dashboard/kedisiplinan/panggilan',
          },
          {
            icon: 'history_edu',
            label: 'Rekam Bimbingan BK',
            href: '/dashboard/kedisiplinan/bimbingan',
          },
        ],
      },
      {
        title: 'Laporan & Matriks',
        items: [
          {
            icon: 'table_view',
            label: 'Matriks Kedisiplinan',
            href: '/dashboard/kedisiplinan/matriks',
            badge: { label: 'CSV', tone: 'surface', box: true },
          },
        ],
      },
    ],
  },
};
