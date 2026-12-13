'use client';

import { PresensiClassRecapView } from '@/components/presensi/PresensiClassRecapView';

/**
 * Displays the class attendance history.
 * @param props - Verification permission for the current account.
 * @returns The class recap view.
 */
export function PresensiHistoriWorkspace(props: { canVerify: boolean }) {
  return <PresensiClassRecapView canVerify={props.canVerify} />;
}
