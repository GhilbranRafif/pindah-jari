import { describe, expect, it } from 'vitest';
import { parseChord } from '../../src/core/music/chordName';
import { parseFrets } from '../../src/core/music/pitch';
import type { Barre, Finger, Shape } from '../../src/core/voicing/types';
import { validateFingering, validatePitches, validateShape } from '../../src/core/voicing/validate';

function shape(frets: string, fingers: string, barre: Barre | null = null): Shape {
  return {
    frets: parseFrets(frets),
    fingers: [...fingers].map((c) => (c === '-' ? null : c === 'T' ? 'T' : (Number(c) as Finger))),
    barre,
  };
}

function pitchErrors(frets: string, chord: string, capo = 0): string[] {
  return validatePitches({ frets: parseFrets(frets) }, parseChord(chord)!, capo);
}

describe('validasi nada', () => {
  it.each([
    ['x32010', 'C'],
    ['133211', 'F'],
    ['xx3211', 'F'],
    ['x32000', 'Cmaj7'],
    ['133111', 'Fm'],
    ['xx3111', 'Fm'],
    ['320003', 'G'],
    ['xx0231', 'Dm'],
    ['022000', 'Em'],
    ['x02210', 'Am'],
    ['x35543', 'Cm'],
    ['355433', 'G'],
    ['332010', 'C/G'],
  ])('%s adalah %s', (frets, chord) => {
    expect(pitchErrors(frets, chord)).toEqual([]);
  });

  it('menolak nada terendah yang salah (Cmaj7 dengan bass G)', () => {
    expect(pitchErrors('332000', 'Cmaj7').join()).toMatch(/nada terendah G/);
  });

  it('menolak nada asing', () => {
    expect(pitchErrors('x32030', 'C').join()).toMatch(/nada asing D/);
  });

  it('menolak bila nada wajib hilang', () => {
    // C tanpa terts (E)
    expect(pitchErrors('x355xx', 'C').join()).toMatch(/nada wajib E/);
  });

  it('menolak bentuk mayor untuk chord minor', () => {
    expect(pitchErrors('133211', 'Fm')).not.toEqual([]);
  });

  it('menolak bila terlalu sedikit senar berbunyi', () => {
    expect(pitchErrors('xxxx10', 'C').join()).toMatch(/senar berbunyi/);
  });

  it('capo: bentuk G dengan capo 2 berbunyi A, bukan G', () => {
    expect(pitchErrors('320003', 'A', 2)).toEqual([]);
    expect(pitchErrors('320003', 'G', 2)).not.toEqual([]);
  });
});

describe('validasi penjarian', () => {
  it('menerima penjarian standar', () => {
    expect(validateFingering(shape('x32010', '-32-1-'))).toEqual([]);
    expect(validateFingering(shape('133211', '134211', { finger: 1, fret: 1, from: 0, to: 5 }))).toEqual([]);
  });

  it('menolak fret tanpa jari dan jari pada senar lepas', () => {
    expect(validateFingering(shape('x32010', '-32---')).join()).toMatch(/tanpa jari/);
    expect(validateFingering(shape('x32010', '-3211-')).join()).toMatch(/diberi jari/);
  });

  it('menolak satu jari di dua senar tanpa barre', () => {
    expect(validateFingering(shape('133211', '134211')).join()).toMatch(/tanpa barre/);
  });

  it('menolak urutan jari terbalik', () => {
    expect(validateFingering(shape('x32010', '-12-3-')).join()).toMatch(/di bawah jari/);
  });

  it('menolak senar lepas di dalam barre', () => {
    const r = validateFingering(shape('103211', '1-3211', { finger: 1, fret: 1, from: 0, to: 5 }));
    expect(r.join()).toMatch(/di bawah fret barre/);
  });

  it('menolak rentang terlalu lebar', () => {
    expect(validateFingering(shape('x3xx7x', '-1--4-')).join()).toMatch(/rentang/);
  });

  it('menolak lebih dari 4 jari', () => {
    expect(validateShape(shape('x32310', '-3241-'), parseChord('C7')!)).toEqual([]);
    // C7 bentuk A digeser tanpa barre butuh 5 jari -> jari terpakai dua kali
    expect(validateFingering(shape('x65653', '-4243-')).length).toBeGreaterThan(0);
  });
});
