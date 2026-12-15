/** Model lagu terstruktur hasil parser (PDF atau teks tempel). */
import { transposeChordName } from '../music/transpose';

export interface ChordPlacement {
  /** Nama chord seperti tertulis, mis. "Cmaj7". */
  name: string;
  /** Kolom karakter terhadap awal baris lirik (font monospace). */
  col: number;
}

export interface SongLine {
  /** Lirik baris ini; kosong untuk baris instrumental (chord saja). */
  lyric: string;
  chords: ChordPlacement[];
  /** Ada jeda bait (baris kosong) sebelum baris ini. */
  breakBefore: boolean;
}

export interface SongSection {
  /** Nama bagian seperti tertulis, mis. "VERSE 1"; kosong bila tanpa judul. */
  name: string;
  lines: SongLine[];
}

export interface Song {
  title: string;
  artist: string;
  sections: SongSection[];
  /** Catatan parser untuk pengguna (Bahasa Indonesia). */
  warnings: string[];
  /**
   * Capo yang dipakai lembar asli. Chord di `sections` SELALU nama bunyi asli:
   * lembar bercapo 2 bertuliskan "Em" disimpan sebagai "F#m". Kosong = 0.
   */
  sourceCapo?: number;
}

/**
 * Ubah capo lembar asli. Chord tertulis di lembar adalah bentuk relatif capo,
 * jadi semua chord digeser sebesar selisih capo agar tetap nama bunyi asli.
 */
export function withSourceCapo(song: Song, capo: number): Song {
  const delta = capo - (song.sourceCapo ?? 0);
  if (delta === 0) return song;
  return {
    ...song,
    sourceCapo: capo,
    sections: song.sections.map((s) => ({
      ...s,
      lines: s.lines.map((l) => ({
        ...l,
        chords: l.chords.map((c) => ({ ...c, name: transposeChordName(c.name, delta) ?? c.name })),
      })),
    })),
  };
}

/** Urutan chord seluruh lagu (dipakai optimizer dan latihan). */
export function chordSequence(song: Song): string[] {
  const out: string[] = [];
  for (const s of song.sections) {
    for (const l of s.lines) for (const c of l.chords) out.push(c.name);
  }
  return out;
}

export function uniqueChords(song: Song): string[] {
  return [...new Set(chordSequence(song))];
}

/** Satu kemunculan chord di lagu, untuk navigasi dan penanda chord aktif. */
export interface ChordOccurrence {
  /** Urutan global (0..n-1). */
  index: number;
  section: number;
  line: number;
  /** Indeks chord di dalam baris. */
  slot: number;
  name: string;
}

export function chordOccurrences(song: Song): ChordOccurrence[] {
  const out: ChordOccurrence[] = [];
  song.sections.forEach((s, si) =>
    s.lines.forEach((l, li) =>
      l.chords.forEach((c, ci) => out.push({ index: out.length, section: si, line: li, slot: ci, name: c.name })),
    ),
  );
  return out;
}
