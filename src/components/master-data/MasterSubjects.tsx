import { useTranslations } from 'next-intl';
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
import { classOptions, teacherOptions } from '@/components/master-data/masterDataOptions';
import { assignSubject, createSubject } from '@/services/masterDataApi';
import type { MasterData } from '@/services/masterDataApi';

export function MasterSubjects(props: { data: MasterData }) {
  const t = useTranslations('MasterDataPage');
  const classes = classOptions(props.data);
  const subjects = props.data.subjects.map((item) => ({
    value: item.id,
    label: `${item.kode} · ${item.nama}`,
  }));
  const teachers = teacherOptions(props.data);
  const subjectNames = new Map(subjects.map((item) => [item.value, item.label]));
  const classNames = new Map(classes.map((item) => [item.value, item.label]));
  const teacherNames = new Map(props.data.staff.map((item) => [item.id, item.nama]));
  let missingChoice;
  if (classes.length === 0) {
    missingChoice = t('need_class');
  } else if (subjects.length === 0) {
    missingChoice = t('need_subject');
  } else if (teachers.length === 0) {
    missingChoice = t('need_teacher');
  }
  return (
    <MasterPanel id="subjects" title={t('subjects')}>
      <MasterList empty={subjects.length === 0}>
        {subjects.map((subject) => (
          <MasterItem key={subject.value} title={subject.label} />
        ))}
      </MasterList>
      <MasterForm
        label={t('add_subject')}
        action={async (data) =>
          await createSubject({
            kode: masterText(data, 'kode'),
            nama: masterText(data, 'nama'),
          })
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <MasterField label={t('subject_code')} name="kode" required maxLength={20} />
          <MasterField label={t('subject_name')} name="nama" required maxLength={100} />
        </div>
      </MasterForm>
      <h3 className="text-sm font-semibold text-text-primary">{t('assignments')}</h3>
      <MasterList empty={props.data.assignments.length === 0}>
        {props.data.assignments.map((item) => (
          <MasterItem
            key={item.id}
            title={subjectNames.get(item.subject_id) ?? t('unknown_record')}
            details={[classNames.get(item.class_id), teacherNames.get(item.teacher_id)]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
      </MasterList>
      <MasterForm
        label={t('save_assignment')}
        blocked={missingChoice}
        action={async (data) =>
          await assignSubject({
            classId: masterId(data, 'class_id'),
            subjectId: masterId(data, 'subject_id'),
            teacherId: masterId(data, 'teacher_id'),
          })
        }
      >
        <MasterSelect label={t('class')} name="class_id" options={classes} />
        <div className="grid gap-3 sm:grid-cols-2">
          <MasterSelect label={t('subject')} name="subject_id" options={subjects} />
          <MasterSelect label={t('teacher_role')} name="teacher_id" options={teachers} />
        </div>
      </MasterForm>
    </MasterPanel>
  );
}
