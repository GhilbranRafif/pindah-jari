/**
 * Penjelasan perpindahan dalam Bahasa Indonesia, disusun HANYA dari data diff
 * (anchor, geser, pindah, taruh, angkat, barre, posisi tangan). Tidak dikarang bebas.
 */
import { stringNumber } from '../music/pitch';
import type { Finger } from '../voicing/types';
import type { FingerMove, FingerPlace, TransitionDiff } from './cost';

export const FINGER_NAMES: Record<string, string> = {
  1: 'telunjuk',
  2: 'jari tengah',
  3: 'jari manis',
  4: 'kelingking',
  T: 'jempol',
};

export function fingerName(f: Finger): string {
  return FINGER_NAMES[String(f)]!;
}

/** "senar 1–3" untuk barre (nomor senar pengguna, kecil ke besar). */
function span(p: FingerPlace): string {
  return `senar ${stringNumber(p.strings[p.strings.length - 1]!)}–${stringNumber(p.strings[0]!)}`;
}

function where(p: FingerPlace): string {
  if (p.strings.length > 1) return `barre fret ${p.fret} (${span(p)})`;
  return `senar ${stringNumber(p.strings[0]!)} fret ${p.fret}`;
}

function phrase(m: FingerMove): string {
  const f = fingerName(m.finger);
  switch (m.kind) {
    case 'anchor':
      return `${f} tetap di ${where(m.from!)}`;
    case 'barreAdjust': {
      // Fret sama, senar bertumpang: jari tidak diangkat, hanya cakupannya berubah.
      const fromBarre = m.from!.strings.length > 1;
      const toBarre = m.to!.strings.length > 1;
      if (fromBarre && toBarre) return `${f} tetap barre di fret ${m.to!.fret}, kini ${span(m.to!)}`;
      if (toBarre) return `${f} tetap di fret ${m.to!.fret}, rebahkan jadi ${where(m.to!)}`;
      return `${f} lepas barre, tetap di ${where(m.to!)}`;
    }
    case 'slide': {
      const d = m.to!.fret - m.from!.fret;
      return `${f} geser ${Math.abs(d)} fret ${d > 0 ? 'naik' : 'turun'} di senar ${stringNumber(m.to!.strings[0]!)}`;
    }
    case 'move':
      if (m.to!.strings.length > 1) return `${f} pindah ke ${where(m.to!)}`;
      if (m.from!.strings.length > 1) return `${f} lepas barre, pindah ke ${where(m.to!)}`;
      return `${f} pindah dari senar ${stringNumber(m.from!.strings[0]!)} ke ${where(m.to!)}`;
    case 'place':
      return m.to!.strings.length > 1 ? `pasang barre ${f} di fret ${m.to!.fret}` : `taruh ${f} di ${where(m.to!)}`;
    case 'release':
      return m.from!.strings.length > 1 ? `lepas barre ${f}` : `angkat ${f}`;
  }
}

const KIND_ORDER: FingerMove['kind'][] = ['anchor', 'barreAdjust', 'slide', 'move', 'place', 'release'];

/** Daftar kalimat pendek, urut: yang tetap dulu, lalu geser, pindah, taruh, angkat, tangan. */
export function explainParts(d: TransitionDiff): string[] {
  const parts = [...d.moves]
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
    .map(phrase);
  if (d.handShift !== 0) {
    parts.push(`tangan ${d.handShift > 0 ? 'naik' : 'turun'} ${Math.abs(d.handShift)} fret`);
  }
  if (parts.length === 0) parts.push('bentuk sama, tidak ada jari yang bergerak');
  return parts;
}

export function explain(d: TransitionDiff): string {
  const s = explainParts(d).join('; ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
