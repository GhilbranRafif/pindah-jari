import { expect, test, type Page } from '@playwright/test';

const SHOTS = 'test-output/screens';

async function settle(page: Page) {
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)),
  );
}

async function pasteSong(page: Page, title: string, artist: string, text = 'C   G\nkata kata\nAm  F\nkata lagi') {
  await page.getByRole('button', { name: 'Tempel teks' }).first().click();
  const d = page.getByRole('dialog', { name: 'Tempel teks lagu' });
  await d.getByLabel('Judul').fill(title);
  await d.getByLabel('Artis').fill(artist);
  await d.getByLabel('Teks').fill(text);
  await d.getByRole('button', { name: 'Simpan lagu' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

test('pustaka: dikelompokkan per artis, cari, dan Ctrl+K', async ({ page }) => {
  await page.goto('/');
  await pasteSong(page, 'Wonderwall', 'Oasis');
  await pasteSong(page, "Don't Look Back in Anger", 'Oasis');
  await pasteSong(page, 'Halo', 'Beyoncé');
  await pasteSong(page, 'Sempurna', 'Andra and the Backbone');
  await pasteSong(page, 'Lagu Tanpa Nama', '');

  await page.getByRole('button', { name: /Pustaka/ }).click();
  const lib = page.getByRole('main');
  await expect(lib.getByRole('heading', { level: 1, name: 'Pustaka' })).toBeVisible();
  await expect(lib.getByText('5 lagu dari 4 artis')).toBeVisible();
  await expect(lib.locator('.lib-artist-name')).toHaveText([
    /^Andra and the Backbone/,
    /^Beyoncé/,
    /^Oasis/,
    /^Tanpa artis/,
  ]);
  await expect(lib.getByRole('region', { name: 'Oasis' }).locator('.lib-title')).toHaveText([
    "Don't Look Back in Anger",
    'Wonderwall',
  ]);
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/tahap10-pustaka.png` });

  // Cari: tanpa aksen, urutan kata bebas, Enter membuka hasil pertama.
  const search = lib.getByRole('searchbox', { name: 'Cari judul atau artis' });
  await search.fill('beyonce');
  await expect(lib.getByRole('region', { name: 'Hasil pencarian' }).locator('.lib-title')).toHaveText(['Halo']);
  await search.fill('oas wonder');
  await expect(lib.getByRole('region', { name: 'Hasil pencarian' }).locator('.lib-title')).toHaveText(['Wonderwall']);
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/tahap10-pustaka-cari.png` });
  await search.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Wonderwall' })).toBeVisible();

  // Ctrl+K dari tampilan lagu.
  await page.keyboard.press('Control+k');
  const sw = page.getByRole('dialog', { name: 'Pindah lagu' });
  await expect(sw).toBeVisible();
  await sw.getByRole('combobox', { name: 'Cari lagu' }).fill('andra');
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/tahap10-ctrl-k.png` });
  await page.keyboard.press('Enter');
  await expect(sw).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Sempurna' })).toBeVisible();

  // Esc menutup tanpa pindah.
  await page.keyboard.press('Control+k');
  await expect(sw).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sw).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Sempurna' })).toBeVisible();

  // Setelah muat ulang: lagu terakhir dibuka terbuka lagi, pustaka utuh.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Sempurna' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Pustaka/ })).toContainText('5');
});

test('lembar asli bercapo: chord jadi bunyi asli dan capo awal ikut lembar', async ({ page }) => {
  await page.goto('/');
  await pasteSong(page, 'Lagu Capo', 'Uji', 'Em   G\nkata kata\nD    A7sus4\nkata lagi');
  await expect(page.locator('.strip-item .chordname')).toHaveText(['Em', 'G', 'D', 'A7sus4']);

  await page.getByLabel('Lembar asli').selectOption('2');
  await expect(page.locator('.strip-item .chordname')).toHaveText(['F#m', 'A', 'E', 'B7sus4']);
  await expect(page.getByRole('complementary', { name: 'Bentuk chord' })).toContainText('bentuk Em dengan capo 2');
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/tahap10-capo-lembar.png` });

  // Kembali ke tanpa capo: nama chord pulih.
  await page.getByLabel('Lembar asli').selectOption('0');
  await expect(page.locator('.strip-item .chordname')).toHaveText(['Em', 'G', 'D', 'A7sus4']);
});

test('migrasi database versi 2: lagu lama tetap ada di pustaka', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Bawa lagu favoritmu' })).toBeVisible();
  // Tutup koneksi aplikasi dengan pindah ke halaman kosong seasal, lalu buat DB v2 lama.
  await page.route('**/kosong.html', (r) => r.fulfill({ contentType: 'text/html', body: '<p>kosong</p>' }));
  await page.goto('/kosong.html');
  await page.evaluate(async () => {
    await new Promise<void>((res, rej) => {
      const del = indexedDB.deleteDatabase('pindah-jari');
      del.onsuccess = () => res();
      del.onerror = () => rej(del.error);
    });
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('pindah-jari', 2);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('songs', { keyPath: 'id' }).createIndex('openedAt', 'openedAt');
        r.result.createObjectStore('practice', { keyPath: 'id' }).createIndex('songId', 'songId');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('songs', 'readwrite');
    const song = (id: string, title: string, artist: string, openedAt: number) => ({
      id, source: 'teks', importedAt: openedAt, openedAt,
      options: { preset: 'efisien', barreChallenge: false, capo: 0 },
      song: { title, artist, warnings: [], sections: [{ name: '', lines: [{ lyric: 'kata', breakBefore: false, chords: [{ name: 'C', col: 0 }, { name: 'G', col: 2 }] }] }] },
    });
    tx.objectStore('songs').put(song('a', 'Lagu Lama Satu', 'Artis Lama', 1));
    tx.objectStore('songs').put(song('b', 'Lagu Lama Dua', 'Artis Lama', 2));
    await new Promise((res) => (tx.oncomplete = res));
    db.close();
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Lagu Lama Dua' })).toBeVisible();
  await page.getByRole('button', { name: /Pustaka/ }).click();
  await expect(page.getByRole('region', { name: 'Artis Lama' }).locator('.lib-title')).toHaveText(['Lagu Lama Dua', 'Lagu Lama Satu']);
});

test('slash chord dan chord perluasan punya bentuk terverifikasi', async ({ page }) => {
  await page.goto('/');
  await pasteSong(page, 'Lagu Slash', 'Uji', 'Bbm/F  F/Db  F/Eb  G7/B\nkata kata kata\nFmaj9  Am9  Cadd11  E7#9\nkata lagi');
  await expect(page.locator('.strip-item .chordname')).toHaveText(['Bbm/F', 'F/Db', 'F/Eb', 'G7/B', 'Fmaj9', 'Am9', 'Cadd11', 'E7#9']);
  await expect(page.locator('.strip-missing')).toHaveCount(0);
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/tahap11-slash.png` });
});
