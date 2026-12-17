import { describe, expect, it } from 'vitest';
import type { Song, SongLine } from '../../src/core/parser';
import { normalizePlay } from '../../src/core/play/timeline';
import {
  chordBeats, fitTempo, normalizeTapSync, quantizeTaps, tapTargets,
} from '../../src/core/play/tapSync';

/** Waktu ketukan dari jumlah ketukan per chord pada tempo tertentu, dengan geseran opsional. */
function tapsFor(beats: number[], bpm: number, jitter: number[] = []): number[] {
  const out = [0];
  let b = 0;
  beats.forEach((k, i) => {
    b += k;
    out.push((b * 60) / bpm + (jitter[i] ?? 0));
  });
  return out;
}

// Geseran semu-acak yang tetap (tes deterministik), maksimal ±80 ms.
const JITTER = [0.06, -0.04, 0.08, -0.07, 0.02, -0.05, 0.07, -0.03, 0.05, -0.08, 0.01, 0.04, -0.06, 0.03, -0.02, 0.07];

describe('fitTempo', () => {
  it('terlalu sedikit ketukan atau waktu tidak naik: null', () => {
    expect(fitTempo([0, 1])).toBeNull();
    expect(fitTempo([0, 2, 2])).toBeNull();
  });

  it('pergantian tiap birama, ketukan rapi: tempo dan 4 ketukan per chord', () => {
    const fit = fitTempo(tapsFor([4, 4, 4, 4, 4, 4, 4, 4], 80))!;
    expect(fit.bpm).toBeCloseTo(80, 0);
    expect(fit.beatsPerBar).toBe(4);
    expect(fit.positions).toEqual([0, 4, 8, 12, 16, 20, 24, 28, 32]);
    expect(fit.error).toBeLessThan(0.01);
  });

  it('ketukan pemula meleset sampai 80 ms: jumlah ketukan tetap benar', () => {
    const beats = [4, 4, 2, 2, 4, 8, 4, 4, 2, 2, 4, 4, 4, 8, 4, 4];
    const fit = fitTempo(tapsFor(beats, 96, JITTER))!;
    expect(Math.abs(fit.bpm - 96)).toBeLessThan(1);
    const got = fit.positions.slice(1).map((p, i) => p - fit.positions[i]!);
    expect(got).toEqual(beats);
  });

  it('tempo cepat tidak terbaca setengahnya', () => {
    const fit = fitTempo(tapsFor([4, 4, 4, 2, 2, 4, 4, 4], 132, JITTER))!;
    expect(Math.abs(fit.bpm - 132)).toBeLessThan(1.5);
  });

  it('tempo pelan tidak terbaca dua kalinya', () => {
    const fit = fitTempo(tapsFor([4, 4, 4, 4, 2, 2, 4, 4], 66, JITTER))!;
    expect(Math.abs(fit.bpm - 66)).toBeLessThan(1);
  });

  it('lagu 3/4 (birama dari pengaturan): pergantian tiap 3 atau 6 ketukan', () => {
    const fit = fitTempo(tapsFor([6, 6, 3, 3, 6, 6, 3, 3, 6], 90, JITTER), 3)!;
    expect(fit.beatsPerBar).toBe(3);
    expect(Math.abs(fit.bpm - 90)).toBeLessThan(1);
  });

  it('meleset tidak menumpuk: lagu panjang tetap sinkron di akhir', () => {
    const beats = Array.from({ length: 60 }, (_, i) => (i % 5 === 4 ? 2 : 4));
    const jit = beats.map((_, i) => JITTER[i % JITTER.length]!);
    const fit = fitTempo(tapsFor(beats, 104, jit))!;
    expect(fit.positions.at(-1)).toBe(beats.reduce((a, b) => a + b, 0));
  });

  it('sapuan 60-160 BPM: tempo benar atau dobel/setengah (waktu chord tetap tepat), tidak pernah x1,5', () => {
    const pats = [[4, 4, 4, 4, 4, 4, 4, 4], [4, 4, 2, 2, 4, 4, 8, 4], [8, 8, 8, 8, 4, 4, 8], [2, 2, 2, 2, 4, 4, 2, 2, 4, 4]];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const bad: string[] = [];
    for (let bpm = 60; bpm <= 160; bpm += 4)
      for (const p of pats)
        for (const jit of [0.03, 0.06, 0.1]) {
          const fit = fitTempo(tapsFor(p, bpm, p.map(() => (rnd() * 2 - 1) * jit)))!;
          const r = fit.bpm / bpm;
          const scale = [0.5, 1, 2].find((x) => Math.abs(r - x) < 0.02);
          const got = fit.positions.slice(1).map((q, i) => q - fit.positions[i]!);
          if (!scale || got.some((k, i) => k !== p[i]! * scale)) bad.push(`${bpm} ${jit} [${p}] -> ${fit.bpm}`);
        }
    expect(bad).toEqual([]);
  });

  it('hasil deterministik', () => {
    const t = tapsFor([4, 2, 2, 4, 4, 8], 110, JITTER);
    expect(fitTempo(t)).toEqual(fitTempo(t));
  });
});

describe('quantizeTaps', () => {
  it('posisi selalu naik walau dua ketukan sangat rapat', () => {
    expect(quantizeTaps([0, 0.1, 0.2, 3], 60)).toEqual([0, 1, 2, 3]);
  });

  it('tempo dua kali: posisi dua kali', () => {
    const t = tapsFor([4, 4, 2], 80);
    expect(quantizeTaps(t, 160)).toEqual([0, 8, 16, 20]);
  });
});

const line = (lyric: string, chords: string[]): SongLine => ({
  lyric,
  chords: chords.map((name, i) => ({ name, col: i * 6 })),
  breakBefore: false,
});

const song: Song = {
  title: 'Uji',
  artist: '',
  warnings: [],
  sections: [
    { name: 'VERSE 1', lines: [line('aaa', ['G', 'G', 'D']), line('bbb', ['Em', 'C'])] },
    { name: 'CHORUS', lines: [line('ccc', ['C', 'D']), line('ddd', []), line('eee', ['G'])] },
    { name: 'VERSE 2', lines: [line('fff', ['G', 'G', 'D']), line('ggg', ['Em', 'C'])] },
    { name: 'CHORUS', lines: [line('hhh', ['C', 'D']), line('iii', []), line('jjj', ['G'])] },
  ],
};

describe('tapTargets', () => {
  it('chord berurutan yang sama digabung, juga lintas baris dan bagian', () => {
    expect(tapTargets(song).map((t) => [t.name, t.start, t.count])).toEqual([
      ['G', 0, 2], ['D', 2, 1], ['Em', 3, 1], ['C', 4, 2], ['D', 6, 1], ['G', 7, 3],
      ['D', 10, 1], ['Em', 11, 1], ['C', 12, 2], ['D', 14, 1], ['G', 15, 1],
    ]);
  });
});

describe('chordBeats', () => {
  const at80 = (beats: number[]) => ({ taps: tapsFor(beats, 80), bpm: 80, beatsPerBar: 4 });

  it('tanpa sesi ketuk: semua belum diketahui', () => {
    const r = chordBeats(song, undefined);
    expect(r.beats.every((b) => b === undefined)).toBe(true);
    expect(r).toMatchObject({ tapped: 0, reused: 0 });
  });

  it('target gabungan dibagi rata; target terakhir tanpa ketukan akhir belum diketahui', () => {
    // Ketuk G(8) D(4) Em(4) C(8) D(4), lalu ketukan awal G gabungan tanpa akhirnya.
    const r = chordBeats(song, at80([8, 4, 4, 8, 4]));
    expect(r.beats.slice(0, 8)).toEqual([4, 4, 4, 4, 4, 4, 4, undefined]);
    expect(r.tapped).toBe(7);
  });

  it('bagian berulang memakai durasi bagian yang sudah lengkap', () => {
    // Ketuk sampai akhir Chorus pertama: G gabungan (Chorus G + Verse 2 G G) diketuk 12 ketukan.
    const r = chordBeats(song, at80([8, 4, 4, 8, 4, 12, 4, 4]));
    // Verse 1 lengkap; Verse 2 sebagian langsung dari ketukan (G G D Em), sisa C dari Verse 1.
    expect(r.beats.slice(0, 5)).toEqual([4, 4, 4, 4, 4]);
    expect(r.beats.slice(8, 13)).toEqual([4, 4, 4, 4, 4]);
    // Chorus 2 (C D G) memakai Chorus 1.
    expect(r.beats.slice(13)).toEqual(r.beats.slice(5, 8));
    expect(r.reused).toBeGreaterThan(0);
    expect(r.beats.every((b) => b !== undefined)).toBe(true);
  });

  it('jumlah ketukan per chord minimal satu walau target gabungan pendek', () => {
    const r = chordBeats(song, at80([1, 4]));
    expect(r.beats.slice(0, 3)).toEqual([1, 1, 4]);
  });
});

describe('normalizeTapSync', () => {
  it('menerima data valid, menolak yang rusak', () => {
    expect(normalizeTapSync({ taps: [0, 1.5, 3], bpm: 80, beatsPerBar: 4 })).toEqual({ taps: [0, 1.5, 3], bpm: 80, beatsPerBar: 4 });
    expect(normalizeTapSync(undefined)).toBeUndefined();
    expect(normalizeTapSync({ taps: [0, 2, 1], bpm: 80 })).toBeUndefined();
    expect(normalizeTapSync({ taps: [1, 2], bpm: 80 })).toBeUndefined();
    expect(normalizeTapSync({ taps: [0, 2], bpm: Number.NaN })).toBeUndefined();
  });

  it('data valid dikembalikan sebagai objek yang sama (jadwal Mode Main tidak dianggap berubah saat tempo diubah)', () => {
    const sync = { taps: [0, 1.5, 3], bpm: 80, beatsPerBar: 4 };
    expect(normalizeTapSync(sync)).toBe(sync);
    const play = normalizePlay({ bpm: 90, sync });
    expect(normalizePlay({ ...play, bpm: 95 }).sync).toBe(play.sync);
  });
});
