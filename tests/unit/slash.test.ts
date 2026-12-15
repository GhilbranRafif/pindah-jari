import { describe, expect, it } from 'vitest';
import { parseChord } from '../../src/core/music/chordName';
import { formatFrets, soundingNotes } from '../../src/core/music/pitch';
import { lookupChord } from '../../src/core/voicing/dictionary';
import { shapeName } from '../../src/core/voicing/shapeName';
import { validateShape } from '../../src/core/voicing/validate';

const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const BASES = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', 'add9', '6', 'm6', 'dim', 'aug'];
const shapes = (name: string, capo = 0) => lookupChord(name, capo).voicings.map((v) => formatFrets(v.frets));

describe('slash chord turunan', () => {
  it('bentuk yang biasa dipakai gitaris ditemukan', () => {
    expect(shapes('Bbm/F')).toContain('113321');
    expect(shapes('F/Db')).toContain('x43211');
    expect(shapes('F/C#')).toContain('x43211');
    expect(shapes('F/Eb')).toContain('xx1211');
    expect(shapes('G7/B')).toContain('x20001');
    expect(shapes('C/E')).toContain('032010');
    expect(shapes('G/F')).toContain('xx3433');
  });

  it('SETIAP bentuk slash (12 root x 12 jenis x 11 bass, capo 0 dan 3) lolos validasi, bass terendah', () => {
    let total = 0;
    for (const capo of [0, 3]) {
      for (const r of ROOTS) {
        for (const q of BASES) {
          for (const b of ROOTS) {
            if (b === r) continue;
            const spec = parseChord(`${r}${q}/${b}`);
            if (!spec) continue;
            for (const v of lookupChord(spec.name, capo).voicings) {
              total++;
              expect(validateShape(v, spec, capo), `${spec.name} ${formatFrets(v.frets)} capo ${capo}`).toEqual([]);
              const notes = soundingNotes(v.frets, capo);
              expect(notes.reduce((a, n) => (n.midi < a.midi ? n : a)).pc).toBe(spec.bass);
              // Jempol hanya di senar 6 pada bentuk turunan.
              if (v.bassString !== undefined) {
                v.fingers.forEach((f, s) => f === 'T' && expect(s).toBe(0));
              }
            }
          }
        }
      }
    }
    expect(total).toBeGreaterThan(2000);
  });

  it('inversi mayor dan minor hampir lengkap di semua root', () => {
    let ok = 0;
    let all = 0;
    for (const r of ROOTS) {
      for (const q of ['', 'm']) {
        const base = parseChord(r + q)!;
        for (const b of ROOTS) {
          const spec = parseChord(`${r}${q}/${b}`);
          if (!spec || b === r || !base.pcs.has(spec.bass)) continue;
          all++;
          if (lookupChord(spec.name).voicings.length > 0) ok++;
        }
      }
    }
    expect(all).toBe(48);
    expect(ok).toBeGreaterThanOrEqual(47);
  });

  it('hasil deterministik dan nama bentuk menyebut bass', () => {
    const a = lookupChord('F/Db', 2).voicings.map((v) => v.id);
    expect(lookupChord('F/Db', 2).voicings.map((v) => v.id)).toEqual(a);
    const v = lookupChord('F/C#').voicings.find((x) => formatFrets(x.frets) === 'x43211')!;
    expect(shapeName(v)).toBe('F/C#');
  });
});

describe('jenis chord perluasan', () => {
  it.each(['maj9', 'm9', 'madd9', 'add11', '7sus2', '69', 'm69', '7#9', '7b9', '7#5', '7b5', '11', 'm11', '13'])(
    '%s punya bentuk terverifikasi di minimal 10 dari 12 root',
    (q) => {
      const ok = ROOTS.filter((r) => lookupChord(r + q).voicings.length > 0);
      expect(ok.length).toBeGreaterThanOrEqual(10);
    },
  );
});
