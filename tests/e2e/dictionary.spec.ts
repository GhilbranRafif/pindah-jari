import { expect, test } from '@playwright/test';

test('pemeriksa kamus menampilkan bentuk terverifikasi', async ({ page }) => {
  await page.goto('/#kamus');
  await expect(page.getByRole('heading', { name: 'Pemeriksa kamus chord' })).toBeVisible();
  await expect(page.locator('td.frets')).toContainText(['xx3111', '133111']);
  await page.screenshot({ path: 'test-output/screens/tahap1-fm.png', fullPage: true });

  await page.getByRole('button', { name: 'Cmaj7' }).click();
  await expect(page.locator('td.frets').first()).toHaveText('x32000');

  await page.getByLabel('Nama chord').fill('C13#11');
  await expect(page.getByText('belum ada bentuk terverifikasi')).toBeVisible();
  await page.screenshot({ path: 'test-output/screens/tahap1-kosong.png' });

  await page.getByLabel('Nama chord').fill('A');
  await page.getByLabel('Capo').selectOption('2');
  await expect(page.locator('td.frets')).toContainText(['320003']);
  await page.screenshot({ path: 'test-output/screens/tahap1-capo2.png', fullPage: true });
});
