'use client';

import { useQuery } from '@tanstack/react-query';
import { getHomeroomStudents } from '@/services/presensiApi';

export function HomeroomRoster({ schoolId, accountId }: { schoolId?: number; accountId?: string }) {
  const roster = useQuery({
    queryKey: ['homeroom-students', schoolId, accountId],
    queryFn: getHomeroomStudents,
    retry: false,
  });
  let content;
  if (roster.isPending) {
    content = <output>Memuat daftar siswa...</output>;
  } else if (roster.isError) {
    content = (
      <div role="alert">
        Daftar siswa gagal dimuat.{' '}
        <button
          type="button"
          className="underline"
          onClick={() => {
            void roster.refetch();
          }}
        >
          Coba lagi
        </button>
      </div>
    );
  } else if (roster.data.length === 0) {
    content = (
      <p>
        Belum ada siswa aktif di kelas perwalian Anda. Hubungi admin jika penugasan kelas atau
        daftar siswa perlu diperbarui.
      </p>
    );
  } else {
    content = (
      <div className="overflow-x-auto rounded-xl border bg-surface-card">
        <table className="w-full text-left text-sm">
          <caption className="p-4 text-left font-semibold">
            {roster.data.length} siswa aktif di kelas perwalian
          </caption>
          <thead className="bg-surface-container-low">
            <tr>
              {['Nama siswa', 'Kelas', 'NIS', 'NISN'].map((label) => (
                <th key={label} scope="col" className="p-3">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roster.data.map((student) => (
              <tr key={`${student.class_id}-${student.id}`} className="border-t">
                <th scope="row" className="p-3 font-medium">
                  {student.nama}
                </th>
                <td className="p-3">{student.nama_kelas}</td>
                <td className="p-3">{student.nis ?? '-'}</td>
                <td className="p-3">{student.nisn ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <h1 className="text-3xl font-bold">Data Siswa Kelas Saya</h1>
      {content}
    </section>
  );
}
