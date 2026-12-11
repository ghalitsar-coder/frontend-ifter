import type { MasterData } from '@/services/masterDataApi';

export function academicYearOptions(data: MasterData) {
  return data.academic_years.map((year) => ({
    value: year.id,
    label: `${year.nama} · ${year.semester}`,
  }));
}

export function classOptions(data: MasterData) {
  const years = new Map(academicYearOptions(data).map((year) => [year.value, year.label]));
  return data.classes.map((record) => {
    const year = years.get(record.academic_year_id);
    return { value: record.id, label: year ? `${record.nama_kelas} · ${year}` : record.nama_kelas };
  });
}

export function activeTeachers(data: MasterData) {
  return data.staff.filter((item) => item.is_active && item.roles.includes('guru'));
}

export function teacherOptions(data: MasterData) {
  return activeTeachers(data).map((item) => ({
    value: item.id,
    label: `${item.nama} · ${item.username}`,
  }));
}
