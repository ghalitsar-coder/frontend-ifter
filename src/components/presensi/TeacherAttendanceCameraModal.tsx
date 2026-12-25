'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { MaterialIcon } from '@/components/landing/MaterialIcon';
import { PresensiSpinner } from '@/components/presensi/PresensiSpinner';
import { staffScanErrorKey } from '@/components/presensi/staffScanErrors';
import type { StaffScanErrorKey } from '@/components/presensi/staffScanErrors';
import { useQrCamera } from '@/components/presensi/useQrCamera';
import { Button } from '@/components/ui/button';
import { Link } from '@/libs/I18nNavigation';
import { scanStaffQr } from '@/services/presensiApi';
import type { StaffQrScanResult } from '@/services/presensiApi';

function ScanModalHeader(props: { onClose: () => void }) {
  const t = useTranslations('TeacherAttendancePage');
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border-subtle p-6 pb-4">
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-pine-deep/15 bg-pine-light text-pine-deep">
          <MaterialIcon className="text-[24px]" name="qr_code_2" />
        </div>
        <div className="flex flex-col">
          <h3
            className="font-headline-sm text-[19px] leading-snug font-bold tracking-tight text-pine-deep"
            id="teacher-scan-modal-title"
          >
            {t('scan_modal_title')}
          </h3>
          <p className="mt-0.5 font-caption text-caption leading-snug text-secondary">
            {t('scan_modal_subtitle')}
          </p>
        </div>
      </div>
      <button
        aria-label={t('scan_modal_close')}
        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-subtle bg-surface-container-low text-secondary transition-colors hover:bg-pine-light hover:text-pine-deep"
        onClick={props.onClose}
        type="button"
      >
        <MaterialIcon className="text-[18px]" name="close" />
      </button>
    </div>
  );
}

function ScanModalFooter(props: { onClose: () => void; onShowQr: () => void }) {
  const t = useTranslations('TeacherAttendancePage');
  return (
    <div className="flex items-center justify-end gap-3 border-t border-border-subtle bg-surface-container-low/50 p-6 pt-4">
      <button
        className="h-11 cursor-pointer rounded-xl border border-border-subtle bg-surface-card px-5 font-label-md text-label-md font-semibold text-secondary transition-colors hover:bg-surface-container-high hover:text-pine-deep"
        onClick={props.onClose}
        type="button"
      >
        {t('scan_modal_close')}
      </button>
      <button
        className="flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-white shadow-sm transition-all hover:bg-pine-hover"
        onClick={props.onShowQr}
        type="button"
      >
        <MaterialIcon className="text-[18px] text-amber-gold" name="qr_code_2" />
        {t('scan_modal_show_my_qr')}
      </button>
    </div>
  );
}

function ScanModalStatus(props: {
  active: boolean;
  label: string;
}) {
  const t = useTranslations('TeacherAttendancePage');
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-caption text-caption font-bold ${
          props.active
            ? 'border-pine-deep/15 bg-pine-light text-pine-deep'
            : 'border-border-subtle bg-surface-container-low text-secondary'
        }`}
      >
        <span
          className={`size-2 rounded-full ${props.active ? 'animate-pulse bg-pine-deep' : 'bg-outline'}`}
        />
        {props.label}
      </span>
      <span className="inline-flex items-center rounded-full border border-amber-gold/40 bg-amber-surface px-2.5 py-1 font-caption text-caption font-semibold text-amber-dark">
        {t('scan_modal_chip')}
      </span>
    </div>
  );
}

/**
 * Camera checkout modal adapted from the Stitch QR scan dialog. It uses the live camera first and
 * keeps the existing upload fallback for devices where the camera is blocked or unavailable.
 *
 * @param props - Close, scan success and QR-panel switch handlers.
 * @returns Modal dialog with the camera preview and scan controls.
 */
export function TeacherAttendanceCameraModal(props: {
  onClose: () => void;
  onScanned: (result: StaffQrScanResult) => void;
  onShowQr: () => void;
}) {
  const t = useTranslations('TeacherAttendancePage');
  const scanT = useTranslations('StaffQrScanPage');
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<'idle' | 'reading' | 'sending'>('idle');
  const [cameraError, setCameraError] = useState('');
  const [scanError, setScanError] = useState('');
  const submitting = progress !== 'idle';

  const submitPayload = async (payload: string) => {
    setProgress('sending');
    setScanError('');
    try {
      const result = await scanStaffQr(payload);
      setProgress('idle');
      props.onScanned(result);
    } catch (error) {
      const messages: Record<StaffScanErrorKey, string> = {
        error_already_scanned: scanT('error_already_scanned'),
        error_check_in_required: scanT('error_check_in_required'),
        error_forbidden: scanT('error_forbidden'),
        error_generic: scanT('error_generic'),
        error_invalid_qr: scanT('error_invalid_qr'),
        error_expired_qr: scanT('error_expired_qr'),
        error_not_found: scanT('error_not_found'),
        error_outside_window: scanT('error_outside_window'),
        error_recap_locked: scanT('error_recap_locked'),
        error_session_closed: scanT('error_session_closed'),
        error_unauthorized: scanT('error_unauthorized'),
      };
      setScanError(messages[staffScanErrorKey(error)]);
      setProgress('idle');
    }
  };

  const camera = useQrCamera({
    videoRef,
    onDecoded: (payload) => {
      void submitPayload(payload);
    },
    onError: (key) => {
      const messages = {
        camera_denied: scanT('camera_denied'),
        camera_insecure: scanT('camera_insecure'),
        camera_missing: scanT('camera_missing'),
        camera_unavailable: scanT('camera_unavailable'),
      };
      setCameraError(messages[key]);
    },
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void camera.start();
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
    // The modal mounts once per open action, so the camera starts once.
    // oxlint-disable-next-line exhaustive-deps
  }, []);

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

  const scanning = camera.state === 'scanning';
  const requesting = camera.state === 'requesting';
  const activeStatus = scanning || requesting;

  const startScan = () => {
    setCameraError('');
    setScanError('');
    if (!window.isSecureContext) {
      cameraInputRef.current?.click();
      return;
    }
    void camera.start();
  };

  const scanImage = async (file: File) => {
    camera.stop();
    setCameraError('');
    setScanError('');
    if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) {
      setScanError(scanT('image_invalid'));
      return;
    }
    setProgress('reading');
    const imageUrl = URL.createObjectURL(file);
    try {
      const { decodeQrPhoto } = await import('@/components/presensi/decodeQrPhoto');
      await submitPayload(await decodeQrPhoto(imageUrl));
    } catch {
      setScanError(scanT('image_unreadable'));
      setProgress('idle');
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  };

  let statusLabel = t('scan_modal_status_idle');
  if (progress === 'sending') {
    statusLabel = scanT('sending');
  } else if (progress === 'reading') {
    statusLabel = scanT('reading_photo');
  } else if (requesting) {
    statusLabel = scanT('requesting_camera');
  } else if (scanning) {
    statusLabel = t('scan_modal_status_active');
  }

  let controlLabel = scanT('start_camera');
  let controlIcon = 'qr_code_scanner';
  if (requesting) {
    controlLabel = scanT('cancel_camera');
    controlIcon = 'stop_circle';
  } else if (progress === 'reading') {
    controlLabel = scanT('reading_photo');
  }

  return (
    <dialog
      aria-labelledby="teacher-scan-modal-title"
      aria-modal="true"
      className="fixed inset-0 z-50 m-0 flex h-dvh w-full max-w-none items-center justify-center border-0 bg-pine-deep/60 p-4 backdrop-blur-sm"
      open
    >
      <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-md flex-col overflow-y-auto rounded-[28px] border border-border-subtle bg-surface-card text-on-surface shadow-2xl">
        <ScanModalHeader onClose={props.onClose} />

        <div className="flex flex-col items-center gap-4 p-6">
          <ScanModalStatus active={activeStatus} label={statusLabel} />

          <div className="relative flex h-72 w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-pine-deep/30 bg-[#0B1210] p-4 shadow-inner">
            <video
              aria-label={scanT('camera_preview')}
              className={`absolute inset-0 size-full object-cover ${scanning ? 'block' : 'hidden'}`}
              muted
              playsInline
              ref={videoRef}
            />
            <div
              aria-hidden
              className={`relative flex size-44 items-center justify-center ${scanning ? '' : 'rounded-2xl'}`}
            >
              <span className="absolute top-0 left-0 size-7 rounded-tl-lg border-t-4 border-l-4 border-amber-gold" />
              <span className="absolute top-0 right-0 size-7 rounded-tr-lg border-t-4 border-r-4 border-amber-gold" />
              <span className="absolute bottom-0 left-0 size-7 rounded-bl-lg border-b-4 border-l-4 border-amber-gold" />
              <span className="absolute right-0 bottom-0 size-7 rounded-br-lg border-b-4 border-r-4 border-amber-gold" />
              {scanning ? (
                <span
                  aria-hidden
                  className="h-0.5 w-full animate-pulse bg-amber-gold opacity-90 shadow-[0_0_12px_#F2C96C]"
                />
              ) : (
                <MaterialIcon
                  className="text-[52px] text-primary-fixed-dim/50"
                  name={submitting ? 'sync' : 'qr_code_2'}
                />
              )}
            </div>

            {scanning ? null : (
              <div className="absolute inset-x-0 bottom-3 flex justify-center px-4">
                <button
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 font-caption text-caption font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={submitting}
                  onClick={requesting ? () => { camera.stop(); } : startScan}
                  type="button"
                >
                  <MaterialIcon className="text-[16px] text-amber-gold" name={controlIcon} />
                  {controlLabel}
                </button>
              </div>
            )}
          </div>

          {submitting ? (
            <div className="flex items-center gap-2 font-caption text-caption font-semibold text-pine-deep">
              <PresensiSpinner className="size-4" />
              {progress === 'reading' ? scanT('reading_photo') : scanT('sending')}
            </div>
          ) : null}

          {cameraError === '' ? null : (
            <p
              aria-live="polite"
              className="w-full rounded-xl bg-error/10 px-3 py-2 font-caption text-caption text-error"
            >
              {cameraError}
            </p>
          )}
          {scanError === '' ? null : (
            <p
              aria-live="polite"
              className="w-full rounded-xl bg-error/10 px-3 py-2 font-caption text-caption text-error"
            >
              {scanError}
            </p>
          )}
          {scanError === scanT('error_unauthorized') ? (
            <Link
              className="self-start font-caption text-caption font-semibold text-pine-deep underline"
              href="/sign-in"
            >
              {scanT('sign_in')}
            </Link>
          ) : null}

          <input
            accept="image/*"
            aria-label={scanT('take_qr_photo')}
            capture="environment"
            disabled={submitting}
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file !== undefined) {
                void scanImage(file);
              }
            }}
            ref={cameraInputRef}
            type="file"
          />
          <input
            accept="image/*"
            aria-label={scanT('upload_image')}
            disabled={submitting}
            hidden
            id="attendance-qr-image"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file !== undefined) {
                void scanImage(file);
              }
            }}
            ref={imageInputRef}
            type="file"
          />
          <Button
            className="h-11 w-full border-border-control text-pine-deep"
            disabled={submitting}
            onClick={() => {
              imageInputRef.current?.click();
            }}
            variant="outline"
          >
            <MaterialIcon name="upload_file" /> {scanT('upload_image')}
          </Button>
          <p className="w-full font-caption text-caption text-text-muted">
            {scanT('image_hint')}
          </p>
          {cameraError === scanT('camera_insecure') ? (
            <p className="w-full font-caption text-caption text-text-muted">
              {scanT('secure_context_hint')}
            </p>
          ) : null}
        </div>

        <ScanModalFooter onClose={props.onClose} onShowQr={props.onShowQr} />
      </div>
    </dialog>
  );
}
