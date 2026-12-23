'use client';

import { useQuery } from '@tanstack/react-query';
import { MasterIcon } from '@/components/master-data/MasterIcon';
import { Link } from '@/libs/I18nNavigation';
import { fetchWatchlist } from '@/services/disciplineApi';
import { getHomeroomStudents } from '@/services/presensiApi';
import { listStudentRecaps } from '@/services/recapApi';
import type { StudentRecap } from '@/types/recap';

type HomeroomStudent = Awaited<ReturnType<typeof getHomeroomStudents>>[number];

const TEACHING_SLOTS = [
  { time: '07:30 - 09:00', room: 'Ruang 204', subject: 'Mata Pelajaran 1', status: 'Selesai' },
  { time: '09:15 - 10:45', room: 'Ruang 206', subject: 'Mata Pelajaran 2', status: 'LIVE' },
  {
    time: '11:00 - 12:30',
    room: 'Ruang 301',
    subject: 'Mata Pelajaran 3',
    status: 'Belum Dimulai',
  },
];

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}

function displayDate() {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' }).format(new Date());
}

function homeroomClass(students: HomeroomStudent[]) {
  const [first] = students;
  return first ? first.nama_kelas : undefined;
}

function slotTone(status: string) {
  if (status === 'LIVE') {
    return 'bg-pine-deep text-on-primary';
  }
  if (status === 'Selesai') {
    return 'bg-status-present text-pine-deep';
  }
  return 'bg-surface-container text-text-muted';
}

function recapFor(recaps: StudentRecap[], studentId: number) {
  return recaps.find((recap) => recap.student_id === studentId);
}

function attendanceSummary(recaps: StudentRecap[]) {
  const total = recaps.reduce((sum, recap) => sum + recap.total_dijadwalkan, 0);
  const present = recaps.reduce((sum, recap) => sum + recap.total_hadir, 0);
  const rate = total === 0 ? 0 : Math.round((present / total) * 1000) / 10;
  return { present, rate, total };
}

/**
 * Stitch screen "Dashboard Guru & Wali Kelas" (#01): greeting hero, today's attendance metrics,
 * teaching schedule, homeroom student table, and follow-up panel backed by real API data.
 *
 * @param props - Signed-in teacher's display name.
 * @returns The teacher dashboard workspace.
 */
export function GuruDashboardWorkspace(props: { displayName: string }) {
  const now = new Date();
  const homeroom = useQuery({
    queryKey: ['homeroom-students'],
    queryFn: getHomeroomStudents,
    retry: false,
  });
  const recaps = useQuery({
    queryKey: ['guru-recap', now.getMonth() + 1, now.getFullYear()],
    queryFn: async () => await listStudentRecaps(now.getMonth() + 1, now.getFullYear()),
    retry: false,
  });
  const watchlist = useQuery({
    queryKey: ['guru-watchlist'],
    queryFn: async () => await fetchWatchlist(1),
    retry: false,
  });
  const students = homeroom.data ?? [];
  const studentRecaps = recaps.data ?? [];
  const summary = attendanceSummary(studentRecaps);
  const points = new Map(
    (watchlist.data ?? []).map((item) => [item.student_id, item.total_points]),
  );
  const watch = (watchlist.data ?? [])
    .filter((item) => students.some((student) => student.id === item.student_id))
    .toSorted((a, b) => b.total_points - a.total_points);
  const className = homeroomClass(students);
  const sickCount = studentRecaps.reduce((sum, recap) => sum + recap.total_sakit, 0);

  return (
    <div className="attendly text-body-md text-on-surface">
      <main className="mx-auto flex w-full max-w-[1480px] flex-col gap-8 px-4 py-8 sm:px-6">
        <section className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
          <div className="flex max-w-3xl flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-pine-deep/10 bg-pine-light px-3 py-1 font-caption text-caption font-semibold text-pine-deep">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pine-deep" />
                {displayDate()} • Semester Aktif
              </span>
            </div>
            <h1 className="mt-2 font-headline-lg text-[32px] leading-[1.15] font-extrabold tracking-tight text-text-primary sm:text-[36px]">
              Selamat Datang, {props.displayName}
            </h1>
            <p className="mt-1 font-body-md text-[15px] leading-relaxed text-text-muted">
              {className ? `Wali Kelas ${className}` : 'Portal Wali Kelas'} • Portal Guru &amp; Wali
              Kelas
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-control bg-surface-card px-4 py-2.5 font-label-md text-[13px] font-semibold text-pine-deep shadow-sm hover:bg-surface-container"
              href="/dashboard/presensi"
            >
              <MasterIcon className="text-[18px]" name="fact_check" />+ Mulai Input Absensi Kelas
              Hari Ini
            </Link>
            <Link
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-control bg-surface-card px-4 py-2.5 font-label-md text-[13px] font-semibold text-pine-deep shadow-sm hover:bg-surface-container"
              href="/dashboard/presensi/histori"
            >
              <MasterIcon className="text-[18px]" name="print" />
              Rekap Bulanan Kelas
            </Link>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-4">
          <div className="flex flex-col justify-between gap-4 rounded-[20px] bg-pine-deep p-6 text-on-primary lg:col-span-2">
            <div className="flex items-center justify-between">
              <span className="font-eyebrow text-eyebrow text-on-primary-container uppercase">
                Kehadiran Hari Ini
              </span>
              <MasterIcon className="text-[20px] text-amber-gold" name="how_to_reg" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-headline-xl text-headline-xl leading-none text-amber-gold tabular-nums">
                {recaps.isPending ? '…' : `${summary.rate}%`}
              </span>
              <span className="font-caption text-caption text-on-primary-container">
                dari {students.length} Siswa Terdaftar
              </span>
            </div>
            <p className="font-caption text-caption text-on-primary-container">
              {summary.present} Hadir • {sickCount} Sakit pada rekap bulan ini
            </p>
          </div>
          <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-border-subtle bg-surface-card p-6">
            <div className="flex items-center justify-between">
              <span className="font-eyebrow text-eyebrow text-text-muted uppercase">
                Siswa Perwalian
              </span>
              <MasterIcon className="text-[20px] text-pine-deep" name="groups" />
            </div>
            <p className="font-headline-sm text-headline-sm text-text-primary tabular-nums">
              {homeroom.isPending ? '…' : `${students.length} Siswa`}
            </p>
            <p className="font-caption text-caption text-text-muted">
              {className ? `Kelas ${className}` : 'Belum ada kelas perwalian'}
            </p>
          </div>
          <div className="flex flex-col justify-between gap-4 rounded-[20px] border border-amber-gold bg-amber-surface p-6">
            <div className="flex items-center justify-between">
              <span className="font-eyebrow text-eyebrow text-amber-dark uppercase">
                Pantauan Perilaku
              </span>
              <MasterIcon className="text-[20px] text-amber-dark" name="warning" />
            </div>
            <p className="font-headline-sm text-headline-sm text-text-primary tabular-nums">
              {watchlist.isPending ? '…' : `${watch.length} Siswa`}
            </p>
            <p className="font-caption text-caption text-amber-dark">
              Siswa dengan poin kedisiplinan
            </p>
          </div>
        </section>

        <section className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-label-md text-label-md font-bold text-text-primary">
                Jadwal Mengajar KBM Hari Ini
              </h2>
              <p className="font-caption text-caption text-text-muted">
                {TEACHING_SLOTS.length} Sesi Terjadwal
              </p>
            </div>
            <MasterIcon className="text-[20px] text-pine-deep" name="schedule" />
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {TEACHING_SLOTS.map((slot) => (
              <div
                className="flex flex-col gap-1 rounded-xl border border-border-subtle bg-canvas-base p-4"
                key={slot.time}
              >
                <div className="flex items-center justify-between">
                  <span className="font-caption text-caption text-text-muted">{slot.time}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-caption text-caption font-semibold ${slotTone(slot.status)}`}
                  >
                    {slot.status}
                  </span>
                </div>
                <p className="font-label-md text-label-md font-semibold text-text-primary">
                  {slot.room}
                </p>
                <Link
                  className="inline-flex items-center gap-1 font-caption text-caption font-semibold text-pine-deep hover:text-pine-hover"
                  href="/dashboard/presensi"
                >
                  Buka Lembar Absen
                  <MasterIcon className="text-[14px]" name="arrow_forward" />
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-[20px] border border-border-subtle bg-surface-card">
          <div className="flex flex-col justify-between gap-3 border-b border-border-subtle p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-label-md text-label-md font-bold text-text-primary">
                Daftar Siswa Perwalian {className ?? ''}
              </h2>
              <p className="font-caption text-caption text-text-muted">
                Menampilkan {students.length} siswa aktif kelas perwalian
              </p>
            </div>
            <Link
              className="inline-flex items-center gap-1.5 font-caption text-caption font-semibold text-pine-deep hover:text-pine-hover"
              href="/dashboard/siswa-kelas"
            >
              Lihat Daftar Siswa Selengkapnya
              <MasterIcon className="text-[15px]" name="arrow_forward" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-canvas-base/50">
                  {['Siswa', 'Status Kehadiran', 'Akumulasi Poin', 'Aksi Cepat'].map((label) => (
                    <th
                      className="px-5 py-3.5 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase"
                      key={label}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {homeroom.isPending ? (
                  <tr>
                    <td className="px-5 py-6 text-sm text-text-muted" colSpan={4}>
                      Memuat data siswa…
                    </td>
                  </tr>
                ) : null}
                {!homeroom.isPending && students.length === 0 ? (
                  <tr>
                    <td className="px-5 py-6 text-sm text-text-muted" colSpan={4}>
                      Belum ada siswa aktif di kelas perwalian Anda.
                    </td>
                  </tr>
                ) : null}
                {students.map((student) => {
                  const recap = recapFor(studentRecaps, student.id);
                  const point = points.get(student.id) ?? 0;
                  return (
                    <tr className="hover:bg-canvas-base" key={student.id}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span
                            aria-label={`Avatar ${student.nama}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pine-deep font-caption text-caption font-bold text-amber-gold"
                          >
                            {initialsOf(student.nama)}
                          </span>
                          <div>
                            <p className="font-label-md text-label-md font-semibold text-text-primary">
                              {student.nama}
                            </p>
                            <p className="font-caption text-caption text-text-muted tabular-nums">
                              NISN: {student.nisn ?? '—'} • NIS {student.nis ?? '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-caption text-caption text-text-muted">
                        {recap
                          ? `Hadir ${recap.total_hadir} • Sakit ${recap.total_sakit} • Izin ${recap.total_izin} • Alpa ${recap.total_alpa}`
                          : 'Belum ada rekap bulan ini'}
                      </td>
                      <td className="px-5 py-4 font-label-md text-label-md tabular-nums">
                        <span
                          className={
                            point >= 30
                              ? 'font-semibold text-error'
                              : 'font-semibold text-text-primary'
                          }
                        >
                          {point} Poin
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          className="inline-flex items-center gap-1 font-caption text-caption font-semibold text-pine-deep hover:text-pine-hover"
                          href={`/dashboard/kedisiplinan?student=${student.id}`}
                        >
                          Detail
                          <MasterIcon className="text-[15px]" name="open_in_new" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-[20px] border border-border-subtle bg-surface-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-label-md text-label-md font-bold text-text-primary">
                Pantauan Khusus &amp; BK
              </h2>
              <p className="font-caption text-caption text-text-muted">
                Perlu tindakan — siswa dengan poin kedisiplinan
              </p>
            </div>
            <MasterIcon className="text-[20px] text-amber-dark" name="warning" />
          </div>
          {watchlist.isPending ? <p className="text-sm text-text-muted">Memuat pantauan…</p> : null}
          {!watchlist.isPending && watch.length === 0 ? (
            <p className="font-caption text-caption text-text-muted">
              Tidak ada siswa yang memerlukan tindakan khusus.
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {watch.slice(0, 4).map((item) => (
              <div
                className="rounded-xl border border-amber-gold bg-amber-surface p-4"
                key={item.student_id}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label-md text-label-md font-semibold text-text-primary">
                    {item.student_name}
                  </span>
                  <span className="rounded-full bg-amber-gold px-2.5 py-0.5 font-caption text-caption font-semibold text-pine-deep">
                    {item.total_points} Poin
                  </span>
                </div>
                <p className="mt-1 font-caption text-caption text-amber-dark">
                  {item.status_sp ? `Status: ${item.status_sp}` : 'Pantauan kedisiplinan'}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
