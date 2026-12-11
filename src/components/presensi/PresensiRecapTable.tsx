'use client';

import { useTranslations } from 'next-intl';
import type { StudentRecap } from '@/types/recap';

/**
 * Percentage pill tone for a student's attendance rate.
 *
 * @param rate - Attendance percentage 0-100.
 * @returns Tailwind classes for the percentage pill.
 */
function percentageTone(rate: number) {
  return rate >= 90
    ? 'bg-status-present text-pine-deep'
    : 'bg-amber-surface text-amber-dark';
}

/**
 * Badge tone for the recap lock state.
 *
 * @param statusKunci - Recap lock state from the backend.
 * @returns Tailwind classes for the lock badge.
 */
function lockTone(statusKunci: StudentRecap['status_kunci']) {
  return statusKunci === 'dikunci'
    ? 'bg-emerald-100 text-emerald-800'
    : 'bg-amber-100 text-amber-800';
}

/**
 * One recap table row.
 *
 * @param props - Row props holding the student and the calendar opener.
 * @returns A table row describing one student's recap.
 */
function RecapRow(props: { student: StudentRecap; onOpenCalendar: (student: StudentRecap) => void }) {
  const { student } = props;
  const needsAttention = student.total_alpa > 1 || (student.total_dijadwalkan > 0 && student.persentase_hadir < 90);
  const initials = student.student_name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <tr className={`hover:bg-canvas-base/50 transition-colors ${needsAttention ? 'bg-amber-surface/30' : ''}`}>
      <th scope='row' aria-label={`Siswa ${student.student_name}`} className='py-4 px-6 text-left font-normal'>
        <div className='flex items-center gap-3'>
          <div className='w-10 h-10 rounded-full bg-pine-light text-pine-deep flex items-center justify-center font-bold text-sm shadow-inner shrink-0'>
            {initials}
          </div>
          <div>
            <div className='font-label-md text-label-md font-bold text-text-primary flex items-center gap-2'>
              <span>{student.student_name}</span>
              {needsAttention && <span className='w-2 h-2 rounded-full bg-error' />}
            </div>
            <div className='font-caption text-caption text-text-muted'>
              ID: {student.student_id} • Kelas {student.class_name}
            </div>
          </div>
        </div>
      </th>
      <td className='py-4 px-4 text-center font-medium text-text-primary'>{student.total_hadir}</td>
      <td className='py-4 px-4 text-center font-medium text-text-primary'>{student.total_sakit}</td>
      <td className='py-4 px-4 text-center font-medium text-text-primary'>{student.total_izin}</td>
      <td className='py-4 px-4 text-center font-bold text-error bg-error-container/20'>{student.total_alpa}</td>
      <td className='py-4 px-4 text-center font-medium text-text-primary'>{student.total_belum_tercatat}</td>
      <td className='py-4 px-4 text-center'>
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-caption text-caption font-semibold ${percentageTone(student.persentase_hadir)}`}
        >
          {student.total_dijadwalkan > 0 ? `${student.persentase_hadir}%` : '—'}
        </div>
      </td>
      <td className='py-4 px-4 text-center'>
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-lg font-caption text-caption font-semibold ${lockTone(student.status_kunci)}`}
        >
          {student.status_kunci === 'dikunci' ? 'Dikunci (Verified)' : 'Draft'}
        </span>
      </td>
      <td className='py-4 px-6 text-right'>
        <button
          onClick={() => {
            props.onOpenCalendar(student);
          }}
          className='px-3.5 py-2 rounded-xl bg-pine-deep text-on-primary hover:bg-pine-hover font-label-md text-label-md font-semibold shadow-sm transition-all inline-flex items-center gap-1.5'
          type='button'
        >
          <span className='material-symbols-outlined text-[16px]'>calendar_month</span>
          Kalender &amp; Koreksi
        </button>
      </td>
    </tr>
  );
}

/**
 * Recap table listing the students of one page.
 *
 * @param props - Students of the active page plus the calendar opener.
 * @returns The recap table element.
 */
export function PresensiRecapTable(props: {
  students: StudentRecap[];
  onOpenCalendar: (student: StudentRecap) => void;
}) {
  const t = useTranslations('PresensiHistoriPage');
  return (
    <table className='w-full text-left border-collapse'>
      <thead>
        <tr className='bg-canvas-base/70 border-b border-border-subtle text-text-muted font-eyebrow text-eyebrow uppercase tracking-wider'>
          <th className='py-3 px-6 font-semibold'>{t('col_name')}</th>
          <th className='py-3 px-4 font-semibold text-center'>{t('legend_hadir')}</th>
          <th className='py-3 px-4 font-semibold text-center'>{t('legend_sakit')}</th>
          <th className='py-3 px-4 font-semibold text-center'>{t('legend_izin')}</th>
          <th className='py-3 px-4 font-semibold text-center'>{t('legend_alpa')}</th>
          <th className='py-3 px-4 font-semibold text-center'>{t('legend_missing')}</th>
          <th className='py-3 px-4 font-semibold text-center'>{t('col_rate')}</th>
          <th className='py-3 px-4 font-semibold text-center'>{t('col_lock')}</th>
          <th className='py-3 px-6 font-semibold text-right'>{t('col_action')}</th>
        </tr>
      </thead>
      <tbody className='divide-y divide-border-subtle font-body-md text-body-md'>
        {props.students.map((student) => (
          <RecapRow
            key={`${student.class_id}:${student.student_id}`}
            student={student}
            onOpenCalendar={props.onOpenCalendar}
          />
        ))}
      </tbody>
    </table>
  );
}
