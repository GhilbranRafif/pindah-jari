import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const FIXTURE = 'public/lagu-contoh.pdf';
const SHOTS = 'test-output/screens';

async function importFixture(page: Page) {
  await page.goto('/');
  await page.getByLabel('Pilih PDF').setInputFiles(FIXTURE);
  await expect(page.getByRole('heading', { level: 1, name: 'Pelan Saja' })).toBeVisible();
}

const panel = (page: Page) => page.getByRole('complementary', { name: 'Bentuk chord' });

test('layar kosong mengajak impor', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Bawa lagu favoritmu' })).toBeVisible();
  await page.waitForTimeout(1200); // animasi masuk selesai
  await page.screenshot({ path: `${SHOTS}/tahap4-kosong.png` });
});

test('lagu contoh bisa dibuka dari layar kosong', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Coba lagu contoh' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Pelan Saja' })).toBeVisible();
  await expect(page.locator('.strip-item .chordname')).toHaveCount(8);
});

test.describe('dengan fixture Pelan Saja', () => {
  test('PDF yang sama diimpor dua kali tidak dobel di pustaka', async ({ page }) => {
    await importFixture(page);
    await page.getByLabel('Pilih PDF').setInputFiles(FIXTURE);
    await expect(page.getByRole('status')).toContainText('sudah ada di pustaka');
    await expect(page.locator('.library-btn .count')).toHaveText('1');
  });

  test('chord aktif yang dipilih dengan panah tidak bersembunyi di bawah bilah atas', async ({ page }) => {
    await importFixture(page);
    for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowRight');
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('ArrowLeft');
      const r = await page.evaluate(() => {
        const row = document.querySelector('.sheet .chord.active')!.closest('.row')!.getBoundingClientRect();
        return { top: row.top, bottom: row.bottom, bar: document.querySelector('.topbar')!.getBoundingClientRect().bottom, vh: innerHeight };
      });
      expect(r.top, `langkah ${i + 1}`).toBeGreaterThanOrEqual(r.bar);
      expect(r.bottom, `langkah ${i + 1}`).toBeLessThanOrEqual(r.vh);
    }
  });

  test('PDF diseret ke lagu yang sedang terbuka ikut diimpor, aplikasi tidak ditinggalkan', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'tempel teks' }).click();
    const form = page.getByRole('dialog', { name: 'Tempel teks lagu' });
    await form.getByLabel('Judul').fill('Lagu pertama');
    await form.getByLabel('Teks').fill('G   C\nsatu dua\n');
    await form.getByRole('button', { name: 'Simpan lagu' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Lagu pertama' })).toBeVisible();

    const bytes = readFileSync(FIXTURE).toString('base64');
    const prevented = await page.evaluate(async (b64) => {
      const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([data], 'lagu-contoh.pdf', { type: 'application/pdf' }));
      const target = document.querySelector('.sheet')!;
      const over = new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true });
      target.dispatchEvent(over);
      const drop = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
      target.dispatchEvent(drop);
      return over.defaultPrevented && drop.defaultPrevented;
    }, bytes);
    expect(prevented).toBe(true); // browser tidak membuka PDF-nya sendiri
    await expect(page.getByRole('heading', { level: 1, name: 'Pelan Saja' })).toBeVisible();
    await expect(page.locator('.library-btn .count')).toHaveText('2');
  });

  test('impor PDF: judul, bagian, deretan bentuk, chord tepat di atas suku kata', async ({ page }) => {
    await importFixture(page);
    await expect(page.locator('.song-head .artist')).toHaveText('Rombongan Senja');
    await expect(page.locator('.sheet h3')).toHaveText(['Verse 1', 'Chorus', 'Verse 2', 'Chorus', 'Bridge', 'Chorus']);
    await expect(page.locator('.strip-item .chordname')).toHaveText(['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm']);

    // Ukur setelah animasi masuk/pop selesai (transform menggeser kotak sementara).
    await page.evaluate(() =>
      Promise.all(
        document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished),
      ),
    );
    // Ukur di browser: tepi kiri tombol F = tepi kiri kata "pelan".
    const gap = await page.evaluate(() => {
      const row = document.querySelector('.sheet .row')!;
      const chord = row.querySelector('.chord')!.getBoundingClientRect();
      const lyric = row.querySelector('.lyric')!.firstChild as Text;
      const i = lyric.data.indexOf('pelan');
      const r = document.createRange();
      r.setStart(lyric, i);
      r.setEnd(lyric, i + 1);
      return Math.abs(r.getBoundingClientRect().left - chord.left);
    });
    expect(gap).toBeLessThan(1);
    await page.screenshot({ path: `${SHOTS}/tahap4-lagu.png` });
  });

  test('panel: semua chord lagu, chord aktif disorot, navigasi panah dan klik', async ({ page }) => {
    await importFixture(page);
    const p = panel(page);
    await expect(p.locator('.strip-item .chordname')).toHaveText(['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm']);
    await expect(p.locator('.strip-item.active').getByRole('img', { name: 'Bentuk F: xx3211' })).toBeVisible();
    await expect(p.getByRole('region', { name: 'Perpindahan berikutnya' })).toHaveCount(0);

    await page.keyboard.press('ArrowRight'); // chord kedua: C
    await expect(p.locator('.strip-item.active').getByRole('img', { name: 'Bentuk C: x32010' })).toBeVisible();

    await p.getByRole('button', { name: /^Bentuk G/ }).click();
    await expect(page.locator('.sheet .chord.active')).toHaveText('G');
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${SHOTS}/tahap4-panel-semua-chord.png` });
  });

  test('preset dan capo mengubah bentuk; pilihan tersimpan setelah muat ulang', async ({ page }) => {
    await importFixture(page);
    // Gaya dan capo ringkas satu baris sampai dibuka.
    await expect(page.getByTestId('plan-summary')).toContainText('Efisien');
    await expect(page.getByRole('radio', { name: /^Suara penuh/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Ubah gaya & capo' }).click();
    await page.getByRole('radio', { name: /^Suara penuh/ }).check();
    await expect(panel(page).getByRole('img', { name: 'Bentuk F: 133211' })).toBeVisible();

    await page.getByRole('radio', { name: /^Efisien/ }).check();
    await page.getByRole('radio', { name: /^Fret 3/ }).check();
    await page.getByRole('button', { name: 'Selesai' }).click();
    await expect(page.getByTestId('plan-summary')).toContainText('Capo fret 3');
    // Dengan capo, nama chord ditulis sesuai bentuk yang ditekan (bunyi F = bentuk D di capo 3).
    await expect(panel(page).locator('.capo-badge')).toHaveText('Capo 3');
    await expect(panel(page).getByRole('img', { name: 'Bentuk D: xx0232' })).toBeVisible();
    await expect(page.locator('.sheet .chord').first()).toHaveText('D');
    await page.waitForTimeout(450); // selesai animasi jari
    await page.screenshot({ path: `${SHOTS}/tahap4-capo3.png` });

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Pelan Saja' })).toBeVisible();
    await expect(panel(page).getByRole('img', { name: 'Bentuk D: xx0232' })).toBeVisible();
  });
});

test('tempel teks: kata "A" di lirik bukan chord, chord tanpa bentuk ditandai', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tempel teks' }).click();
  await page.getByLabel('Judul').fill('Contoh');
  await page.getByLabel('Teks', { exact: true }).fill('[Verse]\n   Am      C13#11\nA day and a tune\n');
  await page.screenshot({ path: `${SHOTS}/tahap4-tempel.png` });
  await page.getByRole('button', { name: 'Simpan lagu' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Contoh' })).toBeVisible();
  await expect(page.locator('.lyric')).toHaveText('A day and a tune');
  await expect(page.locator('.chord.unverified')).toHaveText('C13#11');
  await page.keyboard.press('ArrowRight');
  await expect(panel(page)).toContainText('belum ada bentuk terverifikasi');
  await page.screenshot({ path: `${SHOTS}/tahap4-tanpa-bentuk.png` });
});
