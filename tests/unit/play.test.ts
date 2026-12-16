import { describe, expect, it } from 'vitest';
import { chordOccurrences, type Song, type SongLine } from '../../src/core/parser';
import {
  buildTimeline, DEFAULT_PLAY, durationSeconds, lineStartBeat, normalizePlay, placeLine, positionAt,
} from '../../src/core/play/timeline';

const S = { beatsPerBar: 4, barsPerLine: 2 };
const line = (lyric: string, chords: [string, number][]): SongLine => ({
  lyric,
  chords: chords.map(([name, col]) => ({ name, col })),
  breakBefore: false,
});

describe('placeLine', () => {
  it('chord ditempatkan menurut kolom, dibulatkan ke bawah ke ketukan', () => {
    // lebar 40 kolom, 8 ketukan: kolom 0 -> 0, 20 -> 4, 35 -> 7
    const l = line('x'.repeat(40), [['G', 0], ['D', 20], ['Em', 35]]);
    expect(placeLine(l, S)).toEqual({ starts: [0, 4, 7], beats: 8 });
  });

  it('chord yang berdekatan tetap berurutan, minimal satu ketukan', () => {
    const l = line('x'.repeat(40), [['G', 0], ['D', 1], ['C', 2]]);
    expect(placeLine(l, S).starts).toEqual([0, 1, 2]);
  });

  it('chord melebihi ketukan baris: baris diperpanjang ke birama penuh', () => {
    const chords: [string, number][] = Array.from({ length: 10 }, (_, i) => ['C', i * 3]);
    const p = placeLine(line('x'.repeat(30), chords), S);
    expect(p.starts).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(p.beats).toBe(12);
  });

  it('baris instrumental: satu birama per chord', () => {
    expect(placeLine(line('', [['F', 0], ['C', 4], ['G', 8]]), S)).toEqual({ starts: [0, 4, 8], beats: 12 });
  });

  it('baris lirik tanpa chord tetap memakan waktu; baris kosong tidak', () => {
    expect(placeLine(line('la la la', []), S)).toEqual({ starts: [], beats: 8 });
    expect(placeLine(line('   ', []), S)).toEqual({ starts: [], beats: 0 });
  });

  it('mengikuti pengaturan birama dan baris', () => {
    const l = line('x'.repeat(30), [['A', 0], ['E', 15]]);
    expect(placeLine(l, { beatsPerBar: 3, barsPerLine: 4 })).toEqual({ starts: [0, 6], beats: 12 });
  });
});

const song: Song = {
  title: 'Uji',
  artist: '',
  warnings: [],
  sections: [
    { name: 'INTRO', lines: [line('', [['G', 0], ['D', 4]])] },
    {
      name: 'VERSE',
      lines: [line('x'.repeat(40), [['G', 0], ['D/F#', 20]]), line('y'.repeat(40), []), line('z'.repeat(40), [['Em', 0]])],
    },
  ],
};

describe('buildTimeline dan positionAt', () => {
  const tl = buildTimeline(song, S);

  it('jadwal lengkap dan indeks chord sama dengan chordOccurrences', () => {
    expect(tl.lines.map((l) => [l.startBeat, l.beats])).toEqual([[0, 8], [8, 8], [16, 8], [24, 8]]);
    expect(tl.chords.map((c) => [c.name, c.startBeat])).toEqual([['G', 0], ['D', 4], ['G', 8], ['D/F#', 12], ['Em', 24]]);
    expect(tl.chords.map((c) => c.index)).toEqual(chordOccurrences(song).map((o) => o.index));
    expect(tl.totalBeats).toBe(32);
  });

  it('hitungan masuk: belum ada baris atau chord', () => {
    expect(positionAt(tl, -2)).toMatchObject({ line: -1, chord: -1, next: 0, beatsToNext: 2, done: false });
  });

  it('di tengah baris: chord aktif, berikutnya, dan sisa ketukan', () => {
    expect(positionAt(tl, 10.5)).toMatchObject({ line: 1, chord: 2, next: 3, beatsToNext: 1.5 });
    expect(positionAt(tl, 10.5).lineProgress).toBeCloseTo(2.5 / 8);
  });

  it('baris lirik tanpa chord: chord sebelumnya tetap berbunyi', () => {
    expect(positionAt(tl, 18)).toMatchObject({ line: 2, chord: 3, next: 4, beatsToNext: 6 });
  });

  it('akhir lagu', () => {
    expect(positionAt(tl, 32)).toMatchObject({ chord: 4, next: -1, done: true });
  });

  it('lompat ke baris dan durasi', () => {
    expect(lineStartBeat(tl, 1, 2)).toBe(24);
    expect(durationSeconds(tl, 120)).toBe(16);
  });
});

describe('buildTimeline dengan durasi sesi ketuk', () => {
  it('chord memakai durasi ketukan; baris tanpa chord berbagi waktu chord terakhir', () => {
    const tl = buildTimeline(song, S, [4, 4, 6, 2, 8]);
    expect(tl.chords.map((c) => [c.name, c.startBeat])).toEqual([['G', 0], ['D', 4], ['G', 8], ['D/F#', 14], ['Em', 16]]);
    expect(tl.lines.map((l) => [l.startBeat, l.beats])).toEqual([[0, 8], [8, 7], [15, 1], [16, 8]]);
    expect(tl.totalBeats).toBe(24);
    expect(positionAt(tl, 15.5)).toMatchObject({ line: 2, chord: 3, next: 4, beatsToNext: 0.5 });
  });

  it('baris yang durasinya belum lengkap memakai jadwal kolom', () => {
    const tl = buildTimeline(song, S, [4, 4, 6, undefined, undefined]);
    expect(tl.lines.map((l) => [l.startBeat, l.beats])).toEqual([[0, 8], [8, 8], [16, 8], [24, 8]]);
    expect(tl.chords.map((c) => c.startBeat)).toEqual([0, 4, 8, 12, 24]);
  });

  it('indeks chord tetap sama dengan chordOccurrences', () => {
    const tl = buildTimeline(song, S, [4, 4, 6, 2, 8]);
    expect(tl.chords.map((c) => c.index)).toEqual(chordOccurrences(song).map((o) => o.index));
  });
});

describe('normalizePlay', () => {
  it('tempo satu desimal dan hasil sesi ketuk disimpan; sesi rusak dibuang', () => {
    const sync = { taps: [0, 3, 6], bpm: 80.4, beatsPerBar: 4 };
    expect(normalizePlay({ bpm: 80.44, sync })).toEqual({ ...DEFAULT_PLAY, bpm: 80.4, sync });
    expect(normalizePlay({ sync: { taps: [0], bpm: 80 } } as never)).toEqual(DEFAULT_PLAY);
  });

  it('data kosong atau rusak kembali ke bawaan, angka dijepit', () => {
    expect(normalizePlay(undefined)).toEqual(DEFAULT_PLAY);
    expect(normalizePlay({ bpm: 999, barsPerLine: Number.NaN, click: false })).toEqual({ ...DEFAULT_PLAY, bpm: 240, click: false });
  });
});
