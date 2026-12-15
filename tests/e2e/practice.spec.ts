import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const FIXTURE = 'tests/fixtures/lagu-contoh.pdf';
const SHOTS = 'test-output/screens';

test.skip(!existsSync(FIXTURE), 'fixture PDF tidak ada');

async function openPractice(page: Page) {
  await page.goto('/');
  await page.getByLabel('Pilih PDF').setInputFiles(FIXTURE);
  await expect(page.getByRole('heading', { level: 1, name: 'Pelan Saja' })).toBeVisible();
  await page.getByRole('button', { name: 'Latihan' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Latihan Pelan Saja' })).toBeVisible();
}

test('ringkasan latihan: daftar chord dan pasangan terurut biaya x frekuensi', async ({ page }) => {
  await openPractice(page);
  const chords = page.getByRole('region', { name: 'Chord di lagu ini' });
  await expect(chords.locator('figcaption')).toHaveText(['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm']);
  const pairs = page.getByRole('region', { name: 'Pasangan perpindahan' }).locator('.pick .chordname');
  await expect(pairs.first()).toHaveText('C ↔ F');
  await expect(page.getByRole('region', { name: 'Loop per bagian' }).locator('.pick')).toHaveCount(6);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/tahap5-ringkasan.png` });
});

test('drill satu menit: hitung perpindahan, simpan rekor', async ({ page }) => {
  await page.clock.install();
  await openPractice(page);
  const panel = page.getByRole('complementary', { name: 'Latihan aktif' });
  await panel.getByRole('radio', { name: '30 detik' }).check();
  await panel.getByRole('button', { name: 'Mulai' }).click();
  await expect(panel.getByText('Bentuk sekarang')).toBeVisible();

  for (let i = 0; i < 12; i++) {
    await page.clock.runFor(2000);
    await page.locator('body').press('Space');
  }
  await expect(panel.getByText('12', { exact: true })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/tahap5-drill-berjalan.png` });

  await page.clock.runFor(8000);
  await expect(panel.getByRole('status')).toContainText('24 perpindahan per menit');
  const history = page.getByRole('region', { name: 'Riwayat latihan' });
  await expect(history.locator('tbody tr')).toHaveCount(1);
  await expect(history.locator('tbody tr').first()).toContainText('C ↔ F');
  await expect(history.locator('tbody tr').first()).toContainText('rekor');
  await expect(page.getByRole('region', { name: 'Pasangan perpindahan' })).toContainText('rekor 24/menit');
  await page.screenshot({ path: `${SHOTS}/tahap5-drill-hasil.png` });

  // riwayat bertahan setelah muat ulang
  await page.reload();
  await page.getByRole('button', { name: 'Latihan' }).click();
  await expect(page.getByRole('region', { name: 'Riwayat latihan' }).locator('tbody tr')).toHaveCount(1);
});

test('loop bagian dengan metronom: tempo naik bertahap, chord berganti, tersimpan', async ({ page }) => {
  await openPractice(page);
  await page.getByRole('region', { name: 'Loop per bagian' }).getByRole('button', { name: /^Chorus \(ke-1\)/ }).click();
  const panel = page.getByRole('complementary', { name: 'Latihan aktif' });
  await panel.getByLabel('Tempo awal').fill('200');
  await panel.getByLabel('Tempo target').fill('220');
  await panel.getByLabel('Naik (BPM)').fill('20');
  await panel.getByLabel('Tiap (putaran)').fill('1');
  await panel.getByRole('radio', { name: '2' }).check();
  await panel.getByRole('button', { name: /^Mulai loop/ }).click();

  // Chorus: F C Cmaj7 F C G = 6 chord x 2 ketukan = 12 ketukan per putaran (3,6 detik pada 200 BPM)
  await expect(panel.getByTestId('bpm')).toHaveText('200');
  await expect(panel.locator('.loop-now .chordname.big')).toHaveText('C', { timeout: 3000 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${SHOTS}/tahap5-loop.png` });
  await expect(panel.getByTestId('bpm')).toHaveText('220', { timeout: 8000 });
  await page.waitForTimeout(1500);
  await panel.getByRole('button', { name: 'Berhenti dan simpan' }).click();

  const row = page.getByRole('region', { name: 'Riwayat latihan' }).locator('tbody tr').first();
  await expect(row).toContainText('Chorus (ke-1)');
  await expect(row).toContainText('220 BPM');
});
