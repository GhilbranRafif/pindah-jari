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

const settle = (page: import('@playwright/test').Page) =>
  page.evaluate(() =>
    Promise.all(
      document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished),
    ),
  );

test('sesi ketuk: tempo dan ketukan per chord dihitung dari ketukan, jadwal tersimpan', async ({ page }) => {
  test.setTimeout(60_000); // ketukan semu berjalan waktu nyata, lalu lagu dimainkan
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByLabel('Pilih PDF').setInputFiles(FIXTURE);
  await page.getByRole('button', { name: 'Main lagu ini' }).click();
  await expect(page.getByTestId('tap-status')).toHaveCount(0);

  await page.getByRole('button', { name: 'Ketuk tempo lagu' }).click();
  await expect(page.getByRole('dialog', { name: 'Sesi ketuk' })).toBeVisible();
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/tahap12-ketuk-pembuka.png` });
  await page.getByRole('button', { name: 'Mulai mengetuk' }).click();
  await expect(page.getByTestId('tap-next')).toHaveText('F');

  // Ketukan semu "pemula" pada 120 BPM, meleset sampai 60 ms.
  const beats = [4, 4, 4, 4, 2, 2, 4, 4, 8, 4];
  await page.evaluate(async (beats) => {
    const jit = [0.04, -0.03, 0.06, -0.05, 0.02, -0.04, 0.05, -0.02, 0.03, -0.06];
    const times = [0];
    let b = 0;
    beats.forEach((k, i) => {
      b += k;
      times.push(b * 500 + jit[i]! * 1000);
    });
    const t0 = performance.now();
    for (const t of times) {
      const wait = t0 + t - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    }
  }, beats);
  await expect(page.getByTestId('tap-count')).toHaveText('10');
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/tahap12-ketuk-jalan.png` });

  await page.keyboard.press('Enter');
  // Tempo hasil boleh berdesimal kecil karena ketukan meleset.
  await expect(page.getByTestId('tap-bpm')).toHaveText(/^(119,[5-9]|120(,[0-4])?)$/);
  const strip = page.getByTestId('tap-strip').locator('li .beats');
  await expect(strip).toHaveText(beats.map(String));
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/tahap12-ketuk-hasil.png` });

  await page.getByRole('button', { name: 'Setengahkan' }).click();
  await expect(page.getByTestId('tap-bpm')).toHaveText(/^(59,[5-9]|60(,[0-4])?)$/);
  await page.getByRole('button', { name: 'Setengahkan' }).click();
  await page.getByRole('button', { name: 'Pakai jadwal ini' }).click();

  await expect(page.getByRole('dialog', { name: 'Sesi ketuk' })).toHaveCount(0);
  await expect(page.getByTestId('play-bpm')).toHaveText(/^(119,[5-9]|120(,[0-4])?)$/);
  await expect(page.getByTestId('tap-status')).toContainText('Jadwal dari ketukanmu');

  // Tempo diubah saat main dengan jadwal ketuk: lagu tetap berjalan, tidak kembali ke awal.
  await page.getByRole('button', { name: 'Main', exact: true }).last().click();
  await expect(page.locator('.pchord.active')).toHaveText('C', { timeout: 8000 });
  await page.keyboard.press('ArrowUp');
  await expect(page.getByTestId('play-bpm')).toHaveText(/^(124,[5-9]|125(,[0-4])?)$/);
  await page.waitForTimeout(300);
  await expect(page.getByRole('button', { name: 'Jeda' })).toBeVisible();
  await expect(page.locator('.pchord.active')).not.toHaveText('F');
  await page.getByRole('button', { name: 'Jeda' }).click();

  // Jadwal tersimpan per lagu.
  await page.reload();
  await page.getByRole('button', { name: 'Main', exact: true }).first().click();
  await expect(page.getByTestId('tap-status')).toContainText('Jadwal dari ketukanmu');
  await page.getByTestId('tap-status').getByRole('button', { name: 'Hapus' }).click();
  await expect(page.getByTestId('tap-status')).toHaveCount(0);
});
