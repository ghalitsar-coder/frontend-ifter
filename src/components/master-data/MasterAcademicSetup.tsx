import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  MasterField,
  MasterForm,
  masterId,
  MasterItem,
  MasterList,
  MasterPanel,
  MasterSelect,
  masterText,
} from '@/components/master-data/MasterDataFields';
import {
  academicYearOptions,
  classOptions,
  teacherOptions,
} from '@/components/master-data/masterDataOptions';
import {
  activateAcademicYear,
  createAcademicYear,
  createHoliday,
  createMasterClass,
  setHomeroomTeacher,
} from '@/services/masterDataApi';
import type { MasterData } from '@/services/masterDataApi';

export function MasterAcademicYears(props: { data: MasterData }) {
  const t = useTranslations('MasterDataPage');
  const years = props.data.academic_years;
  return (
    <MasterPanel id="academic-years" title={t('academic_years')}>
      <MasterList empty={years.length === 0}>
        {years.map((year) => (
          <MasterItem
            key={year.id}
            title={year.nama}
            details={`${year.semester === 'ganjil' ? t('odd') : t('even')} · ${year.tgl_mulai} – ${year.tgl_selesai}`}
            action={
              year.is_active ? (
                <span className="rounded-full bg-pine-light px-2 py-1 text-xs font-semibold text-pine-deep">
                  {t('active')}
                </span>
              ) : (
                <MasterForm
                  compact
                  label={t('activate')}
                  action={async () => await activateAcademicYear(year.id)}
                />
              )
            }
          />
        ))}
      </MasterList>
      <MasterForm
        label={t('add_academic_year')}
        action={async (data) =>
          await createAcademicYear({
            nama: masterText(data, 'nama'),
            semester: masterText(data, 'semester'),
            tgl_mulai: masterText(data, 'tgl_mulai'),
            tgl_selesai: masterText(data, 'tgl_selesai'),
          })
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <MasterField label={t('academic_year_name')} name="nama" required maxLength={20} />
          <MasterSelect
            label={t('semester')}
            name="semester"
            options={[
              { value: 'ganjil', label: t('odd') },
              { value: 'genap', label: t('even') },
            ]}
          />
          <MasterField label={t('start_date')} name="tgl_mulai" type="date" required />
          <MasterField label={t('end_date')} name="tgl_selesai" type="date" required />
        </div>
      </MasterForm>
    </MasterPanel>
  );
}

export function MasterClasses(props: { data: MasterData }) {
  const t = useTranslations('MasterDataPage');
  const years = academicYearOptions(props.data);
  const classes = classOptions(props.data);
  const [classId, setClassId] = useState('');
  const selected = props.data.classes.find((item) => item.id === Number(classId));
  const occupied = new Set(
    props.data.classes
      .filter(
        (item) => item.academic_year_id === selected?.academic_year_id && item.id !== selected?.id,
      )
      .map((item) => item.wali_kelas_id),
  );
  const teachers = teacherOptions(props.data).filter((teacher) => !occupied.has(teacher.value));
  const staff = new Map(props.data.staff.map((item) => [item.id, item.nama]));
  return (
    <MasterPanel id="classes" title={t('classes')}>
      <MasterList empty={props.data.classes.length === 0}>
        {props.data.classes.map((record) => (
          <MasterItem
            key={record.id}
            title={record.nama_kelas}
            details={[
              years.find((item) => item.value === record.academic_year_id)?.label,
              t('grade_value', { grade: record.tingkat }),
              t('homeroom_value', {
                teacher: staff.get(record.wali_kelas_id ?? 0) ?? t('not_assigned'),
              }),
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
      </MasterList>
      <MasterForm
        label={t('add_class')}
        blocked={years.length === 0 ? t('need_year') : undefined}
        action={async (data) =>
          await createMasterClass({
            academic_year_id: masterId(data, 'academic_year_id'),
            nama_kelas: masterText(data, 'nama_kelas'),
            tingkat: masterId(data, 'tingkat'),
          })
        }
      >
        <MasterSelect label={t('academic_year')} name="academic_year_id" options={years} />
        <div className="grid gap-3 sm:grid-cols-2">
          <MasterField label={t('class_name')} name="nama_kelas" maxLength={20} required />
          <MasterField label={t('grade')} name="tingkat" type="number" min={1} max={12} required />
        </div>
      </MasterForm>
      <MasterForm
        label={t('save_homeroom')}
        conflictMessage={t('homeroom_conflict')}
        onSaved={() => {
          setClassId('');
        }}
        blocked={classes.length === 0 ? t('need_class') : undefined}
        action={async (data) =>
          await setHomeroomTeacher(
            masterId(data, 'class_id'),
            masterText(data, 'staff_id') === 'none' ? null : masterId(data, 'staff_id'),
          )
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <MasterSelect
            label={t('class')}
            name="class_id"
            options={classes}
            onChange={setClassId}
          />
          <MasterSelect
            key={classId}
            label={t('homeroom')}
            name="staff_id"
            options={[
              ...(selected ? teachers : []),
              { value: 'none', label: t('remove_homeroom') },
            ]}
          />
        </div>
      </MasterForm>
    </MasterPanel>
  );
}

export function MasterHolidays(props: { data: MasterData }) {
  const t = useTranslations('MasterDataPage');
  const years = academicYearOptions(props.data);
  const kinds = [
    { value: 'nasional', label: t('holiday_national') },
    { value: 'cuti_bersama', label: t('holiday_shared') },
    { value: 'sekolah', label: t('holiday_school') },
  ];
  return (
    <MasterPanel id="holidays" title={t('holidays')}>
      <MasterList empty={props.data.holidays.length === 0}>
        {props.data.holidays.map((holiday) => (
          <MasterItem
            key={holiday.id}
            title={holiday.keterangan}
            details={[
              holiday.tanggal,
              kinds.find((item) => item.value === holiday.jenis)?.label,
              years.find((item) => item.value === holiday.academic_year_id)?.label,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
      </MasterList>
      <MasterForm
        label={t('add_holiday')}
        blocked={years.length === 0 ? t('need_year') : undefined}
        action={async (data) =>
          await createHoliday({
            academic_year_id: masterId(data, 'academic_year_id'),
            tanggal: masterText(data, 'tanggal'),
            keterangan: masterText(data, 'keterangan'),
            jenis: masterText(data, 'jenis'),
          })
        }
      >
        <MasterSelect label={t('academic_year')} name="academic_year_id" options={years} />
        <div className="grid gap-3 sm:grid-cols-2">
          <MasterField label={t('holiday_date')} name="tanggal" type="date" required />
          <MasterSelect label={t('holiday_kind')} name="jenis" options={kinds} />
        </div>
        <MasterField label={t('holiday_note')} name="keterangan" maxLength={150} required />
      </MasterForm>
    </MasterPanel>
  );
}
