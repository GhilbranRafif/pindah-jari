import { createContext, useContext } from 'react';

export interface ChordNames {
  /** Nama yang ditampilkan: bentuk yang ditekan relatif capo main (seperti lembar UG). */
  shown: (name: string) => string;
  /** Nama bunyi asli (dieja satu kunci), untuk keterangan "bunyi ..." saat memakai capo. */
  sounding: (name: string) => string;
}

const same = (n: string) => n;
export const ChordNamesContext = createContext<ChordNames>({ shown: same, sounding: same });

/** Fungsi nama chord tampilan untuk capo aktif. */
export function useChordName(): (name: string) => string {
  return useContext(ChordNamesContext).shown;
}

export function useChordNames(): ChordNames {
  return useContext(ChordNamesContext);
}
