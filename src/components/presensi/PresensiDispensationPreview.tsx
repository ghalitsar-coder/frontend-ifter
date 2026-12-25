'use client';

import { useTranslations } from 'next-intl';

/**
 * Overlay that previews a chosen or stored absence letter with the browser's
 * native PDF viewer or an image element, so no extra rendering library is needed.
 *
 * @param props - File name, MIME type, object URL, and close handler.
 * @returns Fullscreen preview overlay.
 */
export function PresensiDispensationPreview(props: {
  fileName: string;
  mimeType: string;
  url: string;
  onClose: () => void;
}) {
  const t = useTranslations('PresensiPage');
  const isImage = props.mimeType.startsWith('image/');

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-space-sm backdrop-blur-sm sm:p-space-lg">
      <dialog
        aria-label={props.fileName}
        aria-modal="true"
        autoFocus
        className="relative m-auto flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-0 bg-surface-card p-0 text-on-surface shadow-2xl"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            props.onClose();
          }
        }}
        open
        tabIndex={-1}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle bg-surface-card px-4 py-3">
          <p className="truncate font-label-md text-label-md font-semibold text-on-surface">
            {props.fileName}
          </p>
          <button
            aria-label={t('modal_close')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-container hover:text-text-primary"
            onClick={props.onClose}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-canvas-base p-3">
          {isImage ? (
            // eslint-disable-next-line next/no-img-element -- blob URL from the chosen file cannot use next/image
            <img
              alt={props.fileName}
              className="max-h-[75vh] w-auto max-w-full object-contain"
              src={props.url}
            />
          ) : (
            <object
              aria-label={props.fileName}
              className="h-[75vh] w-full"
              data={props.url}
              type={props.mimeType}
            >
              <a href={props.url} rel="noreferrer" target="_blank">
                {props.fileName}
              </a>
            </object>
          )}
        </div>
      </dialog>
    </div>
  );
}
