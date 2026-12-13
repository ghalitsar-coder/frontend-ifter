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
        fields.map((field) => (field === 'password' ? '' : String(values.get(field) ?? ''))),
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

async function importHomeroom(data: MasterData, id: (field: string) => number) {
  const record = data.classes.find((c) => c.id === id('class_id'));
  const teacher = id('teacher_id');
  if (!record) {
    throw new Error('Kelas tidak ditemukan.');
  }
  if (record.wali_kelas_id === teacher) {
    return false;
  }
  if (record.wali_kelas_id !== null) {
    throw new Error('Kelas sudah memiliki wali kelas.');
  }
  const saved = await setHomeroomTeacher(record.id, teacher, true);
  record.wali_kelas_id = saved.wali_kelas_id;
  return true;
}

export async function importRow(kind: MasterKind, row: Row, data: MasterData) {
  const value = (field: string) => (row[field] ?? '').trim();
  const id = (field: string) => {
    const number = Number(value(field));
    if (!Number.isSafeInteger(number) || number <= 0) {
      throw new Error(`Isi ${field} dengan bilangan bulat positif.`);
    }
    return number;
  };
  if (alreadyImported(kind, data, value, id)) {
    return false;
  }
  if (value('is_active') && kind !== 'academic_years' && value('is_active') !== 'true') {
    throw new Error('Data baru harus aktif.');
  }
  switch (kind) {
    case 'academic_years': {
      if (value('is_active') === 'true') {
        throw new Error('Aktifkan tahun ajaran melalui formulir admin.');
      }
      data.academic_years.push(
        await createAcademicYear({
          nama: value('nama'),
          semester: value('semester'),
          tgl_mulai: value('tgl_mulai'),
          tgl_selesai: value('tgl_selesai'),
        }),
      );
      break;
    }
    case 'classes': {
      data.classes.push(
        await createMasterClass({
          academic_year_id: id('academic_year_id'),
          tingkat: id('tingkat'),
          nama_kelas: value('nama_kelas'),
        }),
      );
      break;
    }
    case 'students': {
      data.students.push(
        await createStudent({
          nis: value('nis'),
          nisn: value('nisn'),
          nama: value('nama'),
          jenis_kelamin: value('jenis_kelamin'),
          no_hp_ortu: value('no_hp_ortu'),
          class_id: id('class_id'),
          tgl_masuk: value('tgl_masuk'),
        }),
      );
      break;
    }
    case 'staff': {
      const names = value('roles')
        .split(',')
        .map((r) => r.trim());
      const roles = SCHOOL_STAFF_ROLES.filter((r) => names.includes(r));
      if (!roles.length || roles.length !== names.length) {
        throw new Error('Periksa daftar peran akun.');
      }
      data.staff.push(
        await createStaff({
          username: value('username'),
          nama: value('nama'),
          nip: value('nip'),
          jabatan: value('jabatan'),
          no_hp: value('no_hp'),
          password: row.password ?? '',
          roles,
        }),
      );
      break;
    }
    case 'subjects': {
      data.subjects.push(await createSubject({ kode: value('kode'), nama: value('nama') }));
      break;
    }
    case 'holidays': {
      data.holidays.push(
        await createHoliday({
          academic_year_id: id('academic_year_id'),
          tanggal: value('tanggal'),
          keterangan: value('keterangan'),
          jenis: value('jenis'),
        }),
      );
      break;
    }
    case 'homerooms': {
      return await importHomeroom(data, id);
    }
    case 'assignments': {
      const classId = id('class_id'),
        subjectId = id('subject_id'),
        teacherId = id('teacher_id');
      const existing = data.assignments.find(
        (a) => a.class_id === classId && a.subject_id === subjectId,
      );
      if (existing?.teacher_id === teacherId) {
        return false;
      }
      if (existing) {
        throw new Error('Penugasan sudah memiliki guru.');
      }
      data.assignments.push(
        await assignSubject({ classId, subjectId, teacherId, onlyIfEmpty: true }),
      );
      break;
    }
    default: {
      throw new Error('Jenis data tidak dikenal.');
    }
  }
  return true;
}
