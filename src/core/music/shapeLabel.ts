import { Note, Scale } from 'tonal';
import { mod12 } from './pitch';
import { transposeChordName } from './transpose';

/**
 * Nama chord yang ditampilkan saat memakai capo: nama BENTUK yang ditekan (relatif capo),
 * seperti lembar Ultimate Guitar. Model lagu tetap menyimpan nama bunyi asli;
 * contoh capo 2: bunyi F# -> bentuk E, bunyi C#m -> bentuk Bm.
 */
export function shapeLabel(name: string, capo: number): string {
  if (capo <= 0) return name;
  return transposeChordName(name, -capo) ?? name;
}

const ROOT_AND_REST = /^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/;
const MAJOR_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
/** Nada di luar tangga nada kunci C: ejaan yang lazim (Bb, Eb, Ab dipinjam; F#, C# sebagai dominan sekunder). */
const C_CHROMATIC: Record<number, string> = { 1: 'C#', 3: 'Eb', 6: 'F#', 8: 'Ab', 10: 'Bb' };

function rootPc(name: string): number | null {
  const m = ROOT_AND_REST.exec(name.trim());
  const c = m ? Note.chroma(m[1]!) : undefined;
  return typeof c === 'number' ? c : null;
}

/** Kunci mayor yang paling cocok dengan urutan chord (root diatonis terbanyak; seri: chord pertama). */
export function guessKey(names: readonly string[]): string {
  const roots = names.map(rootPc).filter((p): p is number => p !== null);
  let best: string = MAJOR_KEYS[0];
  let bestScore = -1;
  for (const key of MAJOR_KEYS) {
    const scale = new Set(Scale.get(`${key} major`).notes.map((n) => Note.chroma(n)));
    let score = roots.reduce((s, r) => s + (scale.has(r) ? 1 : 0), 0) * 4;
    if (roots[0] === Note.chroma(key)) score += 3;
    if (roots[roots.length - 1] === Note.chroma(key)) score += 2;
    if (score > bestScore) [best, bestScore] = [key, score];
  }
  return best;
}

/** Ejaan satu pitch class menurut kunci: nada tangga nada pakai ejaan tangga nada, sisanya ikut tanda kunci. */
function spell(pc: number, key: string): string {
  const inScale = Scale.get(`${key} major`).notes.find((n) => Note.chroma(n) === pc);
  // E#, B#, Cb, Fb dihindari: pemain gitar membaca F, C, B, E.
  if (inScale && !/^(E#|B#|Cb|Fb)$/.test(inScale)) return inScale;
  if (key === 'C') return C_CHROMATIC[pc] ?? Note.pitchClass(Note.fromMidi(60 + pc));
  const flats = key.includes('b') || key === 'F';
  return flats ? Note.pitchClass(Note.fromMidi(60 + pc)) : Note.pitchClass(Note.fromMidiSharps(60 + pc));
}

/** Tulis ulang root dan bass chord dengan ejaan kunci; kualitas chord tidak berubah. */
export function respell(name: string, key: string): string {
  const m = ROOT_AND_REST.exec(name.trim());
  if (!m) return name;
  const root = spell(mod12(Note.chroma(m[1]!)!), key);
  return m[3] === undefined ? root + m[2] : `${root}${m[2]}/${spell(mod12(Note.chroma(m[3])!), key)}`;
}

/**
 * Nama tampilan untuk setiap chord bunyi asli di lagu, dengan capo main `capo`.
 * Capo sama dengan capo lembar: persis nama di lembar. Selain itu nama digeser lalu dieja ulang
 * dengan satu kunci untuk seluruh lagu, agar tidak bercampur (mis. C# di samping Eb).
 */
export function displayNames(sequence: readonly string[], capo: number, sourceCapo: number): Map<string, string> {
  const shifted = sequence.map((n) => shapeLabel(n, capo));
  const out = new Map<string, string>();
  if (capo === sourceCapo) {
    sequence.forEach((n, i) => out.set(n, shifted[i]!));
    return out;
  }
  const key = guessKey(shifted);
  sequence.forEach((n, i) => out.set(n, respell(shifted[i]!, key)));
  return out;
}
