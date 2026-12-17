/**
 * Sesi ketuk: pengguna mengetuk satu tombol setiap kali lagu berganti chord.
 * Dari waktu ketukan itu dicari tempo dan jumlah ketukan tiap chord.
 *
 * - Chord berurutan yang sama (G G) digabung jadi satu target ketuk, karena
 *   pergantiannya tidak terdengar; durasinya dibagi rata.
 * - Tempo dicari dengan mencoba semua BPM (langkah 0,1) dan menilai: seberapa
 *   pas posisi ketukan di kisi ketukan, seberapa sering pergantian jatuh di
 *   awal birama (atau setengah birama), dan tempo yang wajar (sekitar 100 BPM). Posisi dibulatkan
 *   dari waktu kumulatif, bukan per jarak, agar meleset kecil tidak menumpuk.
 * - Bagian lagu yang belum diketuk tetapi chordnya sama persis dengan bagian
 *   yang sudah diketuk (Chorus 2, Verse 2) memakai durasi yang sama.
 */
import { chordOccurrences, type Song } from '../parser/song';

export interface TapSync {
  /** Waktu ketukan dalam detik sejak ketukan pertama (taps[0] = 0). */
  taps: number[];
  /** Tempo yang dipakai untuk membulatkan ketukan (hasil temuan, atau x2 / ÷2). */
  bpm: number;
  beatsPerBar: number;
}

export interface TempoFit {
  bpm: number;
  beatsPerBar: number;
  /** Posisi tiap ketukan dalam ketukan lagu (positions[0] = 0). */
  positions: number[];
  /** Simpangan rata-rata ketukan dari kisi, sebagai pecahan satu ketukan. */
  error: number;
}

export const TAP_BPM_MIN = 50;
export const TAP_BPM_MAX = 200;
/** Ketukan minimum agar tempo bisa dicari (dua jarak). */
export const MIN_TAPS = 3;

/** Bulatkan waktu ketukan ke kisi tempo; posisi selalu naik minimal satu. */
export function quantizeTaps(taps: readonly number[], bpm: number): number[] {
  const beat = 60 / bpm;
  const out: number[] = [];
  for (const t of taps) {
    const raw = Math.round((t - taps[0]!) / beat);
    out.push(out.length === 0 ? 0 : Math.max(raw, out[out.length - 1]! + 1));
  }
  return out;
}

function gridError(taps: readonly number[], pos: readonly number[], beat: number): number {
  let sum = 0;
  for (let i = 1; i < taps.length; i++) {
    const d = taps[i]! - taps[0]! - pos[i]! * beat;
    sum += d * d;
  }
  return Math.sqrt(sum / Math.max(1, taps.length - 1)) / beat;
}

/**
 * 0 = semua pergantian di awal birama. Chord setengah birama (2 dari 4) umum,
 * jadi dihitung seperempat; panjang lain (3, 6, 10) dihitung penuh.
 */
function barPenalty(pos: readonly number[], bar: number): number {
  let p = 0;
  for (let i = 1; i < pos.length; i++) {
    const k = pos[i]! - pos[i - 1]!;
    if (k % bar === 0) continue;
    p += k * 2 === bar ? 0.25 : 1;
  }
  return p / Math.max(1, pos.length - 1);
}

function score(err: number, bars: number, bpm: number): number {
  return err * 4 + bars + Math.abs(Math.log(bpm / 100)) * 0.8;
}

/**
 * Cari tempo dari waktu ketukan (detik, naik). null bila ketukan terlalu sedikit.
 * Ketukan per birama tidak ditebak: pola 6-6-3-3 pada 90 BPM sama persis dengan
 * 4-4-2-2 pada 60 BPM, jadi birama diambil dari pengaturan pengguna.
 */
export function fitTempo(taps: readonly number[], beatsPerBar = 4): TempoFit | null {
  if (taps.length < MIN_TAPS) return null;
  for (let i = 1; i < taps.length; i++) if (!(taps[i]! > taps[i - 1]!)) return null;

  const bar = Math.max(2, Math.round(beatsPerBar));
  let best: { s: number; bpm: number } | null = null;
  for (let tenth = TAP_BPM_MIN * 10; tenth <= TAP_BPM_MAX * 10; tenth++) {
    const bpm = tenth / 10;
    const pos = quantizeTaps(taps, bpm);
    const s = score(gridError(taps, pos, 60 / bpm), barPenalty(pos, bar), bpm);
    if (!best || s < best.s - 1e-9) best = { s, bpm };
  }
  let bpm = best!.bpm;
  // Haluskan: kuadrat terkecil waktu = posisi x durasi ketukan.
  for (let it = 0; it < 3; it++) {
    const pos = quantizeTaps(taps, bpm);
    let num = 0;
    let den = 0;
    for (let i = 1; i < taps.length; i++) {
      num += pos[i]! * (taps[i]! - taps[0]!);
      den += pos[i]! * pos[i]!;
    }
    if (den > 0 && num > 0) bpm = Math.round((60 / (num / den)) * 10) / 10;
  }
  const positions = quantizeTaps(taps, bpm);
  return { bpm, beatsPerBar: bar, positions, error: gridError(taps, positions, 60 / bpm) };
}

/** Satu target ketuk: kemunculan chord berurutan dengan nama sama. */
export interface TapTarget {
  /** Indeks kemunculan pertama (sama dengan chordOccurrences). */
  start: number;
  count: number;
  name: string;
}

export function tapTargets(song: Song): TapTarget[] {
  const out: TapTarget[] = [];
  for (const o of chordOccurrences(song)) {
    const last = out[out.length - 1];
    if (last && last.name === o.name) last.count++;
    else out.push({ start: o.index, count: 1, name: o.name });
  }
  return out;
}

/** Bagi `total` ketukan ke `n` chord: bilangan bulat, masing-masing minimal 1. */
function split(total: number, n: number): number[] {
  const out: number[] = [];
  let prev = 0;
  for (let j = 1; j <= n; j++) {
    const at = Math.max(prev + 1, Math.round((j * total) / n));
    out.push(at - prev);
    prev = at;
  }
  return out;
}

export interface ChordBeats {
  /** Ketukan tiap kemunculan chord; undefined = belum diketahui (pakai jadwal baris). */
  beats: (number | undefined)[];
  /** Jumlah kemunculan yang durasinya langsung dari ketukan. */
  tapped: number;
  /** Jumlah kemunculan yang memakai hasil bagian berulang. */
  reused: number;
}

/** Durasi tiap kemunculan chord dari hasil sesi ketuk. */
export function chordBeats(song: Song, sync: TapSync | undefined): ChordBeats {
  const occ = chordOccurrences(song);
  const beats: (number | undefined)[] = occ.map(() => undefined);
  if (!sync || sync.taps.length < 2) return { beats, tapped: 0, reused: 0 };

  const targets = tapTargets(song);
  const pos = quantizeTaps(sync.taps, sync.bpm);
  let tapped = 0;
  for (let j = 0; j + 1 < pos.length && j < targets.length; j++) {
    const t = targets[j]!;
    split(pos[j + 1]! - pos[j]!, t.count).forEach((b, k) => {
      beats[t.start + k] = b;
      tapped++;
    });
  }

  // Bagian berulang: chord per baris sama persis dengan bagian yang sudah lengkap.
  const ranges: { sig: string; from: number; to: number }[] = [];
  let at = 0;
  for (const s of song.sections) {
    const n = s.lines.reduce((a, l) => a + l.chords.length, 0);
    const sig = JSON.stringify(s.lines.filter((l) => l.chords.length).map((l) => l.chords.map((c) => c.name)));
    if (n > 0) ranges.push({ sig, from: at, to: at + n });
    at += n;
  }
  const known = (r: { from: number; to: number }) => beats.slice(r.from, r.to).every((b) => b !== undefined);
  let reused = 0;
  for (const r of ranges) {
    if (known(r)) continue;
    const src = ranges.find((q) => q.sig === r.sig && q !== r && known(q));
    if (!src) continue;
    for (let k = 0; k < r.to - r.from; k++) {
      if (beats[r.from + k] === undefined) {
        beats[r.from + k] = beats[src.from + k];
        reused++;
      }
    }
  }
  return { beats, tapped, reused };
}

/** Validasi data sesi ketuk dari penyimpanan; data rusak dibuang. */
export function normalizeTapSync(v: unknown): TapSync | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Partial<TapSync>;
  const ok = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  if (!Array.isArray(o.taps) || o.taps.length < 2 || !o.taps.every(ok)) return undefined;
  if (o.taps[0] !== 0 || o.taps.some((t, i) => i > 0 && !(t > o.taps![i - 1]!))) return undefined;
  if (!ok(o.bpm) || o.bpm < 20 || o.bpm > 400) return undefined;
  const bar = ok(o.beatsPerBar) ? Math.min(7, Math.max(2, Math.round(o.beatsPerBar))) : 4;
  // Data yang sudah valid dikembalikan apa adanya: objek baru tiap render membuat
  // jadwal Mode Main dianggap berubah dan pemutaran berhenti saat tempo diubah.
  if (bar === o.beatsPerBar && Object.keys(o).length === 3) return o as TapSync;
  return { taps: [...o.taps], bpm: o.bpm, beatsPerBar: bar };
}
