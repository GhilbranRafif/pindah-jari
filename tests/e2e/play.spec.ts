import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const FIXTURE = 'tests/fixtures/lagu-contoh.pdf';
const SHOTS = 'test-output/screens';

test.skip(!existsSync(FIXTURE), 'fixture PDF tidak ada');

async function openMain(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByLabel('Pilih PDF').setInputFiles(FIXTURE);
  await page.getByRole('button', { name: 'Main lagu ini' }).click();
  await expect(page.getByLabel('Lirik')).toBeVisible();
}
async function reopenMain(page: Page) {
  await page.reload();
  const tab = page.getByRole('navigation', { name: 'Tampilan' }).getByRole('button', { name: 'Main' });
  if ((await tab.getAttribute('aria-pressed')) !== 'true') await tab.click();
  await expect(page.getByLabel('Lirik')).toBeVisible();
}
const storedSpeed = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve) => {
        const req = indexedDB.open('pindah-jari');
        req.onsuccess = () => {
          const all = req.result.transaction('songs').objectStore('songs').getAll();
          all.onsuccess = () => resolve((all.result[0] as { play?: { speed?: number } })?.play?.speed);
        };
      }),
  );
const scrollTop = (page: Page) => page.getByLabel('Lirik').evaluate((el) => el.scrollTop);

test('mode Main: gulir otomatis polos seperti UG, tanpa hitungan masuk dan tanpa efek', async ({ page }) => {
  await openMain(page);
  const sheet = page.getByLabel('Lirik');

  // Lembar polos: semua baris terang penuh, tidak ada pudar di tepi, tidak ada sorotan per chord.
  await page.waitForTimeout(500); // pergantian halaman (fade 0,3 dtk) selesai
  const mask = await sheet.evaluate((el) => {
    const cs = getComputedStyle(el);
    return `${cs.maskImage} ${cs.getPropertyValue('-webkit-mask-image')}`;
  });
  expect(mask).not.toContain('gradient');
  const opacities = await page.locator('.prow').evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).opacity))]);
  expect(opacities).toEqual(['1']);
  await expect(page.getByRole('navigation', { name: 'Bagian lagu' }).getByRole('button').first()).toHaveText('Verse 1');
  await page.screenshot({ path: `${SHOTS}/main-autoscroll.png` });

  // Main: langsung bergulir (tanpa hitungan 4-3-2-1).
  expect(await scrollTop(page)).toBe(0);
  await page.getByLabel('Gulir otomatis').getByRole('button', { name: 'Main' }).click();
  await expect(page.locator('.count-in')).toHaveCount(0);
  await expect.poll(() => scrollTop(page), { timeout: 3000 }).toBeGreaterThan(10);

  // Gulir sendiri saat main: otomatis melanjutkan dari posisi itu.
  await sheet.evaluate((el) => (el.scrollTop = 600));
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(602);
  await page.getByRole('button', { name: 'Jeda' }).click();
  const paused = await scrollTop(page);
  await page.waitForTimeout(400);
  expect(await scrollTop(page)).toBe(paused);

  // Kecepatan: tombol dan keyboard, tersimpan setelah muat ulang.
  await expect(page.getByTestId('play-speed')).toHaveText('1,0×');
  await page.getByRole('button', { name: 'Cepatkan' }).click();
  await page.keyboard.press('+');
  await expect(page.getByTestId('play-speed')).toHaveText('1,2×');
  await expect.poll(() => storedSpeed(page)).toBe(1.2); // tulis IndexedDB selesai sebelum muat ulang
  await reopenMain(page);
  await expect(page.getByTestId('play-speed')).toHaveText('1,2×');

  // Lompat ke bagian lagu.
  await page.getByRole('navigation', { name: 'Bagian lagu' }).getByRole('button', { name: 'Bridge' }).click();
  const bridgeTop = await page.locator('[data-section]', { hasText: 'Bridge' }).first().evaluate((el) => el.getBoundingClientRect().top);
  const sheetTop = await page.getByLabel('Lirik').evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(bridgeTop - sheetTop)).toBeLessThan(40);

  // Mode panggung: kontrol tersembunyi, spasi main/jeda, Esc keluar.
  await page.getByRole('button', { name: 'Mode panggung' }).click();
  await expect(page.locator('.play.stage')).toBeVisible();
  await expect(page.locator('.play-bar')).toBeHidden();
  await page.keyboard.press(' ');
  await expect(page.locator('.play[data-playing="true"]')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/main-panggung.png` });
  await page.keyboard.press(' ');
  await page.keyboard.press('Escape');
  await expect(page.locator('.play.stage')).toHaveCount(0);
});

test('durasi lagu: gulir habis tepat sepanjang durasi, tersimpan', async ({ page }) => {
  await openMain(page);
  const field = page.getByLabel('Durasi lagu');
  await field.fill('4:7x');
  await field.press('Enter');
  await expect(page.getByTestId('duration-status')).toHaveText('Tulis seperti 4:05');
  await field.fill('0:20');
  await field.press('Enter');
  await expect(page.getByTestId('duration-status')).toHaveText('Kecepatan mengikuti durasi');

  // 20 detik untuk seluruh jarak: setelah 2 detik kira-kira 10% (toleransi lebar untuk mesin lambat).
  const total = await page.getByLabel('Lirik').evaluate((el) => el.scrollHeight - el.clientHeight);
  await page.getByLabel('Gulir otomatis').getByRole('button', { name: 'Main' }).click();
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: 'Jeda' }).click();
  const frac = (await scrollTop(page)) / total;
  expect(frac).toBeGreaterThan(0.05);
  expect(frac).toBeLessThan(0.16);
  await expect(page.getByLabel('Waktu')).toContainText('/ 0:20');

  // Tombol kecepatan saat durasi diisi mengubah durasi.
  await page.getByRole('button', { name: 'Pelankan' }).click();
  await expect(field).not.toHaveValue('0:20');
  await reopenMain(page);
  await expect(page.getByLabel('Durasi lagu')).not.toHaveValue('');
});
