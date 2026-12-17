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
  await expect(side.locator('.play-next-line')).toContainText('C');
  await expect(side.getByTestId('countdown')).toContainText('ketuk');
  // Panel samping memuat semua chord lagu, chord yang berbunyi disorot.
  await expect(side.locator('.strip-item .chordname')).toHaveText(['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm']);
  await expect(side.locator('.strip-item.active .chordname')).toHaveText('F');
  await expect(page.locator('.pchord.active')).toHaveText('C', { timeout: 6000 });
  await page.screenshot({ path: `${SHOTS}/tahap7-main.png` });

  await page.keyboard.press('p');
  await expect(page.locator('.play.stage')).toBeVisible();
  await expect(page.locator('.play-bar')).toBeHidden();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/tahap7-panggung.png` });

  await page.keyboard.press('Escape');
  await expect(page.locator('.play.stage')).toHaveCount(0);

  // Panah kanan berulang saat main: tiap tekan maju satu baris (tidak tertahan di
  // baris yang sama oleh hitungan masuk), dan baris tujuan langsung menyala.
  const currentIndex = () =>
    page.evaluate(() => [...document.querySelectorAll('.play-scroller .prow')].findIndex((e) => e.classList.contains('current')));
  const startLine = await currentIndex();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('.count-in')).toBeVisible();
  expect(await currentIndex()).toBe(startLine + 3);
  await page.keyboard.press(' ');
  await expect(page.getByRole('button', { name: 'Main', exact: true }).last()).toBeVisible();

  // Tempo tersimpan per lagu.
  await page.reload();
  await page.getByRole('button', { name: 'Main', exact: true }).first().click();
  await expect(page.getByTestId('play-bpm')).toHaveText('200');
});

test('durasi lagu: gulir dari awal sampai akhir sepanjang durasi yang diisi, tersimpan', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Pilih PDF').setInputFiles(FIXTURE);
  await page.getByRole('button', { name: 'Main lagu ini' }).click();
  await expect(page.getByRole('button', { name: /Ketuk tempo/ })).toHaveCount(0);
  await expect(page.getByTestId('duration-status')).toContainText('Isi durasi lagu');

  await page.getByLabel('Durasi lagu').fill('4:00');
  await page.getByLabel('Durasi lagu').press('Enter');
  await expect(page.locator('.play-time')).toContainText('/ 4:00');
  await expect(page.getByTestId('duration-status')).toHaveText('Gulir mengikuti durasi lagu');

  // Teks tak terbaca tidak disimpan.
  await page.getByLabel('Durasi lagu').fill('4 menit');
  await expect(page.getByTestId('duration-status')).toHaveText('Tulis seperti 4:05');
  await page.getByLabel('Durasi lagu').fill('4:00');
  await page.getByLabel('Durasi lagu').blur();

  // Ganti birama per baris: jumlah ketukan berubah, durasi tetap 4:00.
  await page.getByLabel('Birama per baris').selectOption('4');
  await expect(page.locator('.play-time')).toContainText('/ 4:00');

  await page.reload();
  await page.getByRole('button', { name: 'Main', exact: true }).first().click();
  await expect(page.getByLabel('Durasi lagu')).toHaveValue('4:00');
  await expect(page.locator('.play-time')).toContainText('/ 4:00');
});
