/**
 * SEMUA bobot biaya ada di sini. Satuan: "usaha" relatif, tanpa arti fisik.
 * Bobot awal dari intuisi; dikalibrasi lewat tes perbandingan
 * (pasangan "A harus lebih murah dari B"), bukan angka mutlak.
 */

export interface ShapeWeights {
  /** Barre 5-6 senar. */
  barreFull: number;
  /** Barre 4 senar. */
  barrePartial: number;
  /** Barre kecil 2-3 senar (mis. F xx3211, Fm xx3111). */
  barreSmall: number;
  /** Per fret selisih fret tertekan tertinggi-terendah. */
  span: number;
  /** Kelingking dipakai. */
  pinky: number;
  /** Per jari yang menekan. */
  finger: number;
  /** Per senar mati yang diapit senar berbunyi (sulit diredam). */
  mutedInner: number;
  /** Per senar mati di tepi (bunyi kurang penuh). */
  mutedEdge: number;
  /** Pengali penalti kuadratik posisi tangan absolut (capo + fret) di atas fret 5. */
  highPos: number;
}

export interface TransitionWeights {
  /** Menaruh jari yang tadinya tidak dipakai. */
  place: number;
  /** Mengangkat jari yang tidak dipakai lagi. */
  release: number;
  /** Jari angkat lalu taruh di senar lain. */
  move: number;
  /** Tambahan per senar jarak pindah. */
  stringMove: number;
  /** Jari geser pada senar yang sama (dasar). */
  slide: number;
  /** Tambahan per fret geser. */
  slidePerFret: number;
  /** Jari barre tetap di fret sama tetapi cakupan senarnya berubah. */
  barreAdjust: number;
  /** Per fret perpindahan posisi tangan. */
  handShift: number;
  /** Memasang barre baru (atau barre di fret lain). */
  barreOn: number;
  /** Memasang barre kecil 2-3 senar. */
  barreOnSmall: number;
  /** Melepas barre. */
  barreOff: number;
}

export interface Weights {
  shape: ShapeWeights;
  transition: TransitionWeights;
  /** Penalti kecil memakai capo (agar tanpa capo menang bila seri). */
  capoUse: number;
}

export type PresetId = 'mudah' | 'efisien' | 'suara-penuh';

export const PRESET_LABELS: Record<PresetId, string> = {
  mudah: 'Mudah',
  efisien: 'Efisien',
  'suara-penuh': 'Suara penuh',
};

export const EFISIEN: Weights = {
  shape: {
    barreFull: 2.5,
    barrePartial: 1.2,
    barreSmall: 1,
    span: 0.6,
    pinky: 0.8,
    finger: 0.3,
    mutedInner: 2,
    mutedEdge: 0.1,
    highPos: 1,
  },
  transition: {
    place: 2,
    release: 0.5,
    move: 2,
    stringMove: 0.3,
    slide: 0.8,
    slidePerFret: 0.3,
    barreAdjust: 0.8,
    handShift: 1.5,
    barreOn: 3,
    barreOnSmall: 2,
    barreOff: 1,
  },
  capoUse: 0.5,
};

/**
 * Mudah: barre besar sangat dihindari tetapi tidak dilarang; barre kecil 2-3 senar
 * (F xx3211, Fm xx3111) diutamakan daripada bentuk 4 jari dengan kelingking.
 */
export const MUDAH: Weights = {
  ...EFISIEN,
  shape: { ...EFISIEN.shape, barreFull: 12, barrePartial: 5, barreSmall: 1.5, pinky: 1.5 },
  transition: { ...EFISIEN.transition, barreOn: 8, barreOnSmall: 2.5 },
};

/** Suara penuh: utamakan bentuk standar dengan senar sebanyak mungkin berbunyi. */
export const SUARA_PENUH: Weights = {
  ...EFISIEN,
  shape: { ...EFISIEN.shape, mutedEdge: 2.5 },
};

const PRESETS: Record<PresetId, Weights> = { mudah: MUDAH, efisien: EFISIEN, 'suara-penuh': SUARA_PENUH };

/**
 * Bobot untuk preset; opsi "Tantangan barre" membuat barre murah (bahkan
 * sedikit diutamakan) untuk pemain menengah yang ingin melatihnya.
 */
export function weightsFor(preset: PresetId, barreChallenge = false): Weights {
  const w = PRESETS[preset];
  if (!barreChallenge) return w;
  return {
    ...w,
    shape: { ...w.shape, barreFull: -0.5, barrePartial: -0.3, barreSmall: -0.2 },
    transition: { ...w.transition, barreOn: 0.5, barreOnSmall: 0.5, barreOff: 0.3 },
  };
}
