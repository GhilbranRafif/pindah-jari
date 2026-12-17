/**
 * Rencana bentuk untuk satu lagu + saran capo. Dipanggil UI.
 */
import { lookupChord } from '../voicing/dictionary';
import type { Voicing } from '../voicing/types';
import { diffShapes, transitionCost, type TransitionDiff } from './cost';
import { explain } from './explain';
import { branchAndBound, profileSequence, rankCandidates, type SongProfile } from './search';
import { weightsFor, type PresetId } from './weights';

export const CAPO_RANGE = [0, 1, 2, 3, 4, 5, 6, 7] as const;

export interface PlanOptions {
  preset: PresetId;
  barreChallenge: boolean;
  capo: number;
}

export const DEFAULT_OPTIONS: PlanOptions = { preset: 'efisien', barreChallenge: false, capo: 0 };

export interface PlannedTransition {
  from: string;
  to: string;
  /** Berapa kali perpindahan ini muncul di lagu. */
  count: number;
  /** Biaya satu kali perpindahan. */
  cost: number;
  diff: TransitionDiff;
  /** Penjelasan Indonesia dari data diff. */
  text: string;
}

export interface SongPlan {
  options: PlanOptions;
  /** Bentuk terpilih per chord; chord tanpa bentuk terverifikasi tidak ada di sini. */
  shapes: Map<string, Voicing>;
  /** Chord yang tertulis tetapi belum punya bentuk terverifikasi. */
  unverified: string[];
  transitions: PlannedTransition[];
  /** Biaya total (termasuk penalti capo). */
  total: number;
  nodes: number;
  /** false = lagu terlalu banyak chord; hasil terbaik dalam batas pencarian. */
  exact: boolean;
}

/** Profil lagu hanya dengan chord yang punya bentuk; chord lain dicatat. */
function playable(sequence: readonly string[], capo: number) {
  const unverified: string[] = [];
  const cands = new Map<string, readonly Voicing[]>();
  for (const name of new Set(sequence)) {
    const v = lookupChord(name, capo).voicings;
    if (v.length) cands.set(name, v);
    else unverified.push(name);
  }
  const seq = sequence.filter((c) => cands.has(c));
  return { profile: profileSequence(seq), cands, unverified };
}

export function planSong(sequence: readonly string[], options: PlanOptions = DEFAULT_OPTIONS): SongPlan {
  const w = weightsFor(options.preset, options.barreChallenge);
  const { profile, cands, unverified } = playable(sequence, options.capo);
  const candidates = profile.chords.map((c) => rankCandidates(cands.get(c)!, w, options.capo));
  const sol = branchAndBound({ profile, candidates, weights: w, capo: options.capo });

  const shapes = new Map<string, Voicing>();
  profile.chords.forEach((c, i) => shapes.set(c, candidates[i]![sol.choice[i]!]!));
  return {
    options,
    shapes,
    unverified,
    transitions: describeTransitions(profile, shapes, w.transition),
    total: sol.cost + (options.capo > 0 ? w.capoUse : 0),
    nodes: sol.nodes,
    exact: sol.exact,
  };
}

function describeTransitions(
  profile: SongProfile,
  shapes: Map<string, Voicing>,
  tw: Parameters<typeof transitionCost>[2],
): PlannedTransition[] {
  const out: PlannedTransition[] = [];
  profile.chords.forEach((from, i) => {
    profile.chords.forEach((to, j) => {
      const count = profile.freq[i]![j]!;
      if (!count) return;
      const a = shapes.get(from)!;
      const b = shapes.get(to)!;
      const diff = diffShapes(a, b);
      out.push({ from, to, count, cost: transitionCost(a, b, tw), diff, text: explain(diff) });
    });
  });
  // Urut biaya x frekuensi (terberat dulu); seri -> urutan nama, deterministik.
  return out.sort(
    (x, y) => y.cost * y.count - x.cost * x.count || (x.from + x.to < y.from + y.to ? -1 : 1),
  );
}

export interface CapoSuggestion {
  capo: number;
  plan: SongPlan;
  /** Penghematan dibanding tanpa capo (positif = lebih mudah). */
  saving: number;
  /** Persentase penghematan dibanding tanpa capo. */
  savingPct: number;
}

/**
 * Coba capo 0-7, kembalikan 3 terbaik. Capo yang membuat chord kehilangan
 * bentuk terverifikasi (dibanding tanpa capo) tidak disarankan.
 */
export function suggestCapos(
  sequence: readonly string[],
  options: Omit<PlanOptions, 'capo'> = DEFAULT_OPTIONS,
  limit = 3,
): CapoSuggestion[] {
  const base = planSong(sequence, { ...options, capo: 0 });
  const baseUnverified = new Set(base.unverified);
  const all: CapoSuggestion[] = [];
  for (const capo of CAPO_RANGE) {
    const plan = capo === 0 ? base : planSong(sequence, { ...options, capo });
    // Dibandingkan per chord: capo yang menghilangkan bentuk chord mana pun dilewati,
    // walau capo itu memberi bentuk pada chord lain.
    if (plan.unverified.some((c) => !baseUnverified.has(c))) continue;
    const saving = base.total - plan.total;
    all.push({ capo, plan, saving, savingPct: base.total > 0 ? (100 * saving) / base.total : 0 });
  }
  return all.sort((a, b) => a.plan.total - b.plan.total || a.capo - b.capo).slice(0, limit);
}

