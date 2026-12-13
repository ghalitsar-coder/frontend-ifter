import { describe, expect, it } from 'vitest';
import { buildDisciplineMatrix, classDetailCsv, matrixCsv } from './disciplineMatrix';

const classes = [
  { id: 10, nama_kelas: '1A', tingkat: 1, wali_kelas: 'Ali' },
  { id: 20, nama_kelas: '2A', tingkat: 2, wali_kelas: 'Ana' },
];
const students = [
  { id: 1, nama: 'Ayu', nis: '101', jenis_kelamin: 'P', class_id: 20 },
  { id: 2, nama: 'Budi', nis: '102', jenis_kelamin: 'L', class_id: 10 },
];
const incident = {
  id: 1,
  student_id: 1,
  student_name: 'Ayu',
  nis: '101',
  nama_kelas: '1A',
  incident_class_id: 10,
  incident_grade: 1,
  violation_category: 'atribut',
  violation_code: 'A1',
  tanggal: '2026-11-23',
  poin: 4,
};
const unknownClass = 'Tanpa kelas tercatat';

describe('Discipline matrix', () => {
  it('Keeps incidents and exported points in the class where they occurred', () => {
    const rows = buildDisciplineMatrix({
      classes,
      students,
      unknownClass,
      violations: [
        incident,
        { ...incident, id: 2, nama_kelas: '2A', incident_class_id: 20, poin: 7 },
      ],
    });
    const [oldClass, newClass] = rows;
    if (!oldClass || !newClass) {
      throw new Error('Expected both classes in the matrix');
    }
    expect([oldClass, newClass]).toMatchObject([
      {
        studentCount: 1,
        complianceRate: 100,
        totalIncidents: 1,
        totalPoints: 4,
      },
      {
        studentCount: 1,
        complianceRate: 0,
        totalIncidents: 1,
        totalPoints: 7,
      },
    ]);
    expect(oldClass.details.map((s) => [s.nama, s.current, s.points])).toStrictEqual([
      ['Budi', true, 0],
      ['Ayu', false, 4],
    ]);
    expect(classDetailCsv(oldClass)).toContain('101,Ayu,P,1,4,');
    expect(classDetailCsv(newClass)).toContain('101,Ayu,P,1,7,');
    expect(matrixCsv(rows)).toContain('1A,Ali,1,1,0,0,0,1,4,100');
  });

  it('Retains past and unassigned incidents with empty rosters', () => {
    const rows = buildDisciplineMatrix({
      classes,
      students: [],
      unknownClass,
      violations: [
        { ...incident, incident_class_id: 30 },
        { ...incident, nama_kelas: null, incident_class_id: null, incident_grade: null },
      ],
    });
    expect(rows.map((r) => [r.key, r.totalIncidents, r.complianceRate])).toStrictEqual([
      ['10', 0, null],
      ['20', 0, null],
      ['30', 1, null],
      ['null', 1, null],
    ]);
    expect(rows[2]).toMatchObject({ className: '1A', grade: 1, archived: true });
    expect(rows[3]?.details[0]).toMatchObject({ nama: 'Ayu', current: false, points: 4 });
  });

  it('Matches older incident responses to unique class names', () => {
    const { incident_class_id: _id, incident_grade: _grade, ...legacy } = incident;
    const rows = buildDisciplineMatrix({ classes, students, unknownClass, violations: [legacy] });
    expect(rows[0]?.totalPoints).toBe(4);
    expect(rows[1]?.totalPoints).toBe(0);
  });
});
