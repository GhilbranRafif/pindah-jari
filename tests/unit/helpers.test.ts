import { describe, expect, it } from 'vitest';
import { formatFrets } from '../../src/core/music/pitch';
import { chordOccurrences, parseChordText } from '../../src/core/parser';
import { lookupChord } from '../../src/core/voicing/dictionary';
import { shapeName } from '../../src/core/voicing/shapeName';

describe('shapeName', () => {
  it('F dengan capo 3 dimainkan dengan bentuk D', () => {
    const v = lookupChord('F', 3).voicings.find((x) => formatFrets(x.frets) === 'xx0232')!;
    expect(v.chord).toBe('F');
    expect(shapeName(v)).toBe('D');
  });
  it('tanpa capo nama bentuk sama dengan chord', () => {
    const v = lookupChord('Cmaj7').voicings[0]!;
    expect(shapeName(v)).toBe('Cmaj7');
  });
});

describe('chordOccurrences', () => {
  it('urutan global dan posisi baris', () => {
    const song = parseChordText('[Verse]\nC   G\nsatu dua\nAm\ntiga');
    expect(chordOccurrences(song)).toEqual([
      { index: 0, section: 0, line: 0, slot: 0, name: 'C' },
      { index: 1, section: 0, line: 0, slot: 1, name: 'G' },
      { index: 2, section: 0, line: 1, slot: 0, name: 'Am' },
    ]);
  });
});
