import {
  assignSubject,
  createAcademicYear,
  createHoliday,
  createMasterClass,
  createStaff,
  createStudent,
  createSubject,
  SCHOOL_STAFF_ROLES,
  setHomeroomTeacher,
} from '@/services/masterDataApi';
import type { MasterData } from '@/services/masterDataApi';
import { neutralizeFormula } from '@/utils/excelCell';
import { academicYearOptions, classOptions, teacherOptions } from './masterDataOptions';

export const formats = {
  academic_years: {
    label: 'Tahun ajaran',
    fields: ['id', 'nama', 'semester', 'tgl_mulai', 'tgl_selesai', 'is_active'],
    help: 'Semester ganjil atau genap. Aktifkan tahun ajaran melalui formulir admin.',
  },
  classes: {
    label: 'Kelas',
    fields: ['id', 'academic_year_id', 'nama_kelas', 'tingkat'],
    help: 'Isi ID tahun ajaran dari lembar Referensi.',
  },
  students: {
    label: 'Siswa dan penempatan kelas',
    fields: [
      'id',
      'nis',
      'nisn',
      'nama',
      'jenis_kelamin',
      'no_hp_ortu',
      'class_id',
      'tgl_masuk',
      'is_active',
    ],
    help: 'Jenis kelamin L atau P. Gunakan ID kelas dari lembar Referensi.',
  },
  staff: {
    label: 'Guru dan staf',
    fields: ['id', 'username', 'nama', 'nip', 'jabatan', 'no_hp', 'roles', 'password', 'is_active'],
    help: 'Untuk akun baru, isi password dan pisahkan peran dengan koma (guru, tu, kepala_sekolah, kesiswaan). Simpan file berisi password secara terbatas.',
  },
  subjects: {
    label: 'Mata pelajaran',
    fields: ['id', 'kode', 'nama'],
    help: 'Isi kode unik dan nama mata pelajaran.',
  },
  homerooms: {
    label: 'Wali kelas',
    fields: ['class_id', 'teacher_id'],
    help: 'Isi ID kelas dan guru dari lembar Referensi. Ganti wali kelas yang sudah ditugaskan melalui formulir admin.',
  },
  assignments: {
    label: 'Penugasan mata pelajaran',
    fields: ['class_id', 'subject_id', 'teacher_id'],
    help: 'Isi ID kelas, mata pelajaran, dan guru dari lembar Referensi.',
  },
  holidays: {
    label: 'Hari libur',
    fields: ['id', 'academic_year_id', 'tanggal', 'keterangan', 'jenis'],
    help: 'Jenis libur nasional, cuti_bersama, atau sekolah.',
  },
};

export type MasterKind = keyof typeof formats;
export function isMasterKind(kind: string): kind is MasterKind {
  return Object.hasOwn(formats, kind);
}

type Row = Record<string, string>;

/** Upload limit for one workbook; hundreds of students stay far below this. */
export const MAX_IMPORT_MB = 5;
const MAX_IMPORT_BYTES = MAX_IMPORT_MB * 1024 * 1024;

export async function makeWorkbook(kind: MasterKind, data: MasterData, template: boolean) {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(formats[kind].label);
  const { fields } = formats[kind];
  sheet.columns = fields.map((key) => ({ header: key, key, width: 22, style: { numFmt: '@' } }));
  if (!template) {
    const records =
      kind === 'homerooms'
        ? data.classes
            .filter((c) => c.wali_kelas_id !== null)
            .map((c) => ({ class_id: c.id, teacher_id: c.wali_kelas_id }))
        : data[kind];
    for (const record of records) {
      const values = new Map(Object.entries(record));
      sheet.addRow(
        fields.map((field) =>
          field === 'password' ? '' : neutralizeFormula(String(values.get(field) ?? '')),
        ),
      );
    }
  }
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  const refs = book.addWorksheet('Referensi');
  refs.addRow(['school_id', data.school.id, data.school.nama]);
  refs.addRow(['Kolom', 'ID', 'Nama']);
  const options = [
    ['academic_year_id', academicYearOptions(data)],
    ['class_id', classOptions(data)],
    ['teacher_id', teacherOptions(data)],
    ['subject_id', data.subjects.map((s) => ({ value: s.id, label: s.nama }))],
  ] as const;
  for (const [field, items] of options) {
    if (fields.includes(field)) {
      for (const item of items) {
        refs.addRow([field, item.value, item.label]);
      }
    }
  }
  refs.getColumn(1).width = 24;
  refs.getColumn(3).width = 48;
  return await book.xlsx.writeBuffer();
}

export async function readWorkbook(buffer: ArrayBuffer, kind: MasterKind, schoolId: number) {
  if (buffer.byteLength > MAX_IMPORT_BYTES) {
    throw new Error(`Berkas terlalu besar. Batas ukuran ${MAX_IMPORT_MB} MB.`);
  }
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(buffer);
  const sheet = book.getWorksheet(formats[kind].label);
  if (!sheet || book.getWorksheet('Referensi')?.getCell('B1').value !== schoolId) {
    throw new Error('Gunakan template jenis data dan sekolah yang dipilih.');
  }
  const { fields } = formats[kind];
  if (
    sheet.columnCount !== fields.length ||
    fields.some((f, i) => sheet.getCell(1, i + 1).value !== f)
  ) {
    throw new Error('Judul kolom berbeda dari template.');
  }
  const rows: { number: number; values: Row }[] = [];
  sheet.eachRow((row, number) => {
    if (number === 1) {
      return;
    }
    const values: Row = {};
    for (const [index, field] of fields.entries()) {
      const cell = row.getCell(index + 1).value;
      if (cell instanceof Date) {
        values[field] = cell.toISOString().slice(0, 10);
      } else if (cell !== null && typeof cell === 'object') {
        throw new Error(`Baris ${number}, ${field}: gunakan nilai biasa tanpa rumus.`);
      } else {
        values[field] = String(cell ?? '');
      }
    }
    if (Object.values(values).some((v) => v.trim())) {
      rows.push({ number, values });
    }
  });
  if (!rows.length) {
    throw new Error('File belum berisi data.');
  }
  return rows;
}

function alreadyImported(
  kind: MasterKind,
  data: MasterData,
  value: (field: string) => string,
  id: (field: string) => number,
) {
  if (value('id') && kind !== 'homerooms') {
    if (!data[kind].some((item) => item.id === id('id'))) {
      throw new Error('ID tidak ditemukan. Kosongkan id untuk menambah data.');
    }
    return true;
  }
  if (kind !== 'homerooms' && kind !== 'assignments') {
    const keys = {
      academic_years: ['nama', 'semester'],
      classes: ['academic_year_id', 'nama_kelas'],
      students: ['nis'],
      staff: ['username'],
      subjects: ['kode'],
      holidays: ['academic_year_id', 'tanggal'],
    }[kind];
    const existing = data[kind].find((item) => {
      const attributes = new Map(Object.entries(item));
      return keys.every((key) => value(key) && String(attributes.get(key) ?? '') === value(key));
    });
    if (existing) {
      const attributes = new Map(Object.entries(existing));
      const same = formats[kind].fields
        .filter((field) => !['id', 'is_active', 'password'].includes(field))
        .every((field) => String(attributes.get(field) ?? '') === value(field));
      if (!same) {
        throw new Error('Data dengan identitas yang sama sudah ada dan isinya berbeda.');
      }
      return true;
    }
  }
  return false;
}

/**
 * Validate one row against the current inventory and describe what saving it
 * would do. Returns `null` when the row is already present and would be
 * skipped. Throws with a user-facing reason when the row is invalid.
 *
 * Nothing is sent to the server here: the API call lives in `save`, so the
 * preview can run the exact same checks as the real import. `mark()` records
 * the new row in `data` without an API call, which is what makes a duplicate
 * later in the same file detectable during a preview.
 *
 * @param kind - Master data kind the row belongs to.
 * @param row - Field values read from the uploaded workbook.
 * @param data - Inventory the row is validated against.
 * @returns A save/mark plan, or `null` when the row is already present.
 */
type RowAccess = {
  value: (field: string) => string;
  id: (field: string) => number;
};

type RowPlan = { save: () => Promise<void>; mark: () => void };

function academicYearPlan(data: MasterData, { value }: RowAccess): RowPlan {
  if (value('is_active') === 'true') {
    throw new Error('Aktifkan tahun ajaran melalui formulir admin.');
  }
  const input = {
    nama: value('nama'),
    semester: value('semester'),
    tgl_mulai: value('tgl_mulai'),
    tgl_selesai: value('tgl_selesai'),
  };
  return {
    save: async () => {
      data.academic_years.push(await createAcademicYear(input));
    },
    mark: () => {
      data.academic_years.push({ id: 0, ...input, is_active: false });
    },
  };
}

function classPlan(data: MasterData, { value, id }: RowAccess): RowPlan {
  const input = {
    academic_year_id: id('academic_year_id'),
    tingkat: id('tingkat'),
    nama_kelas: value('nama_kelas'),
  };
  return {
    save: async () => {
      data.classes.push(await createMasterClass(input));
    },
    mark: () => {
      data.classes.push({ id: 0, ...input, wali_kelas_id: null });
    },
  };
}

function studentPlan(data: MasterData, { value, id }: RowAccess): RowPlan {
  const input = {
    nis: value('nis'),
    nisn: value('nisn'),
    nama: value('nama'),
    jenis_kelamin: value('jenis_kelamin'),
    no_hp_ortu: value('no_hp_ortu'),
    class_id: id('class_id'),
    tgl_masuk: value('tgl_masuk'),
  };
  return {
    save: async () => {
      data.students.push(await createStudent(input));
    },
    mark: () => {
      data.students.push({
        id: 0,
        nis: input.nis,
        nisn: input.nisn ?? null,
        nama: input.nama,
        jenis_kelamin: input.jenis_kelamin,
        no_hp_ortu: input.no_hp_ortu ?? null,
        class_id: input.class_id,
        tgl_masuk: input.tgl_masuk,
        is_active: true,
      });
    },
  };
}

function staffPlan(data: MasterData, { value }: RowAccess, row: Row): RowPlan {
  const names = value('roles')
    .split(',')
    .map((r) => r.trim());
  const roles = SCHOOL_STAFF_ROLES.filter((r) => names.includes(r));
  if (!roles.length || roles.length !== names.length) {
    throw new Error('Periksa daftar peran akun.');
  }
  const input = {
    username: value('username'),
    nama: value('nama'),
    nip: value('nip'),
    jabatan: value('jabatan'),
    no_hp: value('no_hp'),
    password: row.password ?? '',
    roles,
  };
  return {
    save: async () => {
      data.staff.push(await createStaff(input));
    },
    mark: () => {
      data.staff.push({
        id: 0,
        username: input.username,
        nama: input.nama,
        nip: input.nip ?? null,
        jabatan: input.jabatan ?? null,
        no_hp: input.no_hp ?? null,
        roles: input.roles,
        is_active: true,
        auth_version: 1,
      });
    },
  };
}

function subjectPlan(data: MasterData, { value }: RowAccess): RowPlan {
  const input = { kode: value('kode'), nama: value('nama') };
  return {
    save: async () => {
      data.subjects.push(await createSubject(input));
    },
    mark: () => {
      data.subjects.push({ id: 0, is_active: true, is_shared: false, ...input });
    },
  };
}

function holidayPlan(data: MasterData, { value, id }: RowAccess): RowPlan {
  const input = {
    academic_year_id: id('academic_year_id'),
    tanggal: value('tanggal'),
    keterangan: value('keterangan'),
    jenis: value('jenis'),
  };
  return {
    save: async () => {
      data.holidays.push(await createHoliday(input));
    },
    mark: () => {
      data.holidays.push({ id: 0, ...input });
    },
  };
}

function homeroomPlan(data: MasterData, { id }: RowAccess): RowPlan | null {
  const record = data.classes.find((c) => c.id === id('class_id'));
  const teacher = id('teacher_id');
  if (!record) {
    throw new Error('Kelas tidak ditemukan.');
  }
  if (record.wali_kelas_id === teacher) {
    return null;
  }
  if (record.wali_kelas_id !== null) {
    throw new Error('Kelas sudah memiliki wali kelas.');
  }
  return {
    save: async () => {
      const saved = await setHomeroomTeacher(record.id, teacher, true);
      record.wali_kelas_id = saved.wali_kelas_id;
    },
    mark: () => {
      record.wali_kelas_id = teacher;
    },
  };
}

function assignmentPlan(data: MasterData, { id }: RowAccess): RowPlan | null {
  const classId = id('class_id');
  const subjectId = id('subject_id');
  const teacherId = id('teacher_id');
  const existing = data.assignments.find(
    (a) => a.class_id === classId && a.subject_id === subjectId,
  );
  if (existing?.teacher_id === teacherId) {
    return null;
  }
  if (existing) {
    throw new Error('Penugasan sudah memiliki guru.');
  }
  return {
    save: async () => {
      data.assignments.push(
        await assignSubject({ classId, subjectId, teacherId, onlyIfEmpty: true }),
      );
    },
    mark: () => {
      data.assignments.push({
        id: 0,
        class_id: classId,
        subject_id: subjectId,
        teacher_id: teacherId,
      });
    },
  };
}

function planRow(kind: MasterKind, row: Row, data: MasterData): RowPlan | null {
  const value = (field: string) => (row[field] ?? '').trim();
  const id = (field: string) => {
    const number = Number(value(field));
    if (!Number.isSafeInteger(number) || number <= 0) {
      throw new Error(`Isi ${field} dengan bilangan bulat positif.`);
    }
    return number;
  };
  if (alreadyImported(kind, data, value, id)) {
    return null;
  }
  if (value('is_active') && kind !== 'academic_years' && value('is_active') !== 'true') {
    throw new Error('Data baru harus aktif.');
  }
  const access: RowAccess = { value, id };
  switch (kind) {
    case 'academic_years': {
      return academicYearPlan(data, access);
    }
    case 'classes': {
      return classPlan(data, access);
    }
    case 'students': {
      return studentPlan(data, access);
    }
    case 'staff': {
      return staffPlan(data, access, row);
    }
    case 'subjects': {
      return subjectPlan(data, access);
    }
    case 'holidays': {
      return holidayPlan(data, access);
    }
    case 'homerooms': {
      return homeroomPlan(data, access);
    }
    case 'assignments': {
      return assignmentPlan(data, access);
    }
    default: {
      throw new Error('Jenis data tidak dikenal.');
    }
  }
}

/**
 * Import a single row: validate, save it through the API and record it in the
 * in-memory inventory.
 *
 * @param kind - Master data kind the row belongs to.
 * @param row - Field values read from the uploaded workbook.
 * @param data - Inventory that records the saved row for later rows.
 * @returns True when the row was saved, false when it was already present.
 */
export async function importRow(kind: MasterKind, row: Row, data: MasterData) {
  const plan = planRow(kind, row, data);
  if (!plan) {
    return false;
  }
  await plan.save();
  plan.mark();
  return true;
}

export type ImportPreview = {
  /** Rows that will be written on confirm. */
  toCreate: number[];
  /** Rows whose identity already exists and will be skipped. */
  toSkip: number[];
  /** Rows that fail validation, with the reason shown to the user. */
  errors: { number: number; reason: string }[];
};

/**
 * Validate an uploaded workbook without saving anything.
 *
 * `planRow` is the same rule set the real import uses, so the preview cannot
 * drift from what saving accepts. Rows are checked against a copy of the
 * inventory that absorbs the rows accepted so far, which catches duplicates
 * inside one file without any API call.
 *
 * @param kind - Master data kind the rows belong to.
 * @param rows - Rows read from the uploaded workbook.
 * @param data - Inventory the rows are validated against.
 * @returns Rows to create, rows to skip, and per-row errors.
 */
export function previewImport(
  kind: MasterKind,
  rows: readonly { number: number; values: Row }[],
  data: MasterData,
): ImportPreview {
  const dryRun = structuredClone(data);
  const preview: ImportPreview = { toCreate: [], toSkip: [], errors: [] };
  for (const row of rows) {
    try {
      const plan = planRow(kind, row.values, dryRun);
      if (!plan) {
        preview.toSkip.push(row.number);
        continue;
      }
      plan.mark();
      preview.toCreate.push(row.number);
    } catch (error) {
      preview.errors.push({
        number: row.number,
        reason: error instanceof Error ? error.message : 'Baris tidak valid.',
      });
    }
  }
  return preview;
}
