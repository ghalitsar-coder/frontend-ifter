'use client';

import { PresensiClassRecapView } from '@/components/presensi/PresensiClassRecapView';

/**
 * Replaces the old history workspace with the new fully-integrated PresensiClassRecapView.
 */
export function PresensiHistoriWorkspace(props: { canVerify: boolean }) {
  return <PresensiClassRecapView canVerify={props.canVerify} />;
}
