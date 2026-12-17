import { createContext, useContext } from 'react';
import { shapeLabel } from '../core/music/shapeLabel';

/** Capo yang sedang dipakai rencana; semua nama chord di UI ditulis relatif capo ini. */
export const CapoContext = createContext(0);

/** Fungsi nama chord tampilan (bentuk yang ditekan) untuk capo aktif. */
export function useChordName(): (name: string) => string {
  const capo = useContext(CapoContext);
  return (name) => shapeLabel(name, capo);
}
