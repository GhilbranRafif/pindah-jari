import { Chord, Note } from 'tonal';
import { mod12 } from './pitch';

/** Chord yang sudah dipahami: semua dalam pitch class (C = 0). */
export interface ChordSpec {
  /** Nama seperti ditulis. */
  name: string;
  tonic: number;
  /** Nada bass (root, atau nada setelah "/" pada slash chord). */
  bass: number;
  /** Semua nada chord (termasuk bass slash chord). */
  pcs: ReadonlySet<number>;
  /** Nada yang wajib berbunyi. */
  required: ReadonlySet<number>;
  /** Kunci pembanding yang tidak bergantung ejaan: tonic|interval|bass. */
  signature: string;
}

/**
 * Tata bahasa ketat nama chord gaya Ultimate Guitar. Dipakai bersama tonal agar
 * kata biasa yang kebetulan lolos tonal tidak dianggap chord.
 */
const CHORD_TOKEN =
  /^[A-G](#|b)?(maj|Maj|min|m|M|dim|aug|sus|add|\+|-|°|ø|6\/9|\d|b|#|\(|\))*(\/[A-G](#|b)?)?$/;

export function parseChord(name: string): ChordSpec | null {
  const trimmed = name.trim();
  if (!CHORD_TOKEN.test(trimmed)) return null;
  // "6/9" (G6/9, Gm6/9) umum di lembar chord; tonal hanya kenal ejaan "69" untuk versi minor.
  const c = Chord.get(trimmed.replace('6/9', '69'));
  if (c.empty || !c.tonic) return null;
  const tonic = Note.chroma(c.tonic);
  if (tonic === undefined || Number.isNaN(tonic)) return null;
  const pcs = new Set<number>();
  for (const n of c.notes) {
    const pc = Note.chroma(n);
    if (pc === undefined || Number.isNaN(pc)) return null;
    pcs.add(pc);
  }
  let bass = tonic;
  if (c.bass) {
    const b = Note.chroma(c.bass);
    if (b === undefined || Number.isNaN(b)) return null;
    bass = b;
    pcs.add(b);
  }

  const rel = new Set([...pcs].map((p) => mod12(p - tonic)));
  const required = new Set(pcs);
  // Kuint sempurna boleh hilang bila chord punya septim (7, maj7, 9, 11, 13).
  const hasSeventh = rel.has(10) || rel.has(11);
  const fifth = mod12(tonic + 7);
  if (hasSeventh && fifth !== bass) required.delete(fifth);

  const signature = `${tonic}|${[...rel].sort((a, b) => a - b).join(',')}|${bass}`;
  return { name: trimmed, tonic, bass, pcs, required, signature };
}

/** Apakah dua nama chord berbunyi sama persis (mis. "C#m" dan "Dbm"). */
export function sameChord(a: string, b: string): boolean {
  const x = parseChord(a);
  const y = parseChord(b);
  return !!x && !!y && x.signature === y.signature;
}
