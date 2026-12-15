import type { ChordSpec } from '../music/chordName';
import { pcName, soundingNotes, stringNumber, STRING_COUNT } from '../music/pitch';
import type { Finger, Shape } from './types';

export const MAX_FRET_SPAN = 3; // selisih fret tertekan tertinggi dan terendah (4 fret)
export const MIN_SOUNDING_STRINGS = 3;

/**
 * Validasi nada: bentuk harus berbunyi persis chord yang dimaksud.
 * Mengembalikan daftar alasan gagal (kosong = lolos).
 */
export function validatePitches(shape: Pick<Shape, 'frets'>, chord: ChordSpec, capo = 0): string[] {
  const reasons: string[] = [];
  const notes = soundingNotes(shape.frets, capo);
  if (notes.length < MIN_SOUNDING_STRINGS) {
    reasons.push(`hanya ${notes.length} senar berbunyi`);
    return reasons;
  }
  const sounding = new Set(notes.map((n) => n.pc));
  for (const n of notes) {
    if (!chord.pcs.has(n.pc)) {
      reasons.push(`nada asing ${pcName(n.pc)} di senar ${stringNumber(n.string)}`);
    }
  }
  for (const pc of chord.required) {
    if (!sounding.has(pc)) reasons.push(`nada wajib ${pcName(pc)} tidak berbunyi`);
  }
  const lowest = notes.reduce((a, b) => (b.midi < a.midi ? b : a));
  if (lowest.pc !== chord.bass) {
    reasons.push(`nada terendah ${pcName(lowest.pc)}, seharusnya ${pcName(chord.bass)}`);
  }
  return reasons;
}

/** Validasi penjarian: apakah bentuk bisa dimainkan satu tangan. */
export function validateFingering(shape: Shape): string[] {
  const reasons: string[] = [];
  const { frets, fingers, barre } = shape;
  if (frets.length !== STRING_COUNT || fingers.length !== STRING_COUNT) {
    return ['bentuk harus 6 senar'];
  }

  const stringsOf = new Map<Finger, number[]>();
  for (let s = 0; s < STRING_COUNT; s++) {
    const f = frets[s];
    const finger = fingers[s];
    if (f === null || f === undefined || f === 0) {
      if (finger != null) reasons.push(`senar ${stringNumber(s)} lepas/mati tetapi diberi jari ${finger}`);
      continue;
    }
    if (f < 0 || f > 24) reasons.push(`fret ${f} di luar jangkauan`);
    if (finger == null) {
      reasons.push(`senar ${stringNumber(s)} fret ${f} tanpa jari`);
      continue;
    }
    if (finger === 'T' && s > 1) reasons.push(`jempol hanya untuk senar 6/5`);
    const list = stringsOf.get(finger) ?? [];
    list.push(s);
    stringsOf.set(finger, list);
  }

  if (barre) {
    if (barre.from >= barre.to) reasons.push('barre harus menutup minimal 2 senar');
    for (let s = barre.from; s <= barre.to; s++) {
      const f = frets[s];
      if (f === null || f === undefined) reasons.push(`senar ${stringNumber(s)} mati di dalam barre`);
      else if (f < barre.fret) reasons.push(`senar ${stringNumber(s)} di bawah fret barre`);
      else if (f === barre.fret && fingers[s] !== barre.finger) {
        reasons.push(`senar ${stringNumber(s)} di fret barre tetapi bukan jari barre`);
      }
    }
    for (const end of [barre.from, barre.to]) {
      if (frets[end] !== barre.fret || fingers[end] !== barre.finger) {
        reasons.push(`ujung barre senar ${stringNumber(end)} tidak ditekan jari barre`);
      }
    }
  }

  for (const [finger, strs] of stringsOf) {
    const isBarre = barre !== null && barre.finger === finger;
    if (strs.length > 1 && !isBarre) {
      reasons.push(`jari ${finger} menekan ${strs.length} senar tanpa barre`);
    }
    if (isBarre) {
      for (const s of strs) {
        if (s < barre.from || s > barre.to || frets[s] !== barre.fret) {
          reasons.push(`jari barre ${finger} juga dipakai di luar barre (senar ${stringNumber(s)})`);
        }
      }
    }
  }

  // Urutan jari: jari bernomor lebih besar tidak boleh di fret lebih rendah.
  const fretOfFinger = new Map<number, number>();
  for (const [finger, strs] of stringsOf) {
    if (finger === 'T') continue;
    fretOfFinger.set(finger, frets[strs[0]!]!);
  }
  const ordered = [...fretOfFinger.entries()].sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < ordered.length; i++) {
    const [fa, ra] = ordered[i - 1]!;
    const [fb, rb] = ordered[i]!;
    if (rb < ra) reasons.push(`jari ${fb} (fret ${rb}) di bawah jari ${fa} (fret ${ra})`);
  }

  const pressed = frets.filter((f): f is number => f !== null && f > 0);
  if (pressed.length > 0) {
    const span = Math.max(...pressed) - Math.min(...pressed);
    if (span > MAX_FRET_SPAN) reasons.push(`rentang ${span + 1} fret terlalu lebar`);
  }
  return reasons;
}

export function validateShape(shape: Shape, chord: ChordSpec, capo = 0): string[] {
  return [...validatePitches(shape, chord, capo), ...validateFingering(shape)];
}
