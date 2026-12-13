import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { page } from 'vitest/browser';
import { PresensiSessionBanner } from '@/components/presensi/PresensiSessionBanner';
import messages from '@/locales/en.json';

async function renderBanner(props: Partial<React.ComponentProps<typeof PresensiSessionBanner>>) {
  return await render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <PresensiSessionBanner
        onFocusUnrecorded={vi.fn<() => void>()}
        onMarkRemainingPresent={vi.fn<() => void>()}
        progressPercent={0}
        recorded={0}
        saved={false}
        total={10}
        unrecorded={10}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe('Presensi session banner', () => {
  describe('Session status badge', () => {
    it('shows the not-recorded badge when nothing is saved yet', async () => {
      await renderBanner({ saved: false });

      await expect.element(page.getByText('Belum diabsensi')).toBeVisible();
      expect(page.getByText('Sudah diabsensi').query()).toBeNull();
    });

    it('shows the saved badge and the saved time when the backend already holds rows', async () => {
      await renderBanner({ recorded: 4, saved: true, savedAt: '2026-12-08T12:48:06Z' });

      await expect.element(page.getByText('Sudah diabsensi')).toBeVisible();
      await expect.element(page.getByText(/Disimpan sejak/u)).toBeVisible();
      expect(page.getByText('Belum diabsensi').query()).toBeNull();
    });
  });
});
