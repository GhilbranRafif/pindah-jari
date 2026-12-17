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

test('lembar asli bercapo: capo awal ikut lembar, nama chord seperti di lembar, tanpa capo = bunyi asli', async ({ page }) => {
  await page.goto('/');
  await pasteSong(page, 'Lagu Capo', 'Uji', 'Em   G\nkata kata\nD    A7sus4\nkata lagi');
  const names = page.locator('.panel .strip-item .chordname');
  await expect(names).toHaveText(['Em', 'G', 'D', 'A7sus4']);

  // Lembar ditulis untuk capo 2: main dengan capo 2, nama tetap nama bentuk di lembar.
  // Tanpa keterangan capo di teks: lembar dianggap tanpa capo. Capo lembar hanya bisa diubah lewat "ubah".
  await expect(page.getByTestId('sheet-capo')).toContainText('Lembar: tanpa capo');
  await page.getByTestId('sheet-capo').getByRole('button', { name: 'ubah' }).click();
  const edit = page.getByRole('group', { name: 'Ubah capo lembar' });
  await expect(edit).toContainText('mengubah nada seluruh lagu');
  await edit.getByLabel('Lembar ini ditulis dengan').selectOption('2');
  await edit.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByTestId('sheet-capo')).toContainText('Lembar: capo 2');
  await expect(page.locator('.panel .capo-badge')).toHaveText('Capo 2');
  await expect(names).toHaveText(['Em', 'G', 'D', 'A7sus4']);
  // Nada yang terdengar selalu terlihat: lembar capo 2 berarti lagu berbunyi F#m, bukan Em.
  await expect(page.locator('.panel .strip-item .sounding')).toHaveText(['bunyi F#m', 'bunyi A', 'bunyi E', 'bunyi B7sus4']);
  await expect(page.getByTestId('plan-summary')).toContainText('Capo fret 2 (seperti lembar)');
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/tahap10-capo-lembar.png` });

  // Dimainkan tanpa capo: nama chord = bunyi asli (seperti versi tanpa capo di UG).
  // "Tanpa capo" selalu tersedia, seperti tombol capo di UG.
  await page.getByRole('button', { name: 'Ubah gaya & capo' }).click();
  await page.getByRole('radio', { name: /^Tanpa capo/ }).check();
  await expect(names).toHaveText(['F#m', 'A', 'E', 'B7sus4']);
  await expect(page.locator('.panel .capo-badge')).toHaveCount(0);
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

test('baris lirik panjang tidak menimpa lirik lain', async ({ page }) => {
  await page.goto('/');
  const long = 'Karena sekarang aku melihat semua orang yang sayang padaku tapi aku tetap merasa sendiri';
  // Beberapa bagian agar lembar memakai dua kolom seperti lagu sungguhan.
  const part = (name: string) => [`[${name}]`, 'E      A', 'satu dua tiga', 'B      E', 'empat lima enam', ''];
  const lines = ['[Verse 1]', 'E', 'kata pendek', `E7${' '.repeat(70)}A`, long, 'A6   B', 'bait lain', '',
    ...part('Chorus'), ...part('Verse 2'), ...part('Bridge'), ...part('Outro')];
  await pasteSong(page, 'Lirik Panjang', 'Uji', lines.join('\n'));
  // Lebar besar (dua kolom) sampai laptop kecil (satu kolom): tidak ada baris yang menimpa baris lain
  // atau terpotong di balik panel kanan.
  for (const width of [1920, 1366, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    const boxes = await page.locator('.sheet .row').evaluateAll((rows) =>
      rows.map((r) => {
        // Lebar sebenarnya isi baris (lirik dan chord), bukan lebar kotak kolom.
        const parts = [...r.querySelectorAll('.lyric, .chord')].map((e) => {
          // Kotak teks itu sendiri: kotak <p> tidak mencakup teks yang meluber keluar kolom.
          const range = document.createRange();
          range.selectNodeContents(e);
          return range.getBoundingClientRect();
        });
        return { left: Math.min(...parts.map((b) => b.left)), right: Math.max(...parts.map((b) => b.right)), top: r.getBoundingClientRect().top, bottom: r.getBoundingClientRect().bottom };
      }),
    );
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!, b = boxes[j]!;
        const overlap = a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        expect(overlap, `lebar ${width}: baris ${i} dan ${j} bertumpuk`).toBe(false);
      }
    const sheetRight = await page.locator('.sheet').evaluate((e) => e.getBoundingClientRect().right);
    for (const b of boxes) expect(b.right, `lebar ${width}: baris keluar dari lembar`).toBeLessThanOrEqual(sheetRight + 1);
  }
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/lirik-panjang.png` });
});

test('teks dengan "Capo: 2nd fret": capo lembar terbaca otomatis, hanya ada satu pilihan capo untuk main', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tempel teks' }).click();
  await page.getByLabel('Judul').fill('Lagu Capo Tertulis');
  await page.getByLabel('Teks', { exact: true }).fill('Capo: 2nd fret\n\n[Verse 1]\n   E      A\nkata kata kata\n   B      E\nkata lagi');
  await expect(page.getByLabel('Lembar ini memakai capo')).toHaveValue('2');
  await expect(page.locator('.capo-ask small')).toHaveText('terbaca dari teks');
  await page.getByRole('button', { name: 'Simpan lagu' }).click();

  await expect(page.getByTestId('sheet-capo')).toContainText('Lembar: capo 2');
  await expect(page.locator('select:visible')).toHaveCount(0); // tidak ada pilihan capo kedua di samping judul
  await expect(page.getByTestId('plan-summary')).toContainText('Capo fret 2 (seperti lembar)');
  await page.getByRole('button', { name: 'Ubah gaya & capo' }).click();
  await expect(page.getByRole('radio', { name: /^Fret 2 seperti lembar/ })).toBeChecked();
  await expect(page.locator('select:visible')).toHaveCount(1); // hanya "Capo lain"
  await expect(page.locator('.panel .strip-item .chordname')).toHaveText(['E', 'A', 'B']);
  await expect(page.locator('.panel .strip-item .sounding')).toHaveText(['bunyi F#', 'bunyi B', 'bunyi C#']);
  await expect(page.locator('.lyric').first()).toHaveText('kata kata kata');
  await settle(page);
  await page.screenshot({ path: `${SHOTS}/capo-tertulis.png` });
});
