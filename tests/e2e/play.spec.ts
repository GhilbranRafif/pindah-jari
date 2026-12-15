import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const FIXTURE = 'tests/fixtures/lagu-contoh.pdf';
const SHOTS = 'test-output/screens';

test.skip(!existsSync(FIXTURE), 'fixture PDF tidak ada');

test('mode Main: hitungan masuk, chord menyala, tempo tersimpan, mode panggung', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByLabel('Pilih PDF').setInputFiles(FIXTURE);
  await expect(page.getByRole('heading', { level: 1, name: 'Pelan Saja' })).toBeVisible();
  await page.getByRole('button', { name: 'Main lagu ini' }).click();

  await expect(page.getByTestId('play-bpm')).toHaveText('80');
  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('play-bpm')).toHaveText('85');
  await page.getByLabel('Tempo (BPM)').fill('200');
  await expect(page.getByTestId('play-bpm')).toHaveText('200');

  await page.getByRole('button', { name: 'Main', exact: true }).last().click();
  await expect(page.locator('.count-in')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/tahap7-hitungan-masuk.png` });

  // Baris pertama: F menyala, chord berikutnya C dengan hitung mundur.
  await expect(page.locator('.pchord.active')).toHaveText('F', { timeout: 4000 });
  const side = page.getByRole('complementary', { name: 'Chord main' });
  await expect(side.getByRole('region', { name: 'Chord berikutnya' })).toContainText('C');
  await expect(side.getByTestId('countdown')).toContainText('ketuk');
  await expect(page.locator('.pchord.active')).toHaveText('C', { timeout: 6000 });
  await page.screenshot({ path: `${SHOTS}/tahap7-main.png` });

  await page.keyboard.press('p');
  await expect(page.locator('.play.stage')).toBeVisible();
  await expect(page.locator('.play-bar')).toBeHidden();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/tahap7-panggung.png` });

  await page.keyboard.press('Escape');
  await expect(page.locator('.play.stage')).toHaveCount(0);
  await page.keyboard.press(' ');
  await expect(page.getByRole('button', { name: 'Main', exact: true }).last()).toBeVisible();

  // Tempo tersimpan per lagu.
  await page.reload();
  await page.getByRole('button', { name: 'Main', exact: true }).first().click();
  await expect(page.getByTestId('play-bpm')).toHaveText('200');
});
