'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PresensiSpinner } from '@/components/presensi/PresensiSpinner';
import {
  DISPENSATION_LAYOUT,
  EMPTY_DISPENSATION_DRAFT,
  formatDispensationDate,
  nextDispensationState,
  readDispensationBase64,
} from '@/components/presensi/presensiDispensation';
import type {
  DispensationCategory,
  DispensationDraft,
} from '@/components/presensi/presensiDispensation';
import { downloadStoredLetterDocument, storedLetterObjectUrl } from '@/components/presensi/presensiDispensationDocument';
import { presensiErrorKey } from '@/components/presensi/presensiErrors';
import { PresensiDispensationPreview } from '@/components/presensi/PresensiDispensationPreview';
import { PresensiDispensationRecord } from '@/components/presensi/PresensiDispensationRecord';
import { PresensiDispensationUpload } from '@/components/presensi/PresensiDispensationUpload';
import { getLetterDocument } from '@/services/presensiApi';
import type { LetterRecord } from '@/services/presensiApi';
import type { DispensationState, PresensiStudent } from '@/types/presensi';

const SHELL_CLASSES = {
  record: {
    backdrop: 'bg-primary/40',
    card: 'max-w-2xl max-h-[942px] rounded-2xl shadow-xl',
  },
  register: {
    backdrop: 'bg-pine-deep/40',
    card: 'max-w-[760px] rounded-[24px] shadow-[0_24px_64px_rgba(23,63,54,0.18)]',
  },
  upload: {
    backdrop: 'bg-black/45',
    card: 'max-w-[620px] rounded-3xl border border-border-subtle shadow-[0_20px_50px_rgba(0,0,0,0.16)]',
  },
} as const;

/**
 * Absence note dialog for permission and sick letters, showing the stored letter
 * when one covers the selected date and the upload form otherwise.
 *
 * @param props - Student context, existing letter, and save handlers.
 * @returns Modal overlay for the letter flow.
 */
export function PresensiDispensationModal(props: {
  student: PresensiStudent;
  ordinal: number;
  date: string;
  className: string;
  canSubmit: boolean;
  existingLetter?: LetterRecord | null;
  lettersLoading?: boolean;
  lettersError?: boolean;
  onCategoryChange: (category: DispensationCategory) => void;
  onClose: () => void;
  onSubmit: (input: {
    draft: DispensationDraft;
    document: string;
    requestId: string;
    signal: AbortSignal;
  }) => Promise<LetterRecord>;
  onSaveNote: (note: string) => void;
}) {
  const t = useTranslations('PresensiPage');
  const [state, setState] = useState<DispensationState>('initial');
  const [savedLetter, setSavedLetter] = useState<LetterRecord | null>(null);
  const [draft, setDraft] = useState<DispensationDraft>(() => ({
    ...EMPTY_DISPENSATION_DRAFT,
    category: props.student.status === 'sakit' ? 'sakit' : 'izin',
    endDate: props.date,
    note: props.student.note ?? '',
    startDate: props.date,
  }));
  const [absenceNote, setAbsenceNote] = useState(props.student.note ?? '');
  const [abort, setAbort] = useState<AbortController | null>(null);
  const [percent, setPercent] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [documentBusy, setDocumentBusy] = useState(false);
  const [preview, setPreview] = useState<{
    fileName: string;
    mimeType: string;
    url: string;
  } | null>(null);
  const requestId = useRef<string | null>(null);
  const letter = savedLetter ?? props.existingLetter ?? null;
  const dateLabel = formatDispensationDate(props.date);
  const shell = SHELL_CLASSES[DISPENSATION_LAYOUT[letter ? 'detail' : state]];
  const needsLetter = props.student.status !== 'alpa' || Boolean(props.student.approvedLetter);

  function handleDraftChange(next: DispensationDraft) {
    requestId.current = null;
    setSubmitError(null);
    if (next.category !== draft.category) {
      props.onCategoryChange(next.category);
    }
    setDraft(next);
  }

  async function upload() {
    const next = nextDispensationState(state, { draft, type: 'submit' });
    if (next !== 'uploading' || !draft.document) {
      setState(next);
      return;
    }

    setState('uploading');
    setSubmitError(null);
    setPercent(0);
    const controller = new AbortController();
    setAbort(controller);
    requestId.current ??= crypto.randomUUID();
    try {
      const document = await readDispensationBase64({
        file: draft.document,
        onProgress: setPercent,
        signal: controller.signal,
      });
      if (document === null) {
        setState('initial');
        return;
      }

      const saved = await props.onSubmit({
        document,
        draft,
        requestId: requestId.current,
        signal: controller.signal,
      });
      setPercent(100);
      setSavedLetter(saved);
      requestId.current = null;
      setState('detail');
    } catch (error) {
      if (controller.signal.aborted) {
        setState('initial');
        return;
      }
      setState('initial');
      setSubmitError(t(presensiErrorKey(error)));
    } finally {
      setAbort(null);
    }
  }

  function cancelUpload() {
    abort?.abort();
    setAbort(null);
    setState(nextDispensationState(state, { type: 'uploadCancelled' }));
  }

  function closePreview() {
    if (preview !== null) {
      URL.revokeObjectURL(preview.url);
    }
    setPreview(null);
  }

  function closeModal() {
    closePreview();
    props.onClose();
  }

  function previewFile(file: File) {
    closePreview();
    const lowerName = file.name.toLowerCase();
    let mimeType = file.type;
    if (mimeType === '') {
      if (lowerName.endsWith('.pdf')) {
        mimeType = 'application/pdf';
      } else {
        mimeType = lowerName.endsWith('.png') ? 'image/png' : 'image/jpeg';
      }
    }
    setPreview({ fileName: file.name, mimeType, url: URL.createObjectURL(file) });
  }

  async function openDocument(mode: 'download' | 'preview') {
    if (!letter) {
      return;
    }
    setDocumentBusy(true);
    setSubmitError(null);
    try {
      const document = await getLetterDocument(letter.id);
      if (mode === 'download') {
        downloadStoredLetterDocument(document);
        return;
      }
      closePreview();
      setPreview({
        fileName: document.filename,
        mimeType: document.mime_type,
        url: storedLetterObjectUrl(document),
      });
    } catch (error) {
      setSubmitError(t(presensiErrorKey(error)));
    } finally {
      setDocumentBusy(false);
    }
  }

  function closeButton() {
    return (
      <button
        aria-label={t('modal_close')}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface-card text-on-surface-variant shadow-xs transition-all hover:bg-surface-container hover:text-on-surface active:scale-95"
        onClick={closeModal}
        type="button"
      >
        <span className="material-symbols-outlined text-[20px]">close</span>
      </button>
    );
  }

  function body() {
    if (!letter && props.lettersLoading && needsLetter) {
      return (
        <output className="flex flex-col gap-5 p-8 text-center">
          <div className="flex items-center justify-between text-left">
            <div>
              <p className="font-caption text-caption text-text-muted">{t('modal_eyebrow')}</p>
              <h2
                className="font-headline-sm text-headline-sm font-bold text-pine-deep"
                id="dispensation-title"
              >
                {props.student.name}
              </h2>
            </div>
            {closeButton()}
          </div>
          <div className="flex flex-col items-center gap-3 py-6">
            <PresensiSpinner className="h-8 w-8 text-pine-deep" />
            <p className="font-caption text-caption text-text-muted">{t('letter_loading')}</p>
          </div>
        </output>
      );
    }

    if (!letter && props.lettersError && needsLetter) {
      return (
        <div className="flex flex-col gap-5 p-6" role="alert">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="font-caption text-caption text-text-muted">{t('modal_eyebrow')}</p>
              <h2
                className="font-headline-sm text-headline-sm font-bold text-pine-deep"
                id="dispensation-title"
              >
                {props.student.name}
              </h2>
            </div>
            {closeButton()}
          </div>
          <p className="font-body-md text-body-md text-text-muted">{t('error_generic')}</p>
          <div className="flex justify-end">
            <button
              className="rounded-xl border border-border-subtle bg-surface-card px-4 py-2.5 font-label-md text-label-md font-semibold text-on-surface-variant transition-all hover:bg-surface-container active:scale-95"
              onClick={closeModal}
              type="button"
            >
              {t('modal_cancel')}
            </button>
          </div>
        </div>
      );
    }

    if (letter) {
      return (
        <PresensiDispensationRecord
          className={props.className}
          dateLabel={dateLabel}
          documentBusy={documentBusy}
          errorMessage={submitError}
          letter={letter}
          onClose={closeModal}
          onDownloadDocument={() => {
            void openDocument('download');
          }}
          onPreviewDocument={() => {
            void openDocument('preview');
          }}
          ordinal={props.ordinal}
          student={props.student}
        />
      );
    }

    if (props.student.status === 'alpa') {
      return (
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="font-caption text-caption font-semibold tracking-wide text-amber-dark uppercase">
                {t('modal_eyebrow')}
              </p>
              <h2
                className="font-headline-sm text-headline-sm font-bold text-pine-deep"
                id="dispensation-title"
              >
                {props.student.name}
              </h2>
              <p className="font-caption text-caption text-text-muted">
                {props.className} · {dateLabel}
              </p>
            </div>
            {closeButton()}
          </div>
          <label className="block space-y-2 font-label-md text-label-md font-semibold text-on-surface">
            {t('absence_note_label')}
            <textarea
              className="w-full rounded-xl border border-border-control bg-surface-card p-3 font-body-md text-body-md text-on-surface focus:border-pine-deep focus:ring-1 focus:ring-pine-deep focus:outline-none"
              maxLength={1000}
              onChange={(event) => {
                setAbsenceNote(event.target.value);
              }}
              rows={4}
              value={absenceNote}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              className="rounded-xl border border-border-subtle bg-surface-card px-4 py-2.5 font-label-md text-label-md font-semibold text-on-surface-variant transition-all hover:bg-surface-container active:scale-95"
              onClick={closeModal}
              type="button"
            >
              {t('modal_cancel')}
            </button>
            <button
              className="rounded-xl bg-pine-deep px-4 py-2.5 font-label-md text-label-md font-semibold text-white transition-all hover:bg-pine-hover active:scale-95"
              onClick={() => {
                props.onSaveNote(absenceNote);
              }}
              type="button"
            >
              {t('absence_note_save')}
            </button>
          </div>
        </div>
      );
    }

    if (!props.canSubmit) {
      return (
        <output className="flex flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="font-caption text-caption font-semibold tracking-wide text-amber-dark uppercase">
                {t('modal_eyebrow')}
              </p>
              <h2
                className="font-headline-sm text-headline-sm font-bold text-pine-deep"
                id="dispensation-title"
              >
                {props.student.name}
              </h2>
            </div>
            {closeButton()}
          </div>
          <p className="font-body-md text-body-md text-text-muted">
            {t('dispensation_homeroom_only')}
          </p>
          <div className="flex justify-end">
            <button
              className="rounded-xl border border-border-subtle bg-surface-card px-4 py-2.5 font-label-md text-label-md font-semibold text-on-surface-variant transition-all hover:bg-surface-container active:scale-95"
              onClick={closeModal}
              type="button"
            >
              {t('modal_cancel')}
            </button>
          </div>
        </output>
      );
    }

    return (
      <PresensiDispensationUpload
        className={props.className}
        dateLabel={dateLabel}
        draft={draft}
        errorMessage={submitError}
        onCancelUpload={cancelUpload}
        onClose={closeModal}
        onDraftChange={handleDraftChange}
        onPreviewFile={previewFile}
        onSubmit={() => {
          void upload();
        }}
        ordinal={props.ordinal}
        percent={percent}
        state={state}
        student={props.student}
      />
    );
  }

  return (
    <>
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-space-sm backdrop-blur-md sm:p-space-lg ${shell.backdrop}`}
      >
        <dialog
          aria-labelledby="dispensation-title"
          aria-modal="true"
          autoFocus
          className={`relative my-auto flex w-full flex-col overflow-hidden border-0 bg-surface-card p-0 text-on-surface transition-all duration-200 ${shell.card}`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              closeModal();
            }
          }}
          open
          tabIndex={-1}
        >
          {body()}
        </dialog>
      </div>
      {preview === null ? null : (
        <PresensiDispensationPreview
          fileName={preview.fileName}
          mimeType={preview.mimeType}
          onClose={closePreview}
          url={preview.url}
        />
      )}
    </>
  );
}
