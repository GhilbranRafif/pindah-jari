import { expect, test } from '@playwright/test';

/** Bentuk di posisi tinggi harus menampilkan nomor fret, juga di diagram kecil (strip). */
test('diagram kecil menampilkan nomor fret untuk bentuk di posisi tinggi', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'tempel teks' }).click();
  const form = page.getByRole('dialog', { name: 'Tempel teks lagu' });
  await form.getByLabel('Judul').fill('Posisi tinggi');
  await form.getByLabel('Teks').fill('C#m     G#m     Bbm     Ebm\nsatu dua tiga empat lima enam\nF#      B       C#m     G#m\ntujuh delapan sembilan sepuluh\n');
  await form.getByRole('button', { name: 'Simpan lagu' }).click();

  const heading = page.getByRole('heading', { level: 1, name: 'Posisi tinggi' });
  await expect(heading).toBeVisible();
  // Bbm terpilih xx8666: barre fret 6, jadi diagram harus mulai dari fret 6.
  const bbm = page.locator('.strip-item').filter({ has: page.locator('.chordname', { hasText: /^Bbm$/ }) });
  await expect(bbm.locator('svg')).toHaveAttribute('aria-label', /xx8666/);
  await expect(bbm.locator('text.fretno')).toHaveText('6');
  // Bentuk open tidak diberi nomor fret.
  await page.getByRole('button', { name: 'Tempel teks' }).click();
  const form2 = page.getByRole('dialog', { name: 'Tempel teks lagu' });
  await form2.getByLabel('Judul').fill('Posisi open');
  await form2.getByLabel('Teks').fill('G   C   D\nsatu dua tiga\n');
  await form2.getByRole('button', { name: 'Simpan lagu' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Posisi open' })).toBeVisible();
  await expect(page.locator('.strip-item text.fretno')).toHaveCount(0);
});
