import { describe, expect, it } from 'vitest';
import { parseChord } from '../../src/core/music/chordName';
import { mod12 } from '../../src/core/music/pitch';
import { transposeChordName } from '../../src/core/music/transpose';
import { chordSequence, parseChordText, withSourceCapo } from '../../src/core/parser';

const QUALITIES = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', '7sus4', 'add9', '6', 'm6', '9', 'dim', 'dim7', 'aug', 'm7b5', '5', 'mMaj7'];
const ROOTS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

describe('transposeChordName', () => {
  it('nada chord bergeser tepat n semitone untuk semua root, kualitas, dan geseran', () => {
    for (const root of ROOTS) {
      for (const q of QUALITIES) {
        for (const bass of ['', '/E', '/G#', '/Bb']) {
          const name = root + q + bass;
          const a = parseChord(name);
          if (!a) continue;
          for (let n = -11; n <= 11; n++) {
            const moved = transposeChordName(name, n);
            const b = moved ? parseChord(moved) : null;
            expect(b, `${name} + ${n} -> ${moved}`).not.toBeNull();
            expect(b!.tonic).toBe(mod12(a.tonic + n));
            expect(b!.bass).toBe(mod12(a.bass + n));
            expect([...b!.pcs].sort()).toEqual([...a.pcs].map((p) => mod12(p + n)).sort());
          }
        }
      }
    }
  });

  it('contoh ejaan', () => {
    expect(transposeChordName('Em7', 2)).toBe('F#m7');
    expect(transposeChordName('D/F#', 2)).toBe('E/G#');
    expect(transposeChordName('E', 1)).toBe('F');
    expect(transposeChordName('B', 1)).toBe('C');
    expect(transposeChordName('C', 1)).toBe('Db');
    expect(transposeChordName('Bb', -1)).toBe('A');
    expect(transposeChordName('bukan', 1)).toBeNull();
  });
});

describe('withSourceCapo', () => {
  const sheet = parseChordText('C   G\nkata kata\nAm  F\nkata kata');

  it('mengatur capo lembar asli dan bisa diubah lagi tanpa menumpuk', () => {
    const two = withSourceCapo(sheet, 2);
    expect(two.sourceCapo).toBe(2);
    expect(chordSequence(two)).toEqual(['D', 'A', 'Bm', 'G']);
    expect(chordSequence(withSourceCapo(two, 3))).toEqual(['Eb', 'Bb', 'Cm', 'Ab']);
    expect(chordSequence(withSourceCapo(two, 0))).toEqual(['C', 'G', 'Am', 'F']);
    expect(withSourceCapo(sheet, 0)).toBe(sheet);
  });
});
