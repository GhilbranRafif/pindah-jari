/** Bahan latihan dari rencana lagu: daftar chord dan pasangan perpindahan. */
import type { PlannedTransition, SongPlan } from '../optimizer/plan';
import type { Voicing } from '../voicing/types';

export interface ChordItem {
  name: string;
  /** null = belum ada bentuk terverifikasi. */
  voicing: Voicing | null;
}

/** Chord unik lagu (urutan kemunculan) beserta bentuk terpilih. */
export function chordList(plan: SongPlan, order: readonly string[]): ChordItem[] {
  return order.map((name) => ({ name, voicing: plan.shapes.get(name) ?? null }));
}

export interface PairDrill {
  /** Kunci stabil, mis. "C|F" (nama diurutkan). */
  key: string;
  a: string;
  b: string;
  /** Bobot latihan = Σ biaya x frekuensi kedua arah. */
  weight: number;
  /** Jumlah perpindahan di lagu (kedua arah). */
  count: number;
  /** Arah A->B dan B->A bila ada di lagu. */
  forward: PlannedTransition | null;
  backward: PlannedTransition | null;
}

/**
 * Pasangan perpindahan (A<->B digabung), diurutkan biaya x frekuensi:
 * yang paling berat dan paling sering dilatih dulu.
 */
export function pairDrills(plan: SongPlan): PairDrill[] {
  const map = new Map<string, PairDrill>();
  for (const t of plan.transitions) {
    const [a, b] = t.from < t.to ? [t.from, t.to] : [t.to, t.from];
    const key = `${a}|${b}`;
    let d = map.get(key);
    if (!d) {
      d = { key, a, b, weight: 0, count: 0, forward: null, backward: null };
      map.set(key, d);
    }
    d.weight += t.cost * t.count;
    d.count += t.count;
    if (t.from === a) d.forward = t;
    else d.backward = t;
  }
  return [...map.values()].sort((x, y) => y.weight - x.weight || (x.key < y.key ? -1 : 1));
}
