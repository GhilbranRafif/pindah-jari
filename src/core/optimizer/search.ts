/**
 * Pencarian optimum satu-bentuk-per-chord dengan branch-and-bound (eksak dan
 * deterministik). Objektif:
 *   Σ_chord kemunculan x biaya bentuk  +  Σ_(A->B) frekuensi x biaya perpindahan
 */
import type { Voicing } from '../voicing/types';
import { shapeCost, transitionCost } from './cost';
import type { Weights } from './weights';

/** Maksimum kandidat per chord (yang termurah biaya bentuknya). */
export const MAX_CANDIDATES = 10;
/**
 * Batas simpul pencarian. Lagu biasa (<= 24 chord unik) selesai jauh di bawahnya;
 * lagu dengan sangat banyak chord berhenti di sini dengan hasil terbaik sejauh
 * ini (exact = false) daripada membekukan aplikasi. Tetap deterministik.
 */
export const MAX_NODES = 50_000;

export interface SongProfile {
  /** Chord unik, urutan kemunculan pertama. */
  chords: string[];
  occurrences: number[];
  /** freq[i][j] = berapa kali chord i langsung diikuti chord j (i != j). */
  freq: number[][];
}

/** Hitung kemunculan dan frekuensi perpindahan dari urutan chord lagu. */
export function profileSequence(sequence: readonly string[]): SongProfile {
  const chords: string[] = [];
  const index = new Map<string, number>();
  for (const c of sequence) {
    if (!index.has(c)) {
      index.set(c, chords.length);
      chords.push(c);
    }
  }
  const n = chords.length;
  const occurrences = new Array<number>(n).fill(0);
  const freq = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  sequence.forEach((c, k) => {
    const i = index.get(c)!;
    occurrences[i]!++;
    if (k > 0) {
      const p = index.get(sequence[k - 1]!)!;
      if (p !== i) freq[p]![i]!++;
    }
  });
  return { chords, occurrences, freq };
}

export interface Problem {
  profile: SongProfile;
  /** Kandidat per chord (sejajar profile.chords); harus tidak kosong. */
  candidates: Voicing[][];
  weights: Weights;
  /** Capo (untuk biaya posisi tinggi absolut). */
  capo?: number;
  /** Batas simpul; bawaan MAX_NODES. */
  maxNodes?: number;
}

export interface Solution {
  /** Indeks kandidat terpilih per chord. */
  choice: number[];
  cost: number;
  /** Jumlah simpul yang dikunjungi (untuk laporan). */
  nodes: number;
  /** false = pencarian dihentikan oleh batas simpul; hasil terbaik yang ditemukan. */
  exact: boolean;
}

interface Prepared {
  n: number;
  cand: Voicing[][];
  unary: number[][];
  /** pair[i][j]: tabel biaya gabungan i<->j, atau null bila tidak bertetangga. */
  pair: (number[][] | null)[][];
  pairMin: number[][];
}

function idCompare(a: Voicing, b: Voicing): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Urutkan dan pangkas kandidat secara deterministik (biaya bentuk, lalu id). */
export function rankCandidates(cands: readonly Voicing[], w: Weights, capo = 0): Voicing[] {
  return [...cands]
    .map((v) => ({ v, c: shapeCost(v, w.shape, capo) }))
    .sort((a, b) => a.c - b.c || idCompare(a.v, b.v))
    .slice(0, MAX_CANDIDATES)
    .map((x) => x.v);
}

function prepare(p: Problem): Prepared {
  const { profile, weights: w } = p;
  const n = profile.chords.length;
  const cand = p.candidates;
  const unary = cand.map((list, i) => list.map((v) => profile.occurrences[i]! * shapeCost(v, w.shape, p.capo ?? 0)));
  const pair: (number[][] | null)[][] = Array.from({ length: n }, () => new Array(n).fill(null));
  const pairMin: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const fij = profile.freq[i]![j]!;
      const fji = profile.freq[j]![i]!;
      if (fij === 0 && fji === 0) continue;
      const table = cand[i]!.map((a) =>
        cand[j]!.map((b) => fij * transitionCost(a, b, w.transition) + fji * transitionCost(b, a, w.transition)),
      );
      pair[i]![j] = table;
      pairMin[i]![j] = Math.min(...table.flat());
    }
  }
  return { n, cand, unary, pair, pairMin };
}

/** Biaya total suatu pilihan (dipakai juga oleh brute force dan laporan). */
export function evaluate(p: Problem, choice: readonly number[]): number {
  const pr = prepare(p);
  return evaluatePrepared(pr, choice);
}

function evaluatePrepared(pr: Prepared, choice: readonly number[]): number {
  let c = 0;
  for (let i = 0; i < pr.n; i++) {
    c += pr.unary[i]![choice[i]!]!;
    for (let j = i + 1; j < pr.n; j++) {
      const t = pr.pair[i]![j];
      if (t) c += t[choice[i]!]![choice[j]!]!;
    }
  }
  return c;
}

export function branchAndBound(p: Problem): Solution {
  const pr = prepare(p);
  const { n } = pr;
  if (n === 0) return { choice: [], cost: 0, nodes: 0, exact: true };
  if (pr.cand.some((c) => c.length === 0)) throw new Error('Setiap chord butuh minimal satu kandidat');

  // Urutan: chord dengan bobot perpindahan terbesar dulu; seri -> urutan lagu.
  const degree = (i: number) =>
    p.profile.freq[i]!.reduce((s, f, j) => s + f + p.profile.freq[j]![i]!, 0);
  const order = [...Array(n).keys()].sort((a, b) => degree(b) - degree(a) || a - b);

  const assign = new Array<number>(n).fill(-1);
  let best = Infinity;
  let bestChoice: number[] = [];
  let nodes = 0;
  const maxNodes = p.maxNodes ?? MAX_NODES;
  let exact = true;

  const bound = (depth: number, partial: number): number => {
    let lb = partial;
    for (let d = depth; d < n; d++) {
      const k = order[d]!;
      let m = Infinity;
      for (let c = 0; c < pr.cand[k]!.length; c++) {
        let v = pr.unary[k]![c]!;
        for (let e = 0; e < depth; e++) {
          const j = order[e]!;
          const t = k < j ? pr.pair[k]![j] : pr.pair[j]![k];
          if (t) v += k < j ? t[c]![assign[j]!]! : t[assign[j]!]![c]!;
        }
        if (v < m) m = v;
      }
      lb += m;
      for (let e = d + 1; e < n; e++) {
        const l = order[e]!;
        lb += k < l ? pr.pairMin[k]![l]! : pr.pairMin[l]![k]!;
      }
    }
    return lb;
  };

  const dfs = (depth: number, partial: number) => {
    // Hentikan hanya setelah ada solusi lengkap (cabang pertama selalu sampai daun).
    if (nodes >= maxNodes && best < Infinity) {
      exact = false;
      return;
    }
    nodes++;
    if (depth === n) {
      if (partial < best - 1e-9) {
        best = partial;
        bestChoice = [...assign];
      }
      return;
    }
    if (bound(depth, partial) >= best - 1e-9) return;
    const k = order[depth]!;
    for (let c = 0; c < pr.cand[k]!.length; c++) {
      let add = pr.unary[k]![c]!;
      for (let e = 0; e < depth; e++) {
        const j = order[e]!;
        const t = k < j ? pr.pair[k]![j] : pr.pair[j]![k];
        if (t) add += k < j ? t[c]![assign[j]!]! : t[assign[j]!]![c]!;
      }
      assign[k] = c;
      dfs(depth + 1, partial + add);
      assign[k] = -1;
    }
  };
  dfs(0, 0);
  return { choice: bestChoice, cost: best, nodes, exact };
}

/** Pencarian lengkap tanpa pemangkasan (hanya untuk tes pembanding). */
export function bruteForce(p: Problem): Solution {
  const pr = prepare(p);
  const choice = new Array<number>(pr.n).fill(0);
  let best = Infinity;
  let bestChoice: number[] = [];
  let nodes = 0;
  const rec = (i: number) => {
    if (i === pr.n) {
      nodes++;
      const c = evaluatePrepared(pr, choice);
      if (c < best - 1e-9) {
        best = c;
        bestChoice = [...choice];
      }
      return;
    }
    for (let c = 0; c < pr.cand[i]!.length; c++) {
      choice[i] = c;
      rec(i + 1);
    }
  };
  rec(0);
  return { choice: bestChoice, cost: best, nodes, exact: true };
}
