import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const SHOTS = 'test-output/screens';
const UG_URL = 'https://tabs.ultimate-guitar.com/tab/penulis/lagu-uji-chords-123';

// Halaman UG tiruan (lirik karangan sendiri). Semua permintaan ke UG dicegat:
// tes tidak pernah menghubungi situs aslinya.
function fakeUgPage(type: string, capo = 0): string {
  const content = [
    '[Verse 1]',
    '[tab][ch]Am[/ch]        [ch]F[/ch]',
    'Lampu kota mulai menyala[/tab]',
    '[tab][ch]C[/ch]          [ch]G[/ch]',
    'Kita pulang lewat jalan lama[/tab]',
    '',
    '[Chorus]',
    '[tab][ch]F[/ch]     [ch]G[/ch]     [ch]Am[/ch]',
    'Ho ho ho[/tab]',
  ].join('\r\n');
  const data = {
    tab: { id: 123, type, song_name: 'Lagu Uji', artist_name: 'Penulis', tab_url: UG_URL },
    tab_view: { wiki_tab: { content }, meta: { capo } },
  };
  return `<!doctype html><title>UG</title><body>halaman lagu<script>window.UGAPP={store:{page:{data:${JSON.stringify(data)}}}}</script></body>`;
}

async function openFakeUg(context: BrowserContext, type: string, capo = 0, url = UG_URL): Promise<Page> {
  await context.route('https://*.ultimate-guitar.com/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: fakeUgPage(type, capo) }),
  );
  const ug = await context.newPage();
  await ug.goto(url);
  return ug;
}

/** Ambil kode bookmarklet dari dialog aplikasi, persis yang akan diseret pengguna. */
async function bookmarkletFromApp(page: Page): Promise<string> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dari Ultimate Guitar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ambil dari Ultimate Guitar' });
  await expect(dialog).toBeVisible();
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)),
  );
  await page.screenshot({ path: `${SHOTS}/tahap9-dialog-ug.png` });
  const href = await dialog.getByRole('link', { name: 'Kirim ke Pindah Jari' }).getAttribute('href');
  expect(href).toMatch(/^javascript:/);
  return decodeURIComponent(href!.slice('javascript:'.length));
}

test('bookmarklet mengirim lagu Chords dari halaman UG ke aplikasi', async ({ page, context }) => {
  const code = await bookmarkletFromApp(page);
  const ug = await openFakeUg(context, 'Chords');

  const appTab = context.waitForEvent('page');
  await ug.evaluate(code);
  const app = await appTab;

  await expect(app.getByRole('heading', { level: 1, name: 'Lagu Uji' })).toBeVisible();
  await expect(app.locator('.song-head .artist')).toHaveText('Penulis');
  await expect(app.locator('.sheet h3')).toHaveText(['Verse 1', 'Chorus']);
  await expect(app.locator('.strip-item .chordname')).toHaveText(['Am', 'F', 'C', 'G']);
  expect(new URL(app.url()).hash).toBe('');
  await app.evaluate(() =>
    Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)),
  );
  await app.screenshot({ path: `${SHOTS}/tahap9-lagu-dari-ug.png` });
});

test('lagu Pro ditolak oleh bookmarklet dan tidak membuka aplikasi', async ({ page, context }) => {
  const code = await bookmarkletFromApp(page);
  const ug = await openFakeUg(context, 'Pro');
  const alert = ug.waitForEvent('dialog');
  void ug.evaluate(code);
  const d = await alert;
  expect(d.message()).toMatch(/hanya menerima lagu tipe Chords/);
  await d.dismiss();
  expect(context.pages()).toHaveLength(2);
});

test('pesan dari origin lain diabaikan', async ({ context }) => {
  await context.route('https://jahat.example/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>x</p>' }));
  const evil = await context.newPage();
  await evil.goto('https://jahat.example/');
  const appTab = context.waitForEvent('page');
  await evil.evaluate(() => {
    const w = window.open('http://localhost:5179/#terima', '_blank')!;
    addEventListener('message', () =>
      w.postMessage({ type: 'pindah-jari:lagu', v: 1, title: 'Palsu', artist: '', tabType: 'Chords', content: '[ch]G[/ch]', capo: 0, url: '' }, '*'),
    );
  });
  const app = await appTab;
  await expect(app.getByRole('alert')).toContainText('Tidak ada lagu yang masuk', { timeout: 12_000 });
  await expect(app.getByRole('heading', { name: 'Palsu' })).toHaveCount(0);
});

test('lagu UG bercapo terbuka dengan capo yang sama dan chord bunyi asli', async ({ page, context }) => {
  const code = await bookmarkletFromApp(page);
  const ug = await openFakeUg(context, 'Chords', 2);
  const appTab = context.waitForEvent('page');
  await ug.evaluate(code);
  const app = await appTab;
  await expect(app.getByRole('heading', { level: 1, name: 'Lagu Uji' })).toBeVisible();
  // Lembar: Am F C G dengan capo 2. Dimainkan dengan capo 2, nama chord sama dengan lembar UG.
  await expect(app.locator('.strip-item .chordname')).toHaveText(['Am', 'F', 'C', 'G']);
  // Capo lembar dari data UG tidak bisa diubah (mengubahnya menggeser nada seluruh lagu).
  await expect(app.getByTestId('sheet-capo')).toHaveText('Lembar UG: capo 2');
  await expect(app.getByTestId('sheet-capo').getByRole('button', { name: 'ubah' })).toHaveCount(0);
  await expect(app.locator('.panel .strip-item .sounding')).toHaveText(['bunyi Bm', 'bunyi G', 'bunyi D', 'bunyi A']);
  await expect(app.locator('.panel .capo-badge')).toHaveText('Capo 2');
  // Tanpa capo: bunyi asli Bm G D A.
  await app.getByRole('button', { name: 'Ubah gaya & capo' }).click();
  await app.getByRole('radio', { name: /^Tanpa capo/ }).check();
  await expect(app.locator('.strip-item .chordname')).toHaveText(['Bm', 'G', 'D', 'A']);
});

test('lagu yang sama dikirim dua kali dari UG tidak dobel di pustaka', async ({ page, context }) => {
  const code = await bookmarkletFromApp(page);
  const ug = await openFakeUg(context, 'Chords');
  let appTab = context.waitForEvent('page');
  await ug.evaluate(code);
  let app = await appTab;
  await expect(app.getByRole('heading', { level: 1, name: 'Lagu Uji' })).toBeVisible();
  await app.close();

  // Alamat pendek /tab/<id> = lagu yang sama.
  await ug.goto('https://tabs.ultimate-guitar.com/tab/123');
  appTab = context.waitForEvent('page');
  await ug.evaluate(code);
  app = await appTab;
  await expect(app.getByRole('heading', { level: 1, name: 'Lagu Uji' })).toBeVisible();
  await expect(app.getByRole('status')).toContainText('sudah ada di pustaka');
  await expect(app.locator('.library-btn .count')).toHaveText('1');
});

test('alamat pendek /tab/<id> juga diterima', async ({ page, context }) => {
  const code = await bookmarkletFromApp(page);
  const ug = await openFakeUg(context, 'Chords', 0, 'https://tabs.ultimate-guitar.com/tab/123');
  const appTab = context.waitForEvent('page');
  await ug.evaluate(code);
  const app = await appTab;
  await expect(app.getByRole('heading', { level: 1, name: 'Lagu Uji' })).toBeVisible();
});

test('data lagu lain (halaman belum dimuat ulang) ditolak', async ({ page, context }) => {
  const code = await bookmarkletFromApp(page);
  const ug = await openFakeUg(context, 'Chords', 0, 'https://tabs.ultimate-guitar.com/tab/penulis/lagu-lain-chords-1234');
  const alert = ug.waitForEvent('dialog');
  void ug.evaluate(code);
  const d = await alert;
  expect(d.message()).toMatch(/Muat ulang halaman/);
  await d.dismiss();
});
