'use client';

import { useTranslations } from 'next-intl';
import type { StudentRecap } from '@/types/recap';

const ATTENTION_ALPA_THRESHOLD = 1;

const ATTENTION_RATE_THRESHOLD = 90;

/**
 * Percentage pill tone for a student's attendance rate.
 *
 * @param rate - Attendance percentage 0-100.
 * @returns Tailwind classes for the percentage pill.
 */
function percentageTone(rate: number) {
  return rate >= ATTENTION_RATE_THRESHOLD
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
 * First two initials of a name, used by the avatar bubble.
 *
 * @param name - Student name.
 * @returns Up to two uppercase initials.
 */
function initialsOf(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/**
 * One recap table row.
 *
 * @param props - Row props holding the student and the calendar opener.
 * @returns A table row describing one student's recap.
 */
function RecapRow(props: {
  student: StudentRecap;
  onOpenCalendar: (student: StudentRecap) => void;
}) {
  const t = useTranslations('PresensiHistoriPage');
  const { student } = props;
  const needsAttention =
    student.total_alpa > ATTENTION_ALPA_THRESHOLD ||
    student.persentase_hadir < ATTENTION_RATE_THRESHOLD;

  return (
    <tr
      className={`transition-colors hover:bg-canvas-base/50 ${needsAttention ? 'bg-amber-surface/30' : ''}`}
    >
      <th
        aria-label={t('row_student_aria', { name: student.student_name })}
        className="px-6 py-4 text-left font-normal"
        scope="row"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pine-light text-sm font-bold text-pine-deep shadow-inner">
            {initialsOf(student.student_name)}
          </div>
          <div>
            <div className="flex items-center gap-2 font-label-md text-label-md font-bold text-text-primary">
              <span>{student.student_name}</span>
              {needsAttention && <span className="h-2 w-2 rounded-full bg-error" />}
            </div>
            <div className="font-caption text-caption text-text-muted">
              {t('row_identity', { id: student.student_id, className: student.class_name })}
            </div>
          </div>
        </div>
      </th>
      <td className="px-4 py-4 text-center font-medium text-text-primary">{student.total_hadir}</td>
      <td className="px-4 py-4 text-center font-medium text-text-primary">{student.total_sakit}</td>
      <td className="px-4 py-4 text-center font-medium text-text-primary">{student.total_izin}</td>
      <td className="bg-error-container/20 px-4 py-4 text-center font-bold text-error">
        {student.total_alpa}
      </td>
      <td className="px-4 py-4 text-center">
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-caption text-caption font-semibold ${percentageTone(student.persentase_hadir)}`}
        >
          {student.persentase_hadir}%
        </div>
      </td>
      <td className="px-4 py-4 text-center">
        <span
          className={`inline-flex items-center rounded-lg px-2.5 py-1 font-caption text-caption font-semibold ${lockTone(student.status_kunci)}`}
        >
          {student.status_kunci === 'dikunci'
            ? t('detail_status_locked')
            : t('detail_status_draft')}
        </span>
      </td>
      <td className="px-6 py-4 text-right">
        <button
          className="inline-flex items-center gap-1.5 rounded-xl bg-pine-deep px-3.5 py-2 font-label-md text-label-md font-semibold text-on-primary shadow-sm transition-all hover:bg-pine-hover"
          onClick={() => {
            props.onOpenCalendar(student);
          }}
          type="button"
        >
          <span className="material-symbols-outlined text-[16px]">calendar_month</span>
          {t('btn_calendar')}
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
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-border-subtle bg-canvas-base/70 font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
          <th className="px-6 py-3 font-semibold">{t('col_name')}</th>
          <th className="px-4 py-3 text-center font-semibold">{t('legend_hadir')}</th>
          <th className="px-4 py-3 text-center font-semibold">{t('legend_sakit')}</th>
          <th className="px-4 py-3 text-center font-semibold">{t('legend_izin')}</th>
          <th className="px-4 py-3 text-center font-semibold">{t('legend_alpa')}</th>
          <th className="px-4 py-3 text-center font-semibold">{t('col_rate')}</th>
          <th className="px-4 py-3 text-center font-semibold">{t('col_lock')}</th>
          <th className="px-6 py-3 text-right font-semibold">{t('col_action')}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-subtle font-body-md text-body-md">
        {props.students.map((student) => (
          <RecapRow key={student.id} onOpenCalendar={props.onOpenCalendar} student={student} />
        ))}
      </tbody>
    </table>
  );
}
