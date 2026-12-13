import type { SchoolStudentRecord, StudentViolationRecord } from '@/services/disciplineApi';
import type { ClassRecord } from '@/services/presensiApi';
import { buildCsv } from '@/utils/csv';

type Student = Pick<SchoolStudentRecord, 'id' | 'nama' | 'nis' | 'jenis_kelamin' | 'class_id'>;
type Incident = Pick<
  StudentViolationRecord,
  | 'id'
  | 'student_id'
  | 'student_name'
  | 'nis'
  | 'nama_kelas'
  | 'incident_class_id'
  | 'incident_grade'
  | 'violation_category'
  | 'violation_code'
  | 'tanggal'
  | 'poin'
>;
type Detail = Pick<Student, 'id' | 'nama' | 'nis' | 'jenis_kelamin'> & {
  current: boolean;
  incidents: Incident[];
  points: number;
};

type Group = {
  key: string;
  className: string;
  waliKelas: string;
  grade: number | null;
  archived: boolean;
  members: Map<number, Detail>;
};

export function buildDisciplineMatrix(input: {
  classes: ClassRecord[];
  students: Student[];
  violations: Incident[];
  unknownClass: string;
}) {
  const groups = new Map<string, Group>();
  const keysByName = new Map<string, string | null>();
  const studentsById = new Map(input.students.map((student) => [student.id, student]));

  for (const cls of input.classes) {
    const key = String(cls.id);
    groups.set(key, {
      key,
      className: cls.nama_kelas,
      waliKelas: cls.wali_kelas ?? '-',
      grade: cls.tingkat,
      archived: false,
      members: new Map(),
    });
    keysByName.set(cls.nama_kelas, keysByName.has(cls.nama_kelas) ? null : key);
  }

  for (const student of input.students) {
    groups.get(String(student.class_id))?.members.set(student.id, {
      ...student,
      current: true,
      incidents: [],
      points: 0,
    });
  }

  for (const incident of input.violations) {
    // Older API versions only supplied a class name. Match it only when unique.
    const name = incident.nama_kelas ?? input.unknownClass;
    const key =
      incident.incident_class_id === undefined
        ? (keysByName.get(name) ?? `legacy:${name}`)
        : String(incident.incident_class_id);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        className: name,
        waliKelas: '-',
        grade: incident.incident_grade ?? null,
        archived: true,
        members: new Map(),
      };
      groups.set(key, group);
    }
    let member = group.members.get(incident.student_id);
    if (!member) {
      member = {
        id: incident.student_id,
        nis: incident.nis,
        nama: incident.student_name,
        jenis_kelamin: studentsById.get(incident.student_id)?.jenis_kelamin ?? '-',
        current: false,
        incidents: [],
        points: 0,
      };
      group.members.set(member.id, member);
    }
    member.incidents.push(incident);
    member.points += incident.poin;
  }

  return Array.from(groups.values(), ({ members, ...cls }) => {
    const details = [...members.values()];
    const current = details.filter((s) => s.current);
    const incidents = details.flatMap((s) => s.incidents);
    const compliant = current.filter((s) => s.incidents.length === 0).length;
    const complianceRate = current.length
      ? Math.round((1000 * compliant) / current.length) / 10
      : null;
    const count = (category: string) =>
      incidents.filter((v) => v.violation_category === category).length;
    return {
      ...cls,
      details,
      studentCount: current.length,
      complianceRate,
      complianceLabel: complianceRate === null ? '?' : `${complianceRate}%`,
      atributCount: count('atribut'),
      kerapihanCount: count('kerapihan'),
      perilakuCount: count('perilaku'),
      lainnyaCount: count('lainnya'),
      totalIncidents: incidents.length,
      totalPoints: details.reduce((sum, s) => sum + s.points, 0),
    };
  });
}

export type ClassMatrixRow = ReturnType<typeof buildDisciplineMatrix>[number];

export function getStudentStatusLabel(points: number): string {
  if (points >= 100) {
    return 'SP3';
  }
  if (points >= 75) {
    return 'SP2';
  }
  if (points >= 50) {
    return 'SP1';
  }
  if (points >= 30) {
    return 'Panggilan Ortu';
  }
  if (points >= 15) {
    return 'Pembinaan Wali';
  }
  if (points > 0) {
    return 'Catatan Ringan';
  }
  return 'Tertib (Aman)';
}

export function matrixCsv(rows: ClassMatrixRow[]) {
  return buildCsv([
    [
      'Kelas',
      'Wali Kelas',
      'Jumlah Siswa',
      'Atribut',
      'Kerapihan',
      'Perilaku',
      'Lainnya',
      'Total Insiden',
      'Total Poin',
      'Kepatuhan (%)',
    ],
    ...rows.map((r) => [
      r.className,
      r.waliKelas,
      r.studentCount,
      r.atributCount,
      r.kerapihanCount,
      r.perilakuCount,
      r.lainnyaCount,
      r.totalIncidents,
      r.totalPoints,
      r.complianceRate,
    ]),
  ]);
}

export function classDetailCsv(row: ClassMatrixRow) {
  return buildCsv([
    ['No', 'NIS', 'Nama Siswa', 'L/P', 'Jumlah Catatan', 'Total Poin', 'Status', 'Rincian Kode'],
    ...row.details.map((s, index) => [
      index + 1,
      s.nis ?? '-',
      s.nama,
      s.jenis_kelamin,
      s.incidents.length,
      s.points,
      getStudentStatusLabel(s.points),
      s.incidents.map((v) => `${v.violation_code}(+${v.poin})`).join('; ') || '-',
    ]),
  ]);
}
