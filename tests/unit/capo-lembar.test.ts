import { describe, expect, it } from 'vitest';
import { capoInLine, chordSequence, parseChordText } from '../../src/core/parser';

describe('keterangan capo di lembar', () => {
  it('berbagai tulisan capo dikenali; lirik biasa tidak', () => {
    expect(capoInLine('Capo: 2nd fret')).toBe(2);
    expect(capoInLine('CAPO 3')).toBe(3);
    expect(capoInLine('capo on 4th fret')).toBe(4);
    expect(capoInLine('Capo: No capo')).toBe(0);
    expect(capoInLine('Tanpa capo')).toBe(0);
    expect(capoInLine('Capo the sky is falling')).toBeNull();
    expect(capoInLine('I put a capo on my heart')).toBeNull();
  });

  it('teks tempel dengan "Capo: 2nd fret": chord disimpan sebagai bunyi asli, baris capo dibuang', () => {
    const s = parseChordText('Capo: 2nd fret\n\n[Verse 1]\n   E      A\nI should have stayed');
    expect(s.sourceCapo).toBe(2);
    expect(chordSequence(s)).toEqual(['F#', 'B']);
    expect(s.sections.flatMap((x) => x.lines.map((l) => l.lyric))).not.toContain('Capo: 2nd fret');
    expect(s.sections.map((x) => x.name)).toEqual(['Verse 1']);
  });

  it('tanpa keterangan capo: lagu tidak diubah, capo lembar kosong', () => {
    const s = parseChordText('E A\nkata kata');
    expect(s.sourceCapo).toBeUndefined();
    expect(chordSequence(s)).toEqual(['E', 'A']);
  });
});
