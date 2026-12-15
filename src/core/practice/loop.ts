/** Loop per bagian lagu: jadwal ketukan dan tempo yang naik bertahap. */
import type { SongSection } from '../parser/song';

export interface LoopStep {
  chord: string;
  startBeat: number;
  beats: number;
}

/**
 * Jadwal satu putaran bagian lagu. PDF tidak memuat ritme, jadi setiap chord
 * yang tertulis diberi jumlah ketukan yang sama (asumsi, bisa diatur pengguna).
 */
export function sectionSteps(section: SongSection, beatsPerChord: number): LoopStep[] {
  const steps: LoopStep[] = [];
  for (const line of section.lines) {
    for (const c of line.chords) {
      steps.push({ chord: c.name, startBeat: steps.length * beatsPerChord, beats: beatsPerChord });
    }
  }
  return steps;
}

export function loopLength(steps: readonly LoopStep[]): number {
  return steps.reduce((s, x) => s + x.beats, 0);
}

/** Langkah yang berbunyi pada ketukan ke-n (n dihitung sejak mulai, berulang). */
export function stepAtBeat(steps: readonly LoopStep[], beat: number): { step: number; loop: number } {
  const len = loopLength(steps);
  if (len === 0) return { step: -1, loop: 0 };
  const loop = Math.floor(beat / len);
  const inLoop = beat - loop * len;
  const step = steps.findIndex((s) => inLoop >= s.startBeat && inLoop < s.startBeat + s.beats);
  return { step, loop };
}

/** Jumlah perpindahan (chord berganti) dalam satu putaran, termasuk kembali ke awal. */
export function changesPerLoop(steps: readonly LoopStep[]): number {
  if (steps.length < 2) return 0;
  let n = 0;
  for (let i = 0; i < steps.length; i++) {
    const next = steps[(i + 1) % steps.length]!;
    if (next.chord !== steps[i]!.chord) n++;
  }
  return n;
}

export interface TempoRamp {
  start: number;
  target: number;
  /** Kenaikan BPM tiap kali naik. */
  step: number;
  /** Naik setelah sekian putaran. */
  loopsPerStep: number;
}

export const DEFAULT_RAMP: TempoRamp = { start: 60, target: 100, step: 5, loopsPerStep: 2 };

/** Tempo untuk putaran ke-n (0 = putaran pertama); berhenti di target. */
export function tempoForLoop(r: TempoRamp, loop: number): number {
  const steps = Math.floor(Math.max(0, loop) / Math.max(1, r.loopsPerStep));
  const raw = r.start + steps * r.step;
  return r.target >= r.start ? Math.min(r.target, raw) : r.start;
}

/** Perpindahan per menit yang dituntut loop pada tempo tertentu. */
export function loopChangesPerMinute(steps: readonly LoopStep[], bpm: number): number {
  const len = loopLength(steps);
  if (len === 0) return 0;
  return (changesPerLoop(steps) * bpm) / len;
}
