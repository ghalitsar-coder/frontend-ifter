import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MasterData } from '@/services/masterDataApi';
import { formats, importRow, makeWorkbook, readWorkbook } from './masterWorkbook';
import type { MasterKind } from './masterWorkbook';

const school: MasterData = {
  school: { id: 1, nama: 'Sekolah', jenjang: 'SD' },
  academic_years: [
    {
      id: 1,
      nama: '2026/2027',
      semester: 'ganjil',
      tgl_mulai: '2026-07-01',
      tgl_selesai: '2026-12-31',
      is_active: true,
    },
  ],
  classes: [{ id: 2, academic_year_id: 1, nama_kelas: '1A', tingkat: 1, wali_kelas_id: 3 }],
  staff: [
    {
      id: 3,
      username: 'guru',
      nama: 'Guru',
      nip: '001',
      jabatan: null,
      no_hp: null,
      roles: ['guru'],
      is_active: true,
      auth_version: 1,
    },
  ],
  subjects: [{ id: 4, kode: 'IPA', nama: 'IPA' }],
  assignments: [{ id: 5, class_id: 2, subject_id: 4, teacher_id: 3 }],
  holidays: [
    { id: 6, academic_year_id: 1, tanggal: '2026-08-17', keterangan: 'Libur', jenis: 'nasional' },
  ],
  students: [
    {
      id: 7,
      class_id: 2,
      nis: '000123',
      nisn: null,
      nama: 'Siswa',
      jenis_kelamin: 'L',
      no_hp_ortu: null,
      tgl_masuk: '2026-07-01',
      is_active: true,
    },
  ],
};

describe('master workbooks', () => {
  afterEach(() => vi.unstubAllGlobals());
  it.each(Object.keys(formats) as MasterKind[])(
    'reads exported %s and skips existing records',
    async (kind) => {
      const buffer = await makeWorkbook(kind, school, false);
      const [row] = await readWorkbook(buffer, kind, 1);
      expect(row?.number).toBe(2);
      if (!row) throw new Error('Missing row');
      if (kind === 'students') expect(row.values.nis).toBe('000123');
      if (kind === 'staff') expect(row.values.password).toBe('');
      expect(await importRow(kind, row.values, school)).toBe(false);
      await expect(readWorkbook(buffer, kind, 2)).rejects.toThrow('sekolah');
    },
  );

  it('creates a subject once and propagates API access errors', async () => {
    const data = structuredClone(school);
    const row = { kode: 'IPS', nama: 'Ilmu Sosial' };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ error: { code: 'forbidden', message: 'Ditolak' } }, { status: 403 }),
      )
      .mockResolvedValueOnce(Response.json({ data: { id: 8, ...row } }));
    vi.stubGlobal('fetch', fetch);
    await expect(importRow('subjects', row, data)).rejects.toThrow('Ditolak');
    expect(data.subjects).toHaveLength(1);
    expect(await importRow('subjects', row, data)).toBe(true);
    expect(await importRow('subjects', row, data)).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
