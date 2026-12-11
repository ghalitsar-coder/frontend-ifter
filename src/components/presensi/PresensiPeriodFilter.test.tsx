import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { PresensiPeriodFilter } from '@/components/presensi/PresensiPeriodFilter';
import messages from '@/locales/en.json';

async function renderFilter(props: Partial<React.ComponentProps<typeof PresensiPeriodFilter>>) {
  return await render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <PresensiPeriodFilter
        academicYear={2026}
        day={8}
        month={12}
        onAcademicYearChange={vi.fn()}
        onDateSelect={vi.fn()}
        onResetToToday={vi.fn()}
        onSemesterChange={vi.fn()}
        semester="ganjil"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe('Presensi period filter', () => {
  describe('Date button', () => {
    it('shows the selected day in a readable Indonesian date', async () => {
      await renderFilter({ day: 8, month: 12 });

      await expect.element(page.getByText('8 Des 2026')).toBeVisible();
    });
  });

  describe('Calendar popover', () => {
    it('opens a month grid when the date button is clicked', async () => {
      await renderFilter({});

      await page.getByRole('button', { name: 'Pilih tanggal presensi' }).click();

      await expect.element(page.getByRole('grid')).toBeVisible();
    });

    it('reports the picked day back to the workspace', async () => {
      const onDateSelect = vi.fn();
      await renderFilter({ onDateSelect });

      await page.getByRole('button', { name: 'Pilih tanggal presensi' }).click();
      await page.getByRole('button', { name: /15 Desember 2026/u }).click();

      expect(onDateSelect).toHaveBeenCalled();
      const picked = onDateSelect.mock.calls[0]?.[0] as Date;
      expect(picked.getDate()).toBe(15);
    });
  });
});
