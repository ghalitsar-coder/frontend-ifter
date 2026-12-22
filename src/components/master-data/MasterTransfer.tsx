'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { loadMasterData, MASTER_DATA_QUERY_KEY } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';
import {
  formats,
  importRow,
  isMasterKind,
  MAX_IMPORT_MB,
  makeWorkbook,
  previewImport,
  readWorkbook,
} from './masterWorkbook';
import type { MasterKind, ImportPreview } from './masterWorkbook';

type Pending = { rows: Awaited<ReturnType<typeof readWorkbook>>; preview: ImportPreview };

export function MasterTransfer({ schoolId, onSaved }: { schoolId: number; onSaved?: () => void }) {
  const cache = useQueryClient();
  const [kind, setKind] = useState<MasterKind>('academic_years');
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<Pending>();
  const locked = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  function resetFile() {
    setFile(undefined);
    setPending(undefined);
    if (input.current) {
      input.current.value = '';
    }
  }

  async function withLock(task: () => Promise<void>) {
    if (locked.current) {
      return;
    }
    locked.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function run(action: 'template' | 'export') {
    await withLock(async () => {
      setMessage('Memproses…');
      try {
        const data = await loadMasterData(schoolId);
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
        setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);
        setMessage('File Excel siap diunduh.');
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Permintaan gagal.');
      }
    });
  }

  /** Read and validate the file, but do not save anything yet. */
  async function runPreview() {
    await withLock(async () => {
      setMessage('Memeriksa berkas…');
      try {
        if (!file) {
          throw new Error('Pilih file Excel terlebih dahulu.');
        }
        const data = await loadMasterData(schoolId);
        const rows = await readWorkbook(await file.arrayBuffer(), kind, schoolId);
        setPending({ rows, preview: previewImport(kind, rows, data) });
        setMessage('');
      } catch (error) {
        setPending(undefined);
        setMessage(error instanceof Error ? error.message : 'Permintaan gagal.');
      }
    });
  }

  /** Save the rows that passed the preview check. */
  async function runImport() {
    if (!pending) {
      return;
    }
    await withLock(async () => {
      setMessage('Menyimpan…');
      let saved = 0;
      let skipped = 0;
      let current = 0;
      let savedAny = false;
      try {
        const data = await loadMasterData(schoolId);
        // The preview already decided which row numbers are new. Re-checking
        // `importRow` still returns false for rows that appeared on the server
        // since the preview ran, and that is reported as "sudah ada".
        for (const row of pending.rows) {
          if (!pending.preview.toCreate.includes(row.number)) {
            continue;
          }
          current = row.number;
          // Each row must see changes made by earlier rows and stop on the first error.
          // oxlint-disable-next-line no-await-in-loop
          if (await importRow(kind, row.values, data)) {
            saved += 1;
            savedAny = true;
          } else {
            skipped += 1;
          }
        }
        setMessage(`Selesai. ${saved} baris tersimpan, ${skipped} baris sudah ada.`);
        resetFile();
      } catch (error) {
        let reason = error instanceof Error ? error.message : 'Permintaan gagal.';
        if (
          (kind === 'homerooms' || kind === 'assignments') &&
          error instanceof PresensiApiError &&
          error.status === 409
        ) {
          reason =
            kind === 'homerooms'
              ? 'Kelas atau guru sudah memiliki penugasan wali kelas pada semester ini. Periksa penugasan terbaru.'
              : 'Penugasan sudah diisi oleh admin lain. Periksa penugasan terbaru sebelum melanjutkan.';
        }
        setMessage(
          current
            ? `Impor berhenti di baris ${current}. ${saved} tersimpan, ${skipped} sudah ada. Periksa data, lalu lanjutkan dari baris tersebut. ${reason}`
            : reason,
        );
      } finally {
        if (savedAny) {
          onSaved?.();
        }
        await cache.invalidateQueries({ queryKey: MASTER_DATA_QUERY_KEY });
      }
    });
  }

  const preview = pending?.preview;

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
              if (!isMasterKind(event.target.value)) {
                return;
              }
              setKind(event.target.value);
              setMessage('');
              resetFile();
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
          <Button
            variant="outline"
            onClick={async () => {
              await run('template');
            }}
          >
            Unduh template
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              await run('export');
            }}
          >
            Ekspor data
          </Button>
        </div>
        <p className="text-sm">
          Gunakan template sekolah ini. Isi tanggal dengan format YYYY-MM-DD. Berkas .xlsx maksimal{' '}
          {MAX_IMPORT_MB} MB. Impor menambah data per baris. Baris dengan ID data yang sudah ada
          dilewati. {formats[kind].help}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={input}
            aria-label="File Excel untuk diimpor"
            type="file"
            accept=".xlsx"
            onChange={(event) => {
              setFile(event.target.files?.[0]);
              setPending(undefined);
              setMessage('');
            }}
          />
          <Button
            disabled={!file || busy}
            onClick={async () => {
              await runPreview();
            }}
          >
            Periksa file
          </Button>
        </div>
      </fieldset>
      {preview ? (
        <div className="space-y-2 rounded-xl border border-border-subtle bg-canvas-base p-4 text-sm">
          <p>
            <strong>{preview.toCreate.length}</strong> baris akan ditambahkan,{' '}
            <strong>{preview.toSkip.length}</strong> baris sudah ada (dilewati),{' '}
            <strong>{preview.errors.length}</strong> baris bermasalah (tidak disimpan).
          </p>
          {preview.errors.length > 0 ? (
            <ul className="list-inside list-disc text-error">
              {preview.errors.slice(0, 10).map((error) => (
                <li key={error.number}>
                  Baris {error.number}: {error.reason}
                </li>
              ))}
              {preview.errors.length > 10 ? (
                <li>… dan {preview.errors.length - 10} baris bermasalah lainnya.</li>
              ) : null}
            </ul>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || preview.toCreate.length === 0} onClick={runImport}>
              Simpan {preview.toCreate.length} baris
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                resetFile();
                setMessage('');
              }}
            >
              Batalkan
            </Button>
          </div>
        </div>
      ) : null}
      <output className="block text-sm">{message}</output>
    </section>
  );
}
