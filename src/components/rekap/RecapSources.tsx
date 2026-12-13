'use client';

import { useEffect, useState } from 'react';
import { listRecapSources } from '@/services/recapApi';

type Sources = Awaited<ReturnType<typeof listRecapSources>>;

function SourceList({ month, year }: { month: number; year: number }) {
  const [rows, setRows] = useState<Sources>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await listRecapSources(month, year);
        if (active) {
          setRows(data);
        }
      } catch {
        if (active) {
          setFailed(true);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [month, year, attempt]);

  if (failed) {
    return (
      <div role="alert">
        Sesi sumber gagal dimuat.{' '}
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        >
          Coba lagi
        </button>
      </div>
    );
  }
  if (!rows) {
    return <output className="block">Memuat sesi...</output>;
  }
  if (!rows.length) {
    return <p>Belum ada sesi harian final pada periode ini.</p>;
  }
  return (
    <ul className="space-y-1">
      {rows.map((row) => (
        <li key={row.session_id}>
          {row.tanggal} &middot; {row.class_name} &middot; {row.teacher_name} &middot;{' '}
          {row.total_recorded} siswa tercatat
        </li>
      ))}
    </ul>
  );
}

export function RecapSources({ month, year }: { month: number; year: number }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="rounded-lg border p-3"
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
      }}
    >
      <summary className="cursor-pointer font-medium">Sesi presensi sumber rekap sekolah</summary>
      {open && <SourceList key={year * 12 + month} month={month} year={year} />}
    </details>
  );
}
