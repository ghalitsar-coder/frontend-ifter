'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { loadMasterData, MASTER_DATA_QUERY_KEY } from '@/services/masterDataApi';
import { formats, importRow, makeWorkbook, readWorkbook } from './masterWorkbook';
import type { MasterKind } from './masterWorkbook';

export function MasterTransfer({ schoolId }: { schoolId: number }) {
  const cache = useQueryClient();
  const [kind, setKind] = useState<MasterKind>('academic_years');
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  async function run(action: 'template' | 'export' | 'import') {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage('Memproses…');
    let saved = 0;
    let skipped = 0;
    let current = 0;
    try {
      const data = await loadMasterData(schoolId);
      if (action === 'import') {
        if (!file) throw new Error('Pilih file Excel terlebih dahulu.');
        const rows = await readWorkbook(await file.arrayBuffer(), kind, schoolId);
        for (const row of rows) {
          current = row.number;
          if (await importRow(kind, row.values, data)) saved++;
          else skipped++;
        }
        setMessage(`Selesai. ${saved} baris tersimpan, ${skipped} baris sudah ada.`);
        setFile(undefined);
        if (input.current) input.current.value = '';
      } else {
        const buffer = await makeWorkbook(kind, data, action === 'template');
        const url = URL.createObjectURL(
          new Blob([buffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = `${action}-${kind}-${schoolId}.xlsx`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setMessage('File Excel siap diunduh.');
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Permintaan gagal.';
      setMessage(
        current
          ? `Impor berhenti di baris ${current}. ${saved} tersimpan, ${skipped} sudah ada. Periksa data, lalu lanjutkan dari baris tersebut. ${reason}`
          : reason,
      );
    } finally {
      if (action === 'import') await cache.invalidateQueries({ queryKey: MASTER_DATA_QUERY_KEY });
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface-card p-5">
      <h2 className="text-lg font-bold text-pine-deep">Impor dan ekspor Excel</h2>
      <fieldset disabled={busy} className="space-y-3">
        <label className="block">
          Jenis master data
          <select
            className="ml-3 rounded border p-2"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as MasterKind);
              setMessage('');
              setFile(undefined);
              if (input.current) input.current.value = '';
            }}
          >
            {Object.entries(formats).map(([key, format]) => (
              <option key={key} value={key}>
                {format.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void run('template')}>
            Unduh template
          </Button>
          <Button variant="outline" onClick={() => void run('export')}>
            Ekspor data
          </Button>
        </div>
        <p className="text-sm">
          Gunakan template sekolah ini. Isi tanggal dengan format YYYY-MM-DD. Impor menambah data
          per baris. Baris dengan ID data yang sudah ada dilewati. {formats[kind].help}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={input}
            aria-label="File Excel untuk diimpor"
            type="file"
            accept=".xlsx"
            onChange={(event) => {
              setFile(event.target.files?.[0]);
              setMessage('');
            }}
          />
          <Button disabled={!file || busy} onClick={() => void run('import')}>
            Impor data
          </Button>
        </div>
      </fieldset>
      <p role="status" className="text-sm">
        {message}
      </p>
    </section>
  );
}
