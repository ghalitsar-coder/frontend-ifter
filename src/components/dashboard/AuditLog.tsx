'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';

const auditPage = z.object({
  data: z.array(
    z.object({
      id: z.number().int().positive(),
      actor_id: z.number().int().positive(),
      status: z.number().int().nullable(),
      created_at: z.string(),
      action: z.string(),
      resource_id: z.number().int().nullable(),
    }),
  ),
});

export function AuditLog({ schoolId }: { schoolId?: number }) {
  const [pages, setPages] = useState<number[]>([0]);
  const before = pages.at(-1) ?? 0;
  const query = useQuery({
    queryKey: ['audit-log', schoolId, before],
    queryFn: async () => {
      const result = await fetch(`/api/backend/v1/audit-log?before=${before}`, {
        cache: 'no-store',
      });
      if (!result.ok) {
        throw new Error('Gagal memuat audit log.');
      }
      return auditPage.parse(await result.json()).data;
    },
  });
  const rows = query.data ?? [];
  const lastId = rows.at(-1)?.id;
  let statusMessage;
  if (query.isError) {
    statusMessage = <p role="alert">Gagal memuat audit log.</p>;
  } else if (query.isPending) {
    statusMessage = <p>Memuat...</p>;
  } else if (rows.length === 0) {
    statusMessage = <p>Belum ada aktivitas pada halaman ini.</p>;
  }
  return (
    <section className="space-y-4 p-6">
      <h1 className="text-2xl font-bold">Audit Log</h1>
      <button
        type="button"
        onClick={async () => {
          await query.refetch();
        }}
      >
        Muat ulang
      </button>
      {statusMessage}
      {!statusMessage && (
        <table className="w-full text-left">
          <thead>
            <tr>
              {['Waktu', 'ID akun', 'Operasi', 'ID data', 'Status HTTP'].map((name) => (
                <th key={name}>{name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((event) => (
              <tr key={event.id}>
                <td>{new Date(event.created_at).toLocaleString('id-ID')}</td>
                <td>{event.actor_id}</td>
                <td>{event.action}</td>
                <td>{event.resource_id ?? '-'}</td>
                <td>{event.status ?? 'Belum terkonfirmasi'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="flex gap-4">
        <button
          type="button"
          disabled={pages.length === 1}
          onClick={() => {
            setPages(pages.slice(0, -1));
          }}
        >
          Sebelumnya
        </button>
        <button
          type="button"
          disabled={rows.length < 50 || query.isError}
          onClick={() => {
            if (lastId !== undefined) {
              setPages([...pages, lastId]);
            }
          }}
        >
          Berikutnya
        </button>
      </div>
    </section>
  );
}
