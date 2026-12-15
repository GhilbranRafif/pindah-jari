import type { Fret } from '../music/pitch';

/** 1 telunjuk, 2 tengah, 3 manis, 4 kelingking, T jempol. */
export type Finger = 1 | 2 | 3 | 4 | 'T';

/** Barre: satu jari menekan beberapa senar pada fret yang sama. Senar inklusif. */
export interface Barre {
  finger: Finger;
  fret: number;
  /** Indeks senar terendah yang ditutup (0 = E rendah). */
  from: number;
  /** Indeks senar tertinggi yang ditutup (5 = e tinggi). */
  to: number;
}

/** Bentuk chord konkret: fret relatif capo. */
export interface Shape {
  frets: Fret[];
  fingers: (Finger | null)[];
  barre: Barre | null;
}

export interface Voicing extends Shape {
  /** Id stabil, mis. "E-min@1". */
  id: string;
  /** Nama chord yang dihasilkan template pada posisi ini (dengan capo). */
  chord: string;
  templateId: string;
  /** Pergeseran template dari posisi open (0 = bentuk open). */
  position: number;
  /** Fret tertekan terendah; 0 bila semua senar lepas. */
  handPos: number;
  /** Slash chord turunan (slash.ts): senar yang diberi nada bass. */
  bassString?: number;
}
