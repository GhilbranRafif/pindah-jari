import { describe, expect, it } from 'vitest';
import { displayNames, shapeLabel } from '../../src/core/music/shapeLabel';
import { transposeChordName } from '../../src/core/music/transpose';

const SHEET = ['E', 'E7', 'A', 'A6', 'B', 'G#', 'Amaj7', 'Am']; // Best Friend, lembar UG capo 2
const sounding = (sourceCapo: number) => SHEET.map((c) => transposeChordName(c, sourceCapo)!);
const shown = (sourceCapo: number, capo: number) => {
  const m = displayNames(sounding(sourceCapo), capo, sourceCapo);
  return sounding(sourceCapo).map((c) => m.get(c));
};

describe('shapeLabel: nama bentuk relatif capo, seperti lembar UG', () => {
  it('Best Friend (UG capo 2: E E7 A A6 B G# Amaj7 Am) kembali ke nama lembar', () => {
    expect(sounding(2)).toEqual(['F#', 'F#7', 'B', 'B6', 'C#', 'A#', 'Bmaj7', 'Bm']);
    expect(sounding(2).map((c) => shapeLabel(c, 2))).toEqual(SHEET);
  });

  it('tanpa capo nama tidak berubah; slash chord ikut digeser', () => {
    expect(shapeLabel('F#7', 0)).toBe('F#7');
    expect(shapeLabel('E/G#', 2)).toBe('D/F#');
  });
});

describe('displayNames: sama dengan UG, ejaan satu kunci', () => {
  it('capo sama dengan lembar: persis nama di lembar', () => {
    expect(shown(2, 2)).toEqual(SHEET);
    expect(shown(0, 0)).toEqual(SHEET);
  });

  it('lembar capo 2 dimainkan tanpa capo: sama dengan versi "No capo" di UG', () => {
    expect(shown(2, 0)).toEqual(['F#', 'F#7', 'B', 'B6', 'C#', 'A#', 'Bmaj7', 'Bm']);
  });

  it('tidak pernah mencampur kres dan mol dalam satu lagu', () => {
    for (let s = 0; s <= 11; s++)
      for (let c = 0; c <= 7; c++) {
        const names = shown(s, c).join(' ');
        expect(/#/.test(names) && /[A-G]b/.test(names), `lembar ${s} capo ${c}: ${names}`).toBe(false);
      }
    expect(shown(6, 2)).toEqual(['Ab', 'Ab7', 'Db', 'Db6', 'Eb', 'C', 'Dbmaj7', 'Dbm']);
  });
});
