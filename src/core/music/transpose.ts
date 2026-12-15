import { Note } from 'tonal';
import { mod12 } from './pitch';

const ROOT_AND_REST = /^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/;

/** Interval naik untuk tiap jumlah semitone (0-11). */
const INTERVALS = ['1P', '2m', '2M', '3m', '3M', '4P', '4A', '5P', '6m', '6M', '7m', '7M'] as const;

/**
 * Geser nama chord sejumlah semitone, mis. ("Em7", 2) -> "F#m7", ("D/F#", 2) -> "E/G#".
 * Root dan bass digeser dengan interval yang sama sehingga ejaannya tetap serasi;
 * aksidental ganda/aneh (E#, Cb, F##) disederhanakan. Kualitas chord tidak diubah.
 * Mengembalikan null bila nama tidak bisa dibaca.
 */
export function transposeChordName(name: string, semitones: number): string | null {
  const m = ROOT_AND_REST.exec(name.trim());
  if (!m) return null;
  const interval = INTERVALS[mod12(semitones)]!;
  const shift = (n: string) => {
    const out = Note.simplify(Note.transpose(n, interval));
    return out && /^[A-G](#|b)?$/.test(out) ? out : null;
  };
  const root = shift(m[1]!);
  if (root === null) return null;
  if (m[3] === undefined) return root + m[2];
  const bass = shift(m[3]);
  return bass === null ? null : `${root}${m[2]}/${bass}`;
}
