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
    | 'nav_letter_submission'
    | 'nav_letter_review'
    | 'nav_master_subjects';
  href?: string;

  badge?: { label: string; tone: NavBadgeTone; box?: boolean };
  dot?: 'amber' | 'absent';
  arrow?: boolean;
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
        title: 'Master Data & Rombel',
        items: [
          {
            icon: 'database',
            label: '',
            labelKey: 'nav_master_data',
            href: '/dashboard/master-data',
          },
          {
            icon: 'groups',
            label: '',
            labelKey: 'nav_master_students',
            href: '/dashboard/master-data#classes',
          },
          {
            icon: 'badge',
            label: '',
            labelKey: 'nav_master_staff',
            href: '/dashboard/master-data#staff',
          },
          {
            icon: 'assignment_ind',
            label: '',
            labelKey: 'nav_master_subjects',
            href: '/dashboard/master-data#subjects',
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
          { icon: 'approval', label: '', labelKey: 'nav_letter_review', href: '/dashboard/surat' },
          { icon: 'history', label: 'Riwayat Presensi Saya', href: '/dashboard/riwayat-presensi' },
          { icon: 'co_present', label: 'Dashboard Guru', href: '/dashboard?role=guru' },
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
      {
        title: 'Dokumen & Arsip Cetak',
        items: [
          {
            icon: 'description',
            label: '',
            labelKey: 'nav_letter_submission',
            href: '/dashboard/surat',
          },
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
            icon: 'qr_code_scanner',
            label: '',
            labelKey: 'nav_staff_attendance',
            href: '/dashboard/absen',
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
    callout: {
      kind: 'mandate',
      title: 'Mandat Kesiswaan',
      text: 'Bertanggung jawab penuh atas penegakan tata tertib sekolah, checklist atribut kelas, dan pemanggilan orang tua siswa.',
    },
  },
};
