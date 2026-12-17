import { describe, expect, it } from 'vitest';
import { shapeLabel } from '../../src/core/music/shapeLabel';
import { transposeChordName } from '../../src/core/music/transpose';

describe('shapeLabel: nama bentuk relatif capo, seperti lembar UG', () => {
  it('Best Friend (UG capo 2: E E7 A A6 B G# Amaj7 Am) kembali ke nama lembar', () => {
    const sheet = ['E', 'E7', 'A', 'A6', 'B', 'G#', 'Amaj7', 'Am'];
    const sounding = sheet.map((c) => transposeChordName(c, 2)!);
    expect(sounding).toEqual(['F#', 'F#7', 'B', 'B6', 'C#', 'A#', 'Bmaj7', 'Bm']);
    expect(sounding.map((c) => shapeLabel(c, 2))).toEqual(sheet);
  });

  it('tanpa capo nama tidak berubah; slash chord ikut digeser', () => {
    expect(shapeLabel('F#7', 0)).toBe('F#7');
    expect(shapeLabel('E/G#', 2)).toBe('D/F#');
  });
});
