import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MasterData } from '@/services/masterDataApi';
import {
  formats,
  importRow,
  isMasterKind,
  makeWorkbook,
  previewImport,
  readWorkbook,
} from './masterWorkbook';

const school: MasterData = {
  school: { id: 1, nama: 'Sekolah', jenjang: 'SD', time_zone: 'Asia/Jakarta' },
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
  subjects: [{ id: 4, kode: 'IPA', nama: 'IPA', is_active: true, is_shared: false }],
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

  it.each(Object.keys(formats).filter(isMasterKind))(
    'reads exported %s and skips existing records',
    async (kind) => {
      const buffer = await makeWorkbook(kind, school, false);
      const [row] = await readWorkbook(buffer, kind, 1);
      expect(row?.number).toBe(2);
      if (!row) {
        throw new Error('Missing row');
      }
      await expect(importRow(kind, row.values, school)).resolves.toBeFalsy();
      await expect(readWorkbook(buffer, kind, 2)).rejects.toThrow('sekolah');
    },
  );

  it.each([
    ['students', 'nis', '000123'],
    ['staff', 'password', ''],
  ] as const)('preserves %s export field %s', async (kind, field, expected) => {
    const [row] = await readWorkbook(await makeWorkbook(kind, school, false), kind, 1);
    expect(row?.values[field]).toBe(expected);
  });

  it.each(['homerooms', 'assignments'] as const)(
    'preserves a concurrent assignment when importing %s',
    async (kind) => {
      const data = structuredClone(school);
      data.classes = data.classes.map((record) => ({ ...record, wali_kelas_id: null }));
      data.assignments = [];
      const snapshot = structuredClone(data);
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValue(
          Response.json(
            { error: { code: 'conflict', message: 'Penugasan sudah berubah' } },
            { status: 409 },
          ),
        );
      vi.stubGlobal('fetch', fetch);
      await expect(
        importRow(kind, { class_id: '2', subject_id: '4', teacher_id: '3' }, data),
      ).rejects.toThrow('Penugasan sudah berubah');
      const body = fetch.mock.calls[0]?.[1]?.body;
      if (typeof body !== 'string') {
        throw new TypeError('Expected JSON request body');
      }
      expect(JSON.parse(body)).toMatchObject({
        only_if_empty: true,
      });
      expect(data).toStrictEqual(snapshot);
    },
  );

  it('creates a subject once and propagates API access errors', async () => {
    const data = structuredClone(school);
    const row = { kode: 'IPS', nama: 'Ilmu Sosial' };
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(
        Response.json({ error: { code: 'forbidden', message: 'Ditolak' } }, { status: 403 }),
      )
      .mockResolvedValueOnce(Response.json({ data: { id: 8, ...row } }));
    vi.stubGlobal('fetch', fetch);
    await expect(importRow('subjects', row, data)).rejects.toThrow('Ditolak');
    expect(data.subjects).toHaveLength(1);
    await expect(importRow('subjects', row, data)).resolves.toBeTruthy();
    await expect(importRow('subjects', row, data)).resolves.toBeFalsy();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('previews every row without calling the API', () => {
    const data = structuredClone(school);
    const fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    const preview = previewImport(
      'subjects',
      [
        { number: 2, values: { id: '', kode: 'IPS', nama: 'Ilmu Sosial' } },
        { number: 3, values: { id: '', kode: 'IPS', nama: 'Ilmu Sosial' } },
        { number: 4, values: { id: '', kode: 'IPA', nama: 'IPA' } },
        { number: 5, values: { id: '99', kode: 'MTK', nama: 'Matematika' } },
      ],
      data,
    );
    expect(preview).toStrictEqual({
      toCreate: [2],
      toSkip: [3, 4],
      errors: [{ number: 5, reason: 'ID tidak ditemukan. Kosongkan id untuk menambah data.' }],
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(data.subjects).toHaveLength(1);
  });
});
