'use client';

import { useTranslations } from 'next-intl';
import {
  dispensationDurationDays,
  formatDispensationDate,
  formatMegabytes,
} from '@/components/presensi/presensiDispensation';
import type { LetterRecord } from '@/services/presensiApi';
import type { PresensiStudent } from '@/types/presensi';

/**
 * Read-only body of the absence-letter dialog: student identity, category, note,
 * period and stored document of one approved letter.
 *
 * @param props - Student, approved letter, document actions, and busy state.
 * @returns The letter detail sections.
 */
export function PresensiDispensationForm(props: {
  student: PresensiStudent;
  ordinal: number;
  letter: LetterRecord;
  documentBusy?: boolean;
  onPreviewDocument: () => void;
  onDownloadDocument: () => void;
}) {
  const t = useTranslations('PresensiPage');
  const { letter } = props;
  const categoryLabel =
    letter.category === 'sakit' ? t('form_category_sick') : t('form_category_dispensation');
  const duration = dispensationDurationDays(letter.starts_on, letter.ends_on);
  const studentNote = props.student.note?.trim() ?? '';
  const letterNote = letter.note.trim();
  const absenceNote = studentNote === '' ? letterNote : studentNote;
  const showLetterNote = letterNote !== '' && letterNote !== absenceNote;

  return (
    <div className="flex-1 space-y-space-lg overflow-y-auto px-space-xl py-space-md">
      <div className="flex flex-col justify-between gap-space-md rounded-xl bg-canvas-base p-space-md shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-center gap-space-md">
          <div className="relative shrink-0">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-pine-deep font-headline-sm text-headline-sm font-semibold tracking-tight text-surface shadow-inner">
              {props.student.initials}
            </div>
            <span className="absolute right-[-0.25rem] bottom-[-0.25rem] flex h-5 w-5 items-center justify-center rounded-full bg-amber-gold shadow-sm">
              <span className="material-symbols-outlined text-[12px] font-bold text-pine-deep">
                verified
              </span>
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-space-sm">
              <h3 className="font-label-md text-label-md font-semibold text-text-primary">
                {t('form_student_name', {
                  ordinal: String(props.ordinal).padStart(2, '0'),
                  name: props.student.name,
                })}
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-pine-light px-2 py-0.5 font-caption text-caption font-semibold text-pine-deep">
                <span className="h-1.5 w-1.5 rounded-full bg-pine-deep" />
                {categoryLabel}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-space-md gap-y-0.5 font-caption text-caption text-text-muted">
              <span>
                {t('form_nisn_label')}{' '}
                <span className="font-mono text-text-primary">{props.student.nisn}</span>
              </span>
              <span className="text-outline-variant">•</span>
              <span>{letter.class_name}</span>
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 self-start rounded-full bg-pine-light px-2.5 py-1 font-caption text-caption font-semibold text-pine-deep sm:self-auto">
          <span className="material-symbols-outlined text-[16px]">verified</span>
          {t('form_file_verified')}
        </span>
      </div>

      <div>
        <label className="mb-space-xs block font-eyebrow text-eyebrow tracking-wider text-text-muted uppercase">
          {t('form_category_label')}
        </label>
        <div className="grid grid-cols-2 gap-space-sm rounded-xl bg-surface-container p-1">
          {(['sakit', 'izin'] as const).map((category) => {
            const active = letter.category === category;

            return (
              <div
                className={`flex items-center justify-center gap-space-sm rounded-lg px-space-md py-2 font-label-md text-label-md ${
                  active
                    ? 'bg-pine-deep font-semibold text-surface shadow-sm'
                    : 'text-text-muted'
                }`}
                key={category}
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${active ? 'text-amber-gold' : ''}`}
                >
                  {category === 'sakit' ? 'medical_services' : 'military_tech'}
                </span>
                <span>
                  {t(category === 'sakit' ? 'form_category_sick' : 'form_category_dispensation')}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-space-xs">
        <label className="block font-label-md text-label-md font-semibold text-text-primary">
          {t('detail_note_label')}
        </label>
        <p className="rounded-xl bg-surface-card p-space-md font-body-md text-body-md leading-relaxed text-text-primary shadow-sm">
          {absenceNote || '—'}
        </p>
      </div>

      {showLetterNote ? (
        <div className="space-y-space-xs">
          <label className="block font-label-md text-label-md font-semibold text-text-primary">
            {t('detail_letter_note_label')}
          </label>
          <p className="rounded-xl bg-surface-card p-space-md font-body-md text-body-md leading-relaxed text-text-primary shadow-sm">
            {letter.note}
          </p>
        </div>
      ) : null}

      <div className="space-y-space-xs">
        <div className="flex items-center justify-between">
          <label className="block font-label-md text-label-md font-semibold text-text-primary">
            {t('form_period_label')}
          </label>
          {duration > 0 ? (
            <span className="rounded-full bg-amber-surface px-2 py-0.5 font-caption text-caption font-semibold text-amber-dark">
              {t('detail_duration', { count: duration })}
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-1 gap-space-sm sm:grid-cols-2">
          <div className="flex items-center gap-space-sm rounded-xl bg-surface-card p-space-sm shadow-sm">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-container text-pine-deep">
              <span className="material-symbols-outlined text-[20px]">calendar_today</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-caption text-caption text-text-muted">
                {t('form_start_date')}
              </p>
              <p className="truncate font-label-md text-label-md font-semibold text-text-primary">
                {formatDispensationDate(letter.starts_on)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-space-sm rounded-xl bg-surface-card p-space-sm shadow-sm">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-container text-pine-deep">
              <span className="material-symbols-outlined text-[20px]">event_repeat</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-caption text-caption text-text-muted">{t('form_end_date')}</p>
              <p className="truncate font-label-md text-label-md font-semibold text-text-primary">
                {formatDispensationDate(letter.ends_on)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-space-xs">
        <div className="flex items-center justify-between">
          <label className="block font-label-md text-label-md font-semibold text-text-primary">
            {t('form_file_label')}
          </label>
          <span className="font-caption text-caption text-text-muted">
            {t('form_file_format')}
          </span>
        </div>
        <div className="flex items-center justify-between gap-space-md rounded-xl bg-surface-card p-space-md shadow-sm">
          <div className="flex min-w-0 items-center gap-space-md">
            <div className="text-error flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-error-container shadow-sm">
              <span className="material-symbols-outlined text-[24px]">picture_as_pdf</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-space-xs">
                <p className="max-w-[260px] truncate font-label-md text-label-md font-semibold text-text-primary sm:max-w-md">
                  {letter.filename}
                </p>
                <span className="hidden items-center gap-0.5 rounded-full bg-pine-light px-2 py-0.5 font-caption text-caption font-semibold text-pine-deep sm:inline-flex">
                  <span className="material-symbols-outlined text-[14px]">check_circle</span>
                  {t('form_file_verified')}
                </span>
              </div>
              <p className="font-caption text-caption text-text-muted">
                {formatMegabytes(letter.document_size)} MB
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-space-xs">
            <button
              className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-container hover:text-pine-deep disabled:pointer-events-none disabled:opacity-50"
              disabled={props.documentBusy}
              onClick={props.onPreviewDocument}
              title={t('form_file_view')}
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">visibility</span>
            </button>
            <button
              className="hover:text-error flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-error-container disabled:pointer-events-none disabled:opacity-50"
              disabled={props.documentBusy}
              onClick={props.onDownloadDocument}
              title={t('verified_download')}
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
            </button>
          </div>
        </div>
      </div>

      {letter.decision_reason ? (
        <div className="space-y-space-xs">
          <label className="block font-label-md text-label-md font-semibold text-text-primary">
            {t('detail_decision_label')}
          </label>
          <p className="rounded-xl bg-surface-container-low p-space-md font-caption text-caption leading-relaxed text-text-muted shadow-sm">
            {letter.decision_reason}
          </p>
        </div>
      ) : null}
    </div>
  );
}
