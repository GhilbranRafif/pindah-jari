import { mod12, pcName, STANDARD_TUNING } from '../music/pitch';
import { derivedBassName } from './slash';
import { TEMPLATES } from './templates';
import type { Voicing } from './types';

const byId = new Map(TEMPLATES.map((t) => [t.id, t]));

/**
 * Nama bentuk yang dipegang tangan, tanpa memperhitungkan capo.
 * Contoh: chord F dengan capo 3 dimainkan dengan bentuk "D".
 */
export function shapeName(v: Voicing): string {
  const t = byId.get(v.templateId);
  if (!t) return v.chord;
  const fret = v.frets[t.rootString];
  if (fret === null || fret === undefined) return v.chord;
  const root = mod12(STANDARD_TUNING[t.rootString]! + fret);
  const derived = derivedBassName(v);
  const bass = derived ? `/${derived}` : t.bassInterval === undefined ? '' : `/${pcName(root + t.bassInterval)}`;
  return `${pcName(root)}${t.suffix}${bass}`;
}

/** Keluarga bentuk (CAGED) untuk ditampilkan, mis. "bentuk E". */
export function shapeFamily(v: Voicing): string | null {
  return byId.get(v.templateId)?.family ?? null;
}
