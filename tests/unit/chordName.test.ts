import { describe, expect, it } from 'vitest';
import { parseChord, sameChord } from '../../src/core/music/chordName';

describe('parseChord', () => {
  it('memahami chord di lagu contoh', () => {
    for (const n of ['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm']) {
      expect(parseChord(n), n).not.toBeNull();
    }
  });

  it('nada wajib dan bass', () => {
    const c = parseChord('Cmaj7')!;
    expect([...c.pcs].sort((a, b) => a - b)).toEqual([0, 4, 7, 11]);
    // kuint boleh hilang pada chord bersepti
    expect([...c.required].sort((a, b) => a - b)).toEqual([0, 4, 11]);
    expect(c.bass).toBe(0);

    const f = parseChord('F')!;
    expect([...f.required].sort((a, b) => a - b)).toEqual([0, 5, 9]);
  });

  it('sus mengganti terts', () => {
    const s = parseChord('Dsus4')!;
    expect([...s.required].sort((a, b) => a - b)).toEqual([2, 7, 9]); // D G A
  });

  it('slash chord: bass dan nada tambahan', () => {
    const c = parseChord('C/G')!;
    expect(c.bass).toBe(7);
    const am = parseChord('Am/G')!;
    expect(am.bass).toBe(7);
    expect(am.pcs.has(7)).toBe(true);
  });

  it('menolak kata yang bukan chord', () => {
    for (const w of ['X', 'H', 'Bad', 'Add', 'Ace', 'I', 'the', 'Cab', 'Dad', 'Gee', '']) {
      expect(parseChord(w), w).toBeNull();
    }
  });

  it('ejaan enharmonis dianggap sama', () => {
    expect(sameChord('C#m', 'Dbm')).toBe(true);
    expect(sameChord('C', 'Cmaj7')).toBe(false);
  });
});
