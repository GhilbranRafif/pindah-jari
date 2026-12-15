import { mod12, parseFrets, pcName, STANDARD_TUNING, type Fret } from '../music/pitch';
import type { Template, TemplateFingering } from './templates';
import type { Finger, Shape } from './types';

/** Fret tertinggi relatif capo yang dipakai kamus. */
export const MAX_FRET = 12;
/** Fret absolut tertinggi (capo + fret) yang dianggap layak. */
export const MAX_ABSOLUTE_FRET = 15;

export interface TemplateInstance extends Shape {
  template: Template;
  position: number;
  /** Nama chord yang dihasilkan pada capo ini. */
  chord: string;
}

function parseFingers(s: string): (Finger | null)[] {
  return [...s].map((c) => {
    if (c === '-') return null;
    if (c === 'T') return 'T';
    const n = Number.parseInt(c, 10);
    if (n >= 1 && n <= 4) return n as Finger;
    throw new Error(`Jari tidak dikenal: ${c}`);
  });
}

function shiftShape(rel: Fret[], n: number, fingering: TemplateFingering): Shape {
  return {
    frets: rel.map((f) => (f === null ? null : f + n)),
    fingers: parseFingers(fingering.fingers),
    barre: fingering.barre
      ? {
          finger: fingering.barre[0],
          fret: fingering.barre[1] + n,
          from: fingering.barre[2],
          to: fingering.barre[3],
        }
      : null,
  };
}

/** Nama chord yang dimaksud template pada posisi n dengan capo. */
export function templateChordName(t: Template, rel: Fret[], n: number, capo: number): string {
  const rootFret = rel[t.rootString];
  if (rootFret === null || rootFret === undefined) {
    throw new Error(`Template ${t.id}: senar root mati`);
  }
  const root = mod12(STANDARD_TUNING[t.rootString]! + capo + rootFret + n);
  const bass = t.bassInterval === undefined ? '' : `/${pcName(root + t.bassInterval)}`;
  return `${pcName(root)}${t.suffix}${bass}`;
}

/** Semua posisi template untuk capo tertentu (belum divalidasi). */
export function instancesOf(t: Template, capo: number): TemplateInstance[] {
  const rel = parseFrets(t.shape);
  const maxRel = Math.max(...rel.map((f) => f ?? 0));
  const limit = Math.min(MAX_FRET, MAX_ABSOLUTE_FRET - capo);
  const out: TemplateInstance[] = [];
  for (let n = 0; n + maxRel <= limit; n++) {
    const fingering = n === 0 ? t.open : t.moved;
    if (!fingering) continue;
    out.push({
      ...shiftShape(rel, n, fingering),
      template: t,
      position: n,
      chord: templateChordName(t, rel, n, capo),
    });
  }
  return out;
}
