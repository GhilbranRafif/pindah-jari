import { describe, expect, it } from 'vitest';
import { parseChordText, uniqueChords } from '../../src/core/parser';
import { isChordOrange, layoutSong } from '../../src/core/parser/layout';
import type { PdfPageText, PdfTextItem } from '../../src/core/parser/pdfExtract';

const CW = 6; // lebar karakter monospace sintetis
type Kind = 'chord' | 'lyric' | 'header' | 'title' | 'artist';

function item(kind: Kind, str: string, col: number, y: number, left = 30, color?: string): PdfTextItem {
  const mono = kind === 'chord' || kind === 'lyric';
  return {
    str, x: left + col * CW, y, width: str.length * CW, height: 10,
    font: { chord: 'Consolas-Bold', lyric: 'Consolas', header: 'SegoeUI-Bold', title: 'SegoeUI-Bold', artist: 'SegoeUI' }[kind],
    bold: kind === 'chord' || kind === 'header' || kind === 'title',
    mono,
    color: color ?? { chord: '#ab6733', lyric: '#959390', header: '#7664a8', title: '#959390', artist: '#464340' }[kind],
  };
}

function page(items: PdfTextItem[]): PdfPageText {
  return { width: 595, height: 842, items };
}

describe('aturan tiga syarat chord', () => {
  it('kata lirik "A" dan "Am" (font biasa) tidak dianggap chord', () => {
    const song = layoutSong([page([
      item('title', 'Judul', 0, 20), item('artist', 'Artis', 10, 20),
      item('header', 'VERSE', 0, 40),
      item('chord', 'G', 0, 55),
      item('lyric', 'A Am', 0, 69),
      item('lyric', 'Em C', 0, 83),
    ])]);
    expect(uniqueChords(song)).toEqual(['G']);
    expect(song.sections[0]!.lines.map((l) => l.lyric)).toEqual(['A Am', 'Em C']);
  });

  it('baris tebal dengan token bukan chord bukan baris chord, dan diberi peringatan', () => {
    const song = layoutSong([page([
      item('header', 'INTRO', 0, 40),
      item('chord', 'Am', 0, 55), item('chord', 'x2', 4, 55),
    ])]);
    expect(uniqueChords(song)).toEqual([]);
    expect(song.warnings.join()).toMatch(/token tak dikenali: x2/);
  });

  it('warna bukan oranye hanya memberi peringatan, tidak membatalkan chord', () => {
    const song = layoutSong([page([
      item('chord', 'C', 0, 55, 30, '#000000'),
      item('lyric', 'kata', 0, 69),
    ])]);
    expect(uniqueChords(song)).toEqual(['C']);
    expect(song.warnings.join()).toMatch(/warna tak biasa/);
  });

  it('isChordOrange', () => {
    expect(isChordOrange('#ab6733')).toBe(true);
    expect(isChordOrange('#959390')).toBe(false);
    expect(isChordOrange(null)).toBe(false);
  });
});

describe('tata letak', () => {
  it('dua kolom dibaca kiri lalu kanan; kolom dihitung relatif kolomnya', () => {
    const R = 320;
    const song = layoutSong([page([
      item('header', 'VERSE 1', 0, 40),
      item('chord', 'F', 4, 55), item('lyric', 'kiri satu', 0, 69),
      item('header', 'CHORUS', 0, 40, R),
      item('chord', 'C', 2, 55, R), item('lyric', 'kanan satu', 0, 69, R),
    ])]);
    expect(song.sections.map((s) => s.name)).toEqual(['VERSE 1', 'CHORUS']);
    expect(song.sections[1]!.lines[0]).toMatchObject({ lyric: 'kanan satu', chords: [{ name: 'C', col: 2 }] });
  });

  it('baris chord tanpa lirik di bawahnya menjadi baris instrumental', () => {
    const song = layoutSong([page([
      item('header', 'INTRO', 0, 40),
      item('chord', 'C', 0, 55), item('chord', 'G', 4, 55),
      item('chord', 'Am', 0, 69),
      item('lyric', 'lirik', 0, 83),
    ])]);
    expect(song.sections[0]!.lines).toEqual([
      { lyric: '', chords: [{ name: 'C', col: 0 }, { name: 'G', col: 4 }], breakBefore: false },
      { lyric: 'lirik', chords: [{ name: 'Am', col: 0 }], breakBefore: false },
    ]);
  });

  it('bagian berlanjut ke halaman berikutnya', () => {
    const song = layoutSong([
      page([item('header', 'VERSE', 0, 40), item('chord', 'C', 0, 55), item('lyric', 'satu', 0, 69)]),
      page([item('chord', 'G', 0, 55), item('lyric', 'dua', 0, 69)]),
    ]);
    expect(song.sections).toHaveLength(1);
    expect(song.sections[0]!.lines.map((l) => l.lyric)).toEqual(['satu', 'dua']);
  });
});

describe('cadangan teks tempel', () => {
  const text = [
    '[Verse 1]',
    '           F',
    'Kita mulai pelan dari sini lagi',
    '              C               Cmaj7',
    'Nada pertama, lalu nada kedua',
    '',
    'Chorus',
    'Am',
    'A day and a tune',
  ].join('\n');

  it('mengenali bagian, chord, dan kolom', () => {
    const song = parseChordText(text, { title: 'Pelan Saja', artist: 'Rombongan Senja' });
    expect(song.title).toBe('Pelan Saja');
    expect(song.sections.map((s) => s.name)).toEqual(['Verse 1', 'Chorus']);
    const first = song.sections[0]!.lines[0]!;
    expect(first.chords).toEqual([{ name: 'F', col: first.lyric.indexOf('pelan') }]);
    expect(uniqueChords(song)).toEqual(['F', 'C', 'Cmaj7', 'Am']);
  });

  it('baris lirik yang memuat kata "A" tidak dianggap chord', () => {
    const song = parseChordText(text);
    expect(song.sections[1]!.lines[0]!.lyric).toBe('A day and a tune');
  });
});
