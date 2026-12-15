import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseUltimateGuitarPdf, uniqueChords, type Song, type PdfJsLib } from '../../src/core/parser';
import { extractPdfText } from '../../src/core/parser/pdfExtract';

const FIXTURE = 'tests/fixtures/lagu-contoh.pdf';
const hasFixture = existsSync(FIXTURE);
if (!hasFixture) {
  console.warn(`LEWATI tes PDF: ${FIXTURE} tidak ada (fixture tidak di-commit karena berisi lirik).`);
}
const lib = pdfjs as unknown as PdfJsLib;
const load = () => new Uint8Array(readFileSync(FIXTURE));

/** Tampilkan baris seperti di lembar chord (untuk laporan dan pesan gagal). */
export function renderSong(song: Song): string {
  const out = [`${song.title} — ${song.artist}`];
  for (const s of song.sections) {
    out.push('', `[${s.name}]`);
    for (const l of s.lines) {
      if (l.breakBefore) out.push('');
      if (l.chords.length) {
        let row = '';
        for (const c of l.chords) row = row.padEnd(c.col, ' ') + (row.length > c.col ? ' ' : '') + c.name;
        out.push(row);
      }
      if (l.lyric) out.push(l.lyric);
    }
  }
  return out.join('\n');
}

describe.skipIf(!hasFixture)('parser PDF: Pelan Saja', () => {
  let song: Song;
  beforeAll(async () => {
    song = await parseUltimateGuitarPdf(load(), lib);
    mkdirSync('test-output', { recursive: true });
    writeFileSync('test-output/lagu-contoh-parsed.txt', renderSong(song));
    writeFileSync('test-output/lagu-contoh-parsed.json', JSON.stringify(song, null, 2));
  });

  it('judul dan artis', () => {
    expect(song.title).toBe('Pelan Saja');
    expect(song.artist).toBe('Rombongan Senja');
  });

  it('bagian terdeteksi berurutan', () => {
    expect(song.sections.map((s) => s.name)).toEqual([
      'VERSE 1', 'CHORUS', 'VERSE 2', 'CHORUS', 'BRIDGE', 'CHORUS',
    ]);
  });

  it('himpunan chord unik tepat {F, C, Cmaj7, G, Dm, Em, Am, Fm}', () => {
    expect(new Set(uniqueChords(song))).toEqual(new Set(['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm']));
  });

  it('baris pertama verse 1: F tepat di atas "pelan"', () => {
    const first = song.sections[0]!.lines[0]!;
    expect(first.lyric).toBe('Kita mulai pelan dari sini lagi');
    expect(first.chords).toEqual([{ name: 'F', col: first.lyric.indexOf('pelan') }]);
  });

  it('penempatan lain: C di "lalu", Cmaj7 setelah "kedua", Fm di "lari", G di atas "hari"', () => {
    const v1 = song.sections[0]!.lines;
    const tour = v1[1]!;
    expect(tour.lyric).toBe('Nada pertama, lalu nada kedua');
    expect(tour.chords.map((c) => c.name)).toEqual(['C', 'Cmaj7']);
    expect(tour.chords[0]!.col).toBe(tour.lyric.indexOf('lalu'));
    // Di PDF, Cmaj7 berada sesudah akhir lirik (x=206.39 -> kolom 30, lirik 29 karakter).
    expect(tour.chords[1]!.col).toBe(30);

    const pour = v1[v1.length - 1]!;
    expect(pour.lyric).toBe('O hari');
    expect(pour.chords).toEqual([{ name: 'G', col: 2 }]);

    const bridge = song.sections[4]!.lines;
    const doLine = bridge.find((l) => l.lyric.startsWith('Lalu ke mana'))!;
    expect(doLine.chords.map((c) => c.name)).toEqual(['F', 'Fm']);
    expect(doLine.chords[1]!.col).toBe(doLine.lyric.indexOf('lari'));
  });

  it('jumlah baris per bagian dan jeda bait', () => {
    expect(song.sections.map((s) => s.lines.length)).toEqual([9, 4, 8, 4, 7, 9]);
    const v1 = song.sections[0]!.lines;
    expect(v1.map((l) => l.breakBefore)).toEqual([false, false, false, false, true, false, false, false, false]);
  });

  it('tidak ada kata lirik yang terbaca sebagai chord', () => {
    const all = song.sections.flatMap((s) => s.lines.flatMap((l) => l.chords.map((c) => c.name)));
    expect(all).toHaveLength(61);
    // "X" di akhir lagu tetap lirik
    const lastLines = song.sections[5]!.lines;
    expect(lastLines[lastLines.length - 1]!.lyric).toBe('X');
    expect(song.warnings).toEqual([]);
  });
});

describe.skipIf(!hasFixture)('ekstraksi PDF: font dan warna', () => {
  it('chord bertipe Consolas-Bold oranye, lirik Consolas abu-abu, bagian SegoeUI-Bold ungu', async () => {
    const [page] = await extractPdfText(load(), lib);
    const items = page!.items;
    const f = items.find((i) => i.str === 'F')!;
    expect(f).toMatchObject({ font: 'Consolas-Bold', bold: true, mono: true, color: '#ab6733' });
    const lyric = items.find((i) => i.str.startsWith('Kita mulai'))!;
    expect(lyric).toMatchObject({ font: 'Consolas', bold: false, mono: true, color: '#959390' });
    const verse = items.find((i) => i.str === 'VERSE 1')!;
    expect(verse).toMatchObject({ font: 'SegoeUI-Bold', bold: true, mono: false, color: '#7664a8' });
  });
});
