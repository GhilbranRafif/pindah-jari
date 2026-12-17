import { planSong } from '../../src/core/optimizer/plan';
import { describe, expect, it } from 'vitest';
import { chordSequence, isUltimateGuitarOrigin, parseUgContent, songFromUgMessage } from '../../src/core/parser';

// Lirik karangan sendiri; format meniru wiki_tab.content dari halaman UG.
const CONTENT = [
  'Catatan dari penulis di atas lagu',
  '',
  '[Intro]',
  '[ch]Em7[/ch]  [ch]G[/ch]  [ch]Dsus4[/ch]  [ch]A7sus4[/ch]  x2',
  '',
  '[Verse 1]',
  '[tab][ch]Em7[/ch]       [ch]G[/ch]',
  'Pagi ini hujan turun pelan[/tab]',
  '[tab]    [ch]D[/ch]          [ch]A7sus4[/ch]',
  'Dan aku masih di sini[/tab]',
  '',
  '[Chorus]',
  '[tab][ch]C[/ch]   [ch]D[/ch]   [ch]Em[/ch]',
  'Na na na[/tab]',
].join('\r\n');

describe('parser format Ultimate Guitar', () => {
  const song = parseUgContent(CONTENT, { title: 'Judul', artist: 'Artis' });

  it('bagian, chord, dan lirik terbaca berurutan', () => {
    expect(song.sections.map((s) => s.name)).toEqual(['', 'Intro', 'Verse 1', 'Chorus']);
    expect(chordSequence(song)).toEqual(['Em7', 'G', 'Dsus4', 'A7sus4', 'Em7', 'G', 'D', 'A7sus4', 'C', 'D', 'Em']);
  });

  it('kolom chord dihitung setelah tag dibuang', () => {
    const verse = song.sections[2]!;
    expect(verse.lines[0]).toMatchObject({
      lyric: 'Pagi ini hujan turun pelan',
      chords: [
        { name: 'Em7', col: 0 },
        { name: 'G', col: 10 },
      ],
    });
    expect(verse.lines[1]!.chords).toEqual([
      { name: 'D', col: 4 },
      { name: 'A7sus4', col: 15 },
    ]);
  });

  it('tanda ulang "x2" tidak membatalkan baris chord instrumental', () => {
    const intro = song.sections[1]!;
    expect(intro.lines).toHaveLength(1);
    expect(intro.lines[0]!.lyric).toBe('');
  });

  it('kata lirik "A" tanpa tag [ch] bukan chord', () => {
    const s = parseUgContent('[tab][ch]G[/ch]\r\nA Am Em C[/tab]');
    expect(chordSequence(s)).toEqual(['G']);
    expect(s.sections[0]!.lines[0]!.lyric).toBe('A Am Em C');
  });

  it('isi [ch] yang bukan chord dilewati dan diberi peringatan', () => {
    const s = parseUgContent('[ch]Am[/ch] [ch]N.C.[/ch]');
    expect(chordSequence(s)).toEqual(['Am']);
    expect(s.warnings.join()).toMatch(/N\.C\./);
  });

  it('chord 6/9 dikenali; chord tertulis yang tak dikenali tetap tampil (ditandai), tidak dibuang', () => {
    const s = parseUgContent('[ch]G6/9[/ch] [ch]Cm6/9[/ch] [ch]Gfoo7[/ch] [ch]N.C.[/ch]');
    expect(chordSequence(s)).toEqual(['G6/9', 'Cm6/9', 'Gfoo7']);
    const plan = planSong(chordSequence(s));
    expect(plan.unverified).toEqual(['Gfoo7']);
    expect([...plan.shapes.keys()]).toEqual(['G6/9', 'Cm6/9']);
    expect(s.warnings.join()).toMatch(/Gfoo7/);
  });

  it('chord menyisip di baris lirik dipisah jadi chord + lirik', () => {
    const s = parseUgContent('kata [ch]G[/ch]lain');
    expect(s.sections[0]!.lines[0]).toMatchObject({ lyric: 'kata  lain', chords: [{ name: 'G', col: 5 }] });
  });

  it('chord lembar bercapo disimpan sebagai bunyi asli', () => {
    const s = parseUgContent('[ch]Em[/ch] [ch]G[/ch] [ch]D/F#[/ch] [ch]A7sus4[/ch]', { capo: 2 });
    expect(s.sourceCapo).toBe(2);
    expect(chordSequence(s)).toEqual(['F#m', 'A', 'E/G#', 'B7sus4']);
  });
});

describe('pesan bookmarklet', () => {
  const msg = { type: 'pindah-jari:lagu', v: 1, title: 'J', artist: 'A', tabType: 'Chords', content: '[ch]G[/ch]', capo: 0, url: 'u' };

  it('pesan sah menjadi lagu', () => {
    const r = songFromUgMessage(msg);
    expect(r.ok && chordSequence(r.song)).toEqual(['G']);
  });

  it('lagu Pro/Official ditolak', () => {
    for (const tabType of ['Pro', 'Official', 'Tabs']) {
      const r = songFromUgMessage({ ...msg, tabType });
      expect(r.ok).toBe(false);
    }
  });

  it('kiriman asing atau rusak ditolak', () => {
    expect(songFromUgMessage(null).ok).toBe(false);
    expect(songFromUgMessage('pindah-jari:siap').ok).toBe(false);
    expect(songFromUgMessage({ ...msg, type: 'lain' }).ok).toBe(false);
    expect(songFromUgMessage({ ...msg, content: 42 }).ok).toBe(false);
    expect(songFromUgMessage({ ...msg, v: 2 }).ok).toBe(false);
  });

  it('hanya origin ultimate-guitar.com (https) yang diterima', () => {
    expect(isUltimateGuitarOrigin('https://tabs.ultimate-guitar.com')).toBe(true);
    expect(isUltimateGuitarOrigin('https://www.ultimate-guitar.com')).toBe(true);
    expect(isUltimateGuitarOrigin('http://tabs.ultimate-guitar.com')).toBe(false);
    expect(isUltimateGuitarOrigin('https://ultimate-guitar.com.jahat.net')).toBe(false);
    expect(isUltimateGuitarOrigin('https://jahatultimate-guitar.com')).toBe(false);
  });
});
