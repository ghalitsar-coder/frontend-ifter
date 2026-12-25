'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { MaterialIcon } from '@/components/landing/MaterialIcon';

/**
 * Checkout-with-QR modal adapted from the Stitch dialog. The backend only issues school QR
 * sessions to TU staff, so instead of showing a fake personal QR it explains the limit and
 * offers the working camera scan flow.
 *
 * @param props - Teacher identity, close handler and camera-switch handler.
 * @returns Modal dialog with the honest unavailable-QR state.
 */
export function TeacherAttendanceQrModal(props: {
  name: string;
  school: string;
  onClose: () => void;
  onSwitchToCamera: () => void;
}) {
  const t = useTranslations('TeacherAttendancePage');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        props.onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
    // oxlint-disable-next-line exhaustive-deps
  }, []);

  return (
    <dialog
      aria-labelledby="teacher-qr-modal-title"
      aria-modal="true"
      className="fixed inset-0 z-50 m-0 flex h-dvh w-full max-w-none items-center justify-center border-0 bg-pine-deep/60 p-4 backdrop-blur-sm"
      open
    >
      <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-md flex-col overflow-y-auto rounded-[28px] border border-border-subtle bg-surface-card text-on-surface shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle p-6 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-pine-deep/15 bg-pine-light text-pine-deep">
              <MaterialIcon className="text-[24px]" name="qr_code_2" />
            </div>
            <div className="flex flex-col">
              <h3
                className="font-headline-sm text-[19px] leading-snug font-bold tracking-tight text-pine-deep"
                id="teacher-qr-modal-title"
              >
                {t('qr_modal_title')}
              </h3>
              <p className="mt-0.5 font-caption text-caption leading-snug text-secondary">
                {t('qr_modal_subtitle')}
              </p>
            </div>
          </div>
          <button
            aria-label={t('qr_modal_close')}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-subtle bg-surface-container-low text-secondary transition-colors hover:bg-pine-light hover:text-pine-deep"
            onClick={props.onClose}
            type="button"
          >
            <MaterialIcon className="text-[18px]" name="close" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-4 p-6">
          <div className="flex w-full items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface-container-low px-3 py-1 font-caption text-caption font-bold text-secondary">
              <span className="size-2 rounded-full bg-outline" />
              {t('qr_modal_status_unavailable')}
            </span>
            <span className="inline-flex items-center rounded-full border border-amber-gold/40 bg-amber-surface px-2.5 py-1 font-caption text-caption font-semibold text-amber-dark">
              {t('qr_modal_chip')}
            </span>
          </div>

          <div className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border-control bg-surface-container-low p-6 text-center">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-pine-light text-pine-deep">
              <MaterialIcon className="text-[34px]" name="qr_code_2" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="font-label-md text-label-md font-bold text-pine-deep">
                {t('qr_modal_unavailable_title')}
              </p>
              <p className="font-caption text-caption leading-relaxed text-secondary">
                {t('qr_modal_unavailable_description')}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-0.5 text-center">
            <span className="font-label-md text-label-md font-bold text-pine-deep">
              {props.name}
            </span>
            <span className="font-caption text-caption text-secondary">{props.school}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border-subtle bg-surface-container-low/50 p-6 pt-4">
          <button
            className="h-11 cursor-pointer rounded-xl border border-border-subtle bg-surface-card px-5 font-label-md text-label-md font-semibold text-secondary transition-colors hover:bg-surface-container-high hover:text-pine-deep"
            onClick={props.onClose}
            type="button"
          >
            {t('qr_modal_close')}
          </button>
          <button
            className="flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-white shadow-sm transition-all hover:bg-pine-hover"
            onClick={props.onSwitchToCamera}
            type="button"
          >
            <MaterialIcon className="text-[18px] text-amber-gold" name="qr_code_scanner" />
            {t('qr_modal_switch_camera')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
