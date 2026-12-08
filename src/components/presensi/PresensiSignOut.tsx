'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/libs/I18nNavigation';
import { signOut } from '@/services/presensiApi';

/**
 * Revoke the session, clear cached queries and return to sign-in.
 *
 * @returns Icon button matching the header chip row.
 */
export function PresensiSignOut() {
  const t = useTranslations('PresensiPage');
  const queryClient = useQueryClient();
  const router = useRouter();
  const [logoutStatus, setLogoutStatus] = useState<'idle' | 'pending' | 'error'>('idle');

  const handleSignOut = async () => {
    setLogoutStatus('pending');
    try {
      await signOut();
    } catch {
      setLogoutStatus('error');
      return;
    }
    queryClient.clear();
    router.replace('/sign-in');
  };

  return (
    <>
      <button
        className="rounded-xl border border-border-subtle bg-surface-container-low p-2.5 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
        disabled={logoutStatus === 'pending'}
        onClick={() => {
          void handleSignOut();
        }}
        title={t('sign_out')}
        type="button"
      >
        <span className="material-symbols-outlined text-[20px]">logout</span>
      </button>
      {logoutStatus === 'error' && (
        <p
          className="fixed right-4 bottom-4 z-50 rounded-xl bg-error-container px-4 py-3 text-sm text-on-error-container"
          role="alert"
        >
          {t('sign_out_failed')}
        </p>
      )}
    </>
  );
}
