/**
 * Nada dan tuning gitar. Senar diberi indeks 0..5 dari senar terendah (E rendah)
 * ke tertinggi (e tinggi). Fret selalu relatif terhadap capo.
 */

/** Pitch class tuning standar E A D G B e (C = 0). */
export const STANDARD_TUNING: readonly number[] = [4, 9, 2, 7, 11, 4];

/** Nomor MIDI senar lepas tuning standar, untuk mencari nada terendah. */
export const STANDARD_TUNING_MIDI: readonly number[] = [40, 45, 50, 55, 59, 64];

export const STRING_COUNT = 6;

/** Nama senar untuk pengguna (senar 6 = E rendah, senar 1 = e tinggi). */
export function stringNumber(index: number): number {
  return STRING_COUNT - index;
}

const PC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export function pcName(pc: number): string {
  return PC_NAMES[mod12(pc)]!;
}

export function mod12(n: number): number {
  return ((n % 12) + 12) % 12;
}

/** Fret: angka >= 0 (0 = senar lepas), null = senar mati. */
export type Fret = number | null;

export interface SoundingNote {
  string: number;
  midi: number;
  pc: number;
}

/** Nada yang berbunyi dari 6 fret (relatif capo) dan capo. */
export function soundingNotes(frets: readonly Fret[], capo = 0): SoundingNote[] {
  const out: SoundingNote[] = [];
  frets.forEach((f, s) => {
    if (f === null) return;
    const midi = STANDARD_TUNING_MIDI[s]! + capo + f;
    out.push({ string: s, midi, pc: mod12(midi) });
  });
  return out;
}

/** "x32010" -> [null,3,2,0,1,0]. Hanya untuk fret 0..9 per karakter. */
export function parseFrets(s: string): Fret[] {
  if (s.length !== STRING_COUNT) throw new Error(`Bentuk harus 6 karakter: ${s}`);
  return [...s].map((c) => (c === 'x' || c === 'X' ? null : Number.parseInt(c, 10)));
}

/** [null,3,2,0,1,0] -> "x32010"; fret >= 10 ditulis dalam kurung, mis. "(10)". */
export function formatFrets(frets: readonly Fret[]): string {
  return frets.map((f) => (f === null ? 'x' : f >= 10 ? `(${f})` : String(f))).join('');
}
