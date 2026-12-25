import { PresensiApiError } from '@/services/presensiApi';

export type StaffScanErrorKey =
  | 'error_already_scanned'
  | 'error_check_in_required'
  | 'error_forbidden'
  | 'error_generic'
  | 'error_invalid_qr'
  | 'error_expired_qr'
  | 'error_not_found'
  | 'error_outside_window'
  | 'error_recap_locked'
  | 'error_session_closed'
  | 'error_unauthorized';

const SCAN_ERROR_KEYS: Record<string, StaffScanErrorKey> = {
  already_scanned: 'error_already_scanned',
  check_in_required: 'error_check_in_required',
  expired_qr: 'error_expired_qr',
  forbidden: 'error_forbidden',
  invalid_qr: 'error_invalid_qr',
  not_found: 'error_not_found',
  outside_window: 'error_outside_window',
  recap_locked: 'error_recap_locked',
  session_closed: 'error_session_closed',
  unauthorized: 'error_unauthorized',
};

/**
 * Map a failed QR attendance scan to a StaffQrScanPage error key.
 *
 * @param error - Thrown value, expected to be a PresensiApiError.
 * @returns Key inside the StaffQrScanPage namespace.
 */
export function staffScanErrorKey(error: unknown): StaffScanErrorKey {
  if (!(error instanceof PresensiApiError)) {
    return 'error_generic';
  }
  return SCAN_ERROR_KEYS[error.code] ?? 'error_generic';
}
