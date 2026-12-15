/**
 * Slash chord turunan: bentuk chord dasar yang SUDAH terverifikasi diberi nada
 * bass di senar 6, 5, atau 4 (senar di bawahnya dimatikan), dengan jari yang
 * masih bebas, jempol, atau perpanjangan barre. Setiap hasil divalidasi penuh
 * (nada + penjarian) seperti bentuk template; yang gagal tidak dipakai.
 * Tidak ada bentuk yang ditebak: kalau tidak ada turunan yang lolos, chord tetap
 * "belum ada bentuk terverifikasi".
 */
import type { ChordSpec } from '../music/chordName';
import { formatFrets, mod12, pcName, STANDARD_TUNING, type Fret } from '../music/pitch';
import { MAX_ABSOLUTE_FRET } from './generate';
import type { Finger, Shape, Voicing } from './types';
import { validateShape } from './validate';

/** Senar yang boleh memegang bass: 0 = senar 6, 1 = senar 5, 2 = senar 4. */
const BASS_STRINGS = [0, 1, 2] as const;
/** Urutan coba jari: jari biasa dulu, jempol terakhir. */
const FINGER_ORDER: readonly Finger[] = [1, 2, 3, 4, 'T'];

function handPos(frets: readonly Fret[]): number {
  const pressed = frets.filter((f): f is number => f !== null && f > 0);
  return pressed.length ? Math.min(...pressed) : 0;
}

/** Fret pada senar s yang membunyikan pitch class `pc` (relatif capo), dalam batas papan. */
function fretsFor(s: number, pc: number, capo: number): number[] {
  const f = mod12(pc - STANDARD_TUNING[s]! - capo);
  return [f, f + 12].filter((x) => x + capo <= MAX_ABSOLUTE_FRET);
}

/** Kosongkan senar 0..s; barre yang tertimpa dipendekkan (atau dilepas bila tinggal satu senar). */
function clearUpTo(v: Shape, s: number): Shape {
  const frets = v.frets.map((f, i) => (i <= s ? null : f));
  const fingers = v.fingers.map((x, i) => (i <= s ? null : x));
  let barre = v.barre;
  if (barre && barre.from <= s) barre = s + 1 >= barre.to ? null : { ...barre, from: s + 1 };
  return { frets, fingers, barre };
}

/** Calon penjarian untuk bass di senar s fret f, urutan tetap. */
function placements(rest: Shape, s: number, f: number): Shape[] {
  const frets = rest.frets.map((x, i) => (i === s ? f : x));
  if (f === 0) return [{ frets, fingers: rest.fingers, barre: rest.barre }];
  const out: Shape[] = [];
  const b = rest.barre;
  // Perpanjang barre ke senar bass bila fretnya sama; senar di antaranya diperiksa validator.
  if (b && f === b.fret && s < b.from) {
    out.push({ frets, fingers: rest.fingers.map((x, i) => (i === s ? b.finger : x)), barre: { ...b, from: s } });
  }
  const used = new Set(rest.fingers.filter((x): x is Finger => x !== null));
  const others = rest.frets.filter((x): x is number => x !== null && x > 0);
  // Jempol hanya di senar 6 dan dekat posisi tangan (melingkar dari belakang leher).
  const thumbOk = s === 0 && (others.length === 0 || f <= Math.min(...others) + 1);
  for (const finger of FINGER_ORDER) {
    if (used.has(finger) || (finger === 'T' && !thumbOk)) continue;
    out.push({ frets, fingers: rest.fingers.map((x, i) => (i === s ? finger : x)), barre: rest.barre });
  }
  return out;
}

/**
 * Turunkan bentuk slash chord `spec` (mis. F/C#) dari bentuk terverifikasi chord
 * dasarnya (mis. F). Hasil deterministik, tanpa duplikat nada, semuanya lolos validasi.
 */
export function deriveSlashVoicings(base: readonly Voicing[], spec: ChordSpec, capo: number): Voicing[] {
  const out: Voicing[] = [];
  const seen = new Set<string>();
  for (const v of base) {
    for (const s of BASS_STRINGS) {
      // Senar 0..s dikosongkan, jadi bass selalu senar terendah yang berbunyi;
      // validator memastikan nada wajib yang tersisa masih lengkap.
      const rest = clearUpTo(v, s);
      for (const f of fretsFor(s, spec.bass, capo)) {
        const shape = placements(rest, s, f).find((p) => validateShape(p, spec, capo).length === 0);
        if (!shape) continue;
        const key = formatFrets(shape.frets);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          ...shape,
          id: `${v.id}/bass${s}@${f}`,
          chord: spec.name,
          templateId: v.templateId,
          position: v.position,
          handPos: handPos(shape.frets),
          bassString: s,
        });
      }
    }
  }
  return out.sort((a, b) => a.handPos - b.handPos || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Nama nada bass bentuk turunan tanpa capo, untuk nama bentuk ("bentuk F/C#"). */
export function derivedBassName(v: Voicing): string | null {
  if (v.bassString === undefined) return null;
  const f = v.frets[v.bassString];
  return f === null || f === undefined ? null : pcName(STANDARD_TUNING[v.bassString]! + f);
}
