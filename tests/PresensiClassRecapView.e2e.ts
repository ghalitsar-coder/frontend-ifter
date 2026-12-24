import { test, expect } from '@playwright/test';

test.describe('Presensi Class Recap & Calendar Modal View', () => {
  test('renders recap table and opens calendar modal on button click', async ({ page }) => {
    await page.goto('/dashboard/preview-converted?role=guru');

    // Check main header is visible
    await expect(
      page.locator('h1', { hasText: 'Rekapitulasi Presensi Siswa Kelas VIII A' }),
    ).toBeVisible();

    // Check metric cards are present
    await expect(page.locator('text=Tingkat Kehadiran Kelas')).toBeVisible();

    // Click 'Kalender & Koreksi' on the first student row
    const calendarButton = page.locator('button', { hasText: 'Kalender & Koreksi' }).first();
    await expect(calendarButton).toBeVisible();
    await calendarButton.click();

    // Verify modal/calendar popup opens
    await expect(page.locator('text=Data harian tersinkron dari backend API')).toBeVisible();

    // Close modal
    const closeButton = page.locator('button', { hasText: 'Tutup' });
    await closeButton.click();
  });
});
