import type { Finger, Shape } from '../voicing/types';
import type { ShapeWeights, TransitionWeights } from './weights';

/** Tempat satu jari: fret dan senar yang ditekannya (lebih dari satu = barre). */
export interface FingerPlace {
  fret: number;
  strings: number[];
}

export type FingerMoveKind = 'anchor' | 'barreAdjust' | 'slide' | 'move' | 'place' | 'release';

export interface FingerMove {
  finger: Finger;
  kind: FingerMoveKind;
  from?: FingerPlace;
  to?: FingerPlace;
}

export type BarreChange = 'on' | 'off' | 'shift' | 'keep' | null;

/** Perbedaan dua bentuk; dipakai untuk biaya DAN penjelasan (satu sumber data). */
export interface TransitionDiff {
  moves: FingerMove[];
  barre: BarreChange;
  /** Jumlah senar barre tujuan (0 bila tanpa barre). */
  barreStrings: number;
  /** Posisi tangan tujuan dikurangi asal (positif = naik ke arah badan gitar). */
  handShift: number;
}

const FINGER_ORDER: Finger[] = [1, 2, 3, 4, 'T'];

export function fingerPlaces(s: Shape): Map<Finger, FingerPlace> {
  const m = new Map<Finger, FingerPlace>();
  s.fingers.forEach((f, string) => {
    const fret = s.frets[string];
    if (f === null || f === undefined || fret === null || fret === undefined || fret === 0) return;
    const p = m.get(f);
    if (p) p.strings.push(string);
    else m.set(f, { fret, strings: [string] });
  });
  return m;
}

/**
 * Posisi tangan: bentuk yang memakai senar lepas dimainkan di posisi 1;
 * selain itu fret tertekan terendah.
 */
export function handPosition(s: Shape): number {
  const pressed = s.frets.filter((f): f is number => f !== null && f > 0);
  if (pressed.length === 0 || s.frets.some((f) => f === 0)) return 1;
  return Math.min(...pressed);
}

function samePlace(a: FingerPlace, b: FingerPlace): boolean {
  return a.fret === b.fret && a.strings.length === b.strings.length && a.strings.every((s, i) => s === b.strings[i]);
}

export function diffShapes(a: Shape, b: Shape): TransitionDiff {
  const pa = fingerPlaces(a);
  const pb = fingerPlaces(b);
  const moves: FingerMove[] = [];
  for (const finger of FINGER_ORDER) {
    const from = pa.get(finger);
    const to = pb.get(finger);
    if (!from && !to) continue;
    if (!from) moves.push({ finger, kind: 'place', to });
    else if (!to) moves.push({ finger, kind: 'release', from });
    else if (samePlace(from, to)) moves.push({ finger, kind: 'anchor', from, to });
    else if (from.fret === to.fret && from.strings.some((s) => to.strings.includes(s))) {
      moves.push({ finger, kind: 'barreAdjust', from, to });
    } else if (from.strings.length === 1 && to.strings.length === 1 && from.strings[0] === to.strings[0]) {
      moves.push({ finger, kind: 'slide', from, to });
    } else moves.push({ finger, kind: 'move', from, to });
  }

  let barre: BarreChange = null;
  if (a.barre && b.barre) {
    barre = a.barre.finger === b.barre.finger && a.barre.fret === b.barre.fret ? 'keep' : 'shift';
  } else if (b.barre) barre = 'on';
  else if (a.barre) barre = 'off';

  const barreStrings = b.barre ? b.barre.to - b.barre.from + 1 : 0;
  return { moves, barre, barreStrings, handShift: handPosition(b) - handPosition(a) };
}

export function diffCost(d: TransitionDiff, w: TransitionWeights): number {
  let c = 0;
  for (const m of d.moves) {
    switch (m.kind) {
      case 'anchor':
        break;
      case 'barreAdjust':
        c += w.barreAdjust;
        break;
      case 'slide':
        c += w.slide + w.slidePerFret * Math.abs(m.to!.fret - m.from!.fret);
        break;
      case 'move': {
        const sa = m.from!.strings[0]!;
        const sb = m.to!.strings[0]!;
        c += w.move + w.stringMove * Math.abs(sb - sa);
        break;
      }
      case 'place':
        c += w.place;
        break;
      case 'release':
        c += w.release;
        break;
    }
  }
  if (d.barre === 'on' || d.barre === 'shift') c += d.barreStrings <= 3 ? w.barreOnSmall : w.barreOn;
  if (d.barre === 'off') c += w.barreOff;
  c += w.handShift * Math.abs(d.handShift);
  return c;
}

export function transitionCost(a: Shape, b: Shape, w: TransitionWeights): number {
  return diffCost(diffShapes(a, b), w);
}

/** Biaya bentuk itu sendiri (sekali dimainkan). Posisi tinggi dihitung absolut (capo + fret). */
export function shapeCost(s: Shape, w: ShapeWeights, capo = 0): number {
  let c = 0;
  if (s.barre) {
    const n = s.barre.to - s.barre.from + 1;
    c += n >= 5 ? w.barreFull : n === 4 ? w.barrePartial : w.barreSmall;
  }
  const pressed = s.frets.filter((f): f is number => f !== null && f > 0);
  if (pressed.length) c += w.span * (Math.max(...pressed) - Math.min(...pressed));
  const fingers = new Set(s.fingers.filter((f) => f !== null));
  c += w.finger * fingers.size;
  if (fingers.has(4)) c += w.pinky;

  const sounding = s.frets.map((f, i) => (f === null ? -1 : i)).filter((i) => i >= 0);
  if (sounding.length) {
    const lo = Math.min(...sounding);
    const hi = Math.max(...sounding);
    s.frets.forEach((f, i) => {
      if (f !== null) return;
      c += i > lo && i < hi ? w.mutedInner : w.mutedEdge;
    });
  }
  // Kuadratik: sedikit di fret 6-7, berat jauh di atas (fret 12 = 24,5 x bobot).
  const excess = Math.max(0, capo + handPosition(s) - 5);
  c += (w.highPos * excess * excess) / 2;
  return c;
}
