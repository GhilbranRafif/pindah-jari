/**
 * Pemeriksaan nada ujung ke ujung, dihitung ulang secara mandiri (tonal + tuning), bukan memakai
 * validator kamus: lembar bercapo s -> bunyi asli -> rencana dengan capo c -> fret di gitar.
 * Untuk setiap kombinasi, nada yang benar-benar berbunyi harus chord yang dimaksud lembar, dan nama
 * yang ditampilkan harus nama bentuk yang ditekan.
 */
import { Chord, Note } from 'tonal';
import { describe, expect, it } from 'vitest';
import { soundingNotes } from '../../src/core/music/pitch';
import { shapeLabel } from '../../src/core/music/shapeLabel';
import { DEFAULT_OPTIONS, planSong } from '../../src/core/optimizer/plan';
import { chordSequence, withSourceCapo, type Song } from '../../src/core/parser';

const pc = (n: string) => Note.chroma(n)!;
const SONGS: Record<string, string[]> = {
  'Best Friend (lembar UG capo 2)': ['E', 'E7', 'A', 'A6', 'B', 'E', 'G#', 'Amaj7', 'Am', 'E', 'G#', 'Amaj7', 'Am'],
  'Pelan Saja': ['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm'],
  'campuran': ['Em7', 'D/F#', 'Cadd9', 'Bm7b5', 'Bb', 'F#m', 'C#m', 'Ab', 'Gsus4', 'A7sus4', 'Dmaj7', 'Eb'],
};

function song(chords: string[]): Song {
  return { title: 'x', artist: 'y', warnings: [], sections: [{ name: '', lines: chords.map((c) => ({ lyric: 'la', breakBefore: false, chords: [{ name: c, col: 0 }] })) }] };
}

describe('nada sebenarnya untuk setiap capo lembar dan capo main', () => {
  for (const [title, sheet] of Object.entries(SONGS))
    it(title, () => {
      let checked = 0;
      for (let s = 0; s <= 7; s++) {
        const sounding = chordSequence(withSourceCapo(song(sheet), s));
        sounding.forEach((name, i) => expect((pc(Chord.get(name).tonic!) - pc(Chord.get(sheet[i]!).tonic!) + 12) % 12, `${sheet[i]} capo ${s}`).toBe(s));
        for (const preset of ['mudah', 'efisien', 'suara-penuh'] as const)
          for (let c = 0; c <= 7; c++) {
            const plan = planSong(sounding, { ...DEFAULT_OPTIONS, preset, capo: c });
            for (const [name, v] of plan.shapes) {
              const ch = Chord.get(name.replace('6/9', '69'));
              const tones = new Set(ch.notes.map(pc));
              const notes = soundingNotes(v.frets, c);
              const where = `${title}: bunyi ${name}, lembar capo ${s}, main capo ${c}, ${preset}, fret ${v.frets.map((f) => f ?? 'x').join('')}`;
              for (const n of notes) expect(tones.has(n.pc), `${where}: nada asing`).toBe(true);
              expect(notes.some((n) => n.pc === pc(ch.tonic!)), `${where}: root hilang`).toBe(true);
              const third = ch.notes.find((n) => [3, 4, 5, 2].includes((pc(n) - pc(ch.tonic!) + 12) % 12));
              if (third) expect(notes.some((n) => n.pc === pc(third)), `${where}: terts/sus hilang`).toBe(true);
              const bass = name.includes('/') ? pc(name.split('/')[1]!) : pc(ch.tonic!);
              expect(notes.reduce((a, b) => (b.midi < a.midi ? b : a)).pc, `${where}: bass`).toBe(bass);
              // Nama tampilan = bentuk yang ditekan: root-nya turun c semitone dari bunyi.
              const shown = Chord.get(shapeLabel(name, c).replace('6/9', '69'));
              expect((pc(ch.tonic!) - pc(shown.tonic!) + 12) % 12, `${where}: nama tampilan`).toBe(c);
              checked++;
            }
          }
      }
      expect(checked).toBeGreaterThan(100);
    });
});
