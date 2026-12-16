/**
 * Jadwal mode Main: kapan setiap baris dan chord berbunyi, dalam ketukan.
 *
 * PDF tidak memuat ritme, jadi jadwal memakai asumsi yang bisa diatur:
 * - satu baris lirik = `barsPerLine` birama;
 * - chord di dalam baris ditempatkan menurut kolomnya, dibulatkan ke bawah
 *   ke ketukan (chord jatuh sebelum suku katanya dinyanyikan);
 * - baris instrumental (chord tanpa lirik) memberi satu birama per chord.
 *
 * Bila pengguna sudah menjalankan sesi ketuk (tapSync.ts), chord yang
 * durasinya diketahui memakai durasi itu; asumsi di atas hanya cadangan untuk
 * bagian yang belum diketuk.
 */
import type { Song, SongLine } from '../parser/song';
import { normalizeTapSync, type TapSync } from './tapSync';

export interface PlaySettings {
  bpm: number;
  beatsPerBar: number;
  barsPerLine: number;
  /** Hitungan masuk satu birama sebelum lagu mulai. */
  countIn: boolean;
  /** Bunyi klik metronom. */
  click: boolean;
  /** Hasil sesi ketuk; tidak ada = jadwal dari kolom dan birama per baris. */
  sync?: TapSync;
}

export const DEFAULT_PLAY: PlaySettings = { bpm: 80, beatsPerBar: 4, barsPerLine: 2, countIn: true, click: true };

export const BPM_MIN = 30;
export const BPM_MAX = 240;

export interface TimedLine {
  section: number;
  line: number;
  startBeat: number;
  beats: number;
}

export interface TimedChord {
  /** Indeks global kemunculan (sama dengan chordOccurrences). */
  index: number;
  name: string;
  section: number;
  line: number;
  startBeat: number;
}

export interface Timeline {
  lines: TimedLine[];
  chords: TimedChord[];
  totalBeats: number;
}

function roundUpToBar(beats: number, beatsPerBar: number): number {
  return Math.ceil(beats / beatsPerBar) * beatsPerBar;
}

/** Ketukan awal tiap chord relatif awal baris, dan panjang baris. */
export function placeLine(line: SongLine, s: Pick<PlaySettings, 'beatsPerBar' | 'barsPerLine'>): { starts: number[]; beats: number } {
  const bar = Math.max(1, Math.round(s.beatsPerBar));
  const n = line.chords.length;
  if (!line.lyric.trim()) {
    if (n === 0) return { starts: [], beats: 0 };
    return { starts: line.chords.map((_, i) => i * bar), beats: n * bar };
  }
  const lineBeats = Math.max(1, Math.round(s.barsPerLine)) * bar;
  const width = Math.max(line.lyric.length, ...line.chords.map((c) => c.col + c.name.length), 1);
  const starts: number[] = [];
  for (const c of line.chords) {
    const raw = Math.floor((c.col / width) * lineBeats);
    const prev = starts.length ? starts[starts.length - 1]! : -1;
    starts.push(Math.max(raw, prev + 1));
  }
  const last = starts.length ? starts[starts.length - 1]! + 1 : 0;
  return { starts, beats: roundUpToBar(Math.max(lineBeats, last), bar) };
}

/**
 * Susun jadwal lagu. `chordBeats` (opsional, per kemunculan chord) berisi
 * durasi dari sesi ketuk; undefined = pakai asumsi kolom/birama.
 *
 * Baris chord yang semua chordnya punya durasi menjadi satu blok bersama baris
 * lirik tanpa chord sesudahnya (chord terakhir masih berbunyi di sana): waktu
 * chord terakhir dibagi rata antara baris itu dan baris-baris sesudahnya.
 */
export function buildTimeline(
  song: Song,
  s: Pick<PlaySettings, 'beatsPerBar' | 'barsPerLine'>,
  chordBeats?: readonly (number | undefined)[],
): Timeline {
  const flat: { si: number; li: number; l: SongLine; occ: number }[] = [];
  let occ = 0;
  song.sections.forEach((sec, si) =>
    sec.lines.forEach((l, li) => {
      flat.push({ si, li, l, occ });
      occ += l.chords.length;
    }),
  );

  const lines: TimedLine[] = [];
  const chords: TimedChord[] = [];
  let beat = 0;
  for (let i = 0; i < flat.length; i++) {
    const { si, li, l, occ: o } = flat[i]!;
    const durs = l.chords.map((_, k) => chordBeats?.[o + k]);
    if (l.chords.length > 0 && durs.every((d): d is number => d !== undefined && d > 0)) {
      // Baris lirik tanpa chord yang ikut blok ini; baris kosong dilewati.
      const tail: number[] = [];
      let j = i + 1;
      for (; j < flat.length && flat[j]!.l.chords.length === 0; j++) if (flat[j]!.l.lyric.trim()) tail.push(j);
      let at = beat;
      l.chords.forEach((c, k) => {
        chords.push({ index: chords.length, name: c.name, section: si, line: li, startBeat: at });
        if (k < l.chords.length - 1) at += durs[k]!;
      });
      const share = durs[durs.length - 1]! / (tail.length + 1);
      lines.push({ section: si, line: li, startBeat: beat, beats: at + share - beat });
      at += share;
      for (const t of tail) {
        lines.push({ section: flat[t]!.si, line: flat[t]!.li, startBeat: at, beats: share });
        at += share;
      }
      beat = at;
      i = j - 1;
      continue;
    }
    const { starts, beats } = placeLine(l, s);
    if (beats === 0) continue;
    lines.push({ section: si, line: li, startBeat: beat, beats });
    l.chords.forEach((c, ci) =>
      chords.push({ index: chords.length, name: c.name, section: si, line: li, startBeat: beat + starts[ci]! }),
    );
    beat += beats;
  }
  return { lines, chords, totalBeats: beat };
}

/** Indeks terakhir dengan startBeat <= beat, atau -1. */
function lastStarted<T extends { startBeat: number }>(list: readonly T[], beat: number): number {
  let lo = 0;
  let hi = list.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]!.startBeat <= beat) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

export interface PlayPosition {
  /** Baris yang sedang berjalan (indeks di timeline.lines); -1 sebelum mulai. */
  line: number;
  /** 0..1 di dalam baris aktif. */
  lineProgress: number;
  /** Chord yang sedang berbunyi (indeks global); -1 bila belum ada. */
  chord: number;
  /** Chord berikutnya (indeks global); -1 bila tidak ada. */
  next: number;
  /** Ketukan tersisa sampai chord berikutnya. */
  beatsToNext: number;
  done: boolean;
}

/** Posisi pada ketukan lagu (boleh pecahan; negatif = hitungan masuk). */
export function positionAt(tl: Timeline, beat: number): PlayPosition {
  const done = beat >= tl.totalBeats;
  const li = lastStarted(tl.lines, beat);
  const line = tl.lines[li];
  const lineProgress = line ? Math.min(1, Math.max(0, (beat - line.startBeat) / line.beats)) : 0;
  const ci = lastStarted(tl.chords, beat);
  const nextChord = tl.chords[ci + 1];
  return {
    line: li,
    lineProgress,
    chord: ci,
    next: nextChord ? nextChord.index : -1,
    beatsToNext: nextChord ? nextChord.startBeat - beat : 0,
    done,
  };
}

/** Ketukan awal baris (section, line) — untuk lompat ke baris yang diklik. */
export function lineStartBeat(tl: Timeline, section: number, line: number): number {
  return tl.lines.find((l) => l.section === section && l.line === line)?.startBeat ?? 0;
}

/** Durasi lagu (detik) pada tempo tertentu. */
export function durationSeconds(tl: Timeline, bpm: number): number {
  return bpm > 0 ? (tl.totalBeats * 60) / bpm : 0;
}

/** Validasi pengaturan dari penyimpanan (data lama/rusak dikembalikan ke bawaan). Tempo boleh satu desimal (hasil sesi ketuk). */
export function normalizePlay(p: Partial<PlaySettings> | undefined): PlaySettings {
  const n = (v: unknown, d: number, lo: number, hi: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;
  const bpm = typeof p?.bpm === 'number' && Number.isFinite(p.bpm)
    ? Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(p.bpm * 10) / 10))
    : DEFAULT_PLAY.bpm;
  const sync = normalizeTapSync(p?.sync);
  return {
    bpm,
    beatsPerBar: n(p?.beatsPerBar, DEFAULT_PLAY.beatsPerBar, 2, 7),
    barsPerLine: n(p?.barsPerLine, DEFAULT_PLAY.barsPerLine, 1, 8),
    countIn: typeof p?.countIn === 'boolean' ? p.countIn : DEFAULT_PLAY.countIn,
    click: typeof p?.click === 'boolean' ? p.click : DEFAULT_PLAY.click,
    ...(sync ? { sync } : {}),
  };
}
