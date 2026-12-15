import { parseChord, type ChordSpec } from '../music/chordName';
import { formatFrets } from '../music/pitch';
import { instancesOf } from './generate';
import { TEMPLATES, type Template } from './templates';
import type { Voicing } from './types';
import { deriveSlashVoicings } from './slash';
import { validateShape } from './validate';

export interface RejectedVoicing {
  templateId: string;
  position: number;
  capo: number;
  chord: string;
  frets: string;
  reasons: string[];
}

export interface Dictionary {
  capo: number;
  /** signature chord -> bentuk terverifikasi, urutan deterministik. */
  bySignature: ReadonlyMap<string, readonly Voicing[]>;
  all: readonly Voicing[];
  rejected: readonly RejectedVoicing[];
}

function handPos(frets: Voicing['frets']): number {
  const pressed = frets.filter((f): f is number => f !== null && f > 0);
  return pressed.length ? Math.min(...pressed) : 0;
}

/** Bangun kamus untuk satu capo. Hanya bentuk yang lolos validasi yang masuk. */
export function buildDictionary(capo = 0, templates: readonly Template[] = TEMPLATES): Dictionary {
  const bySignature = new Map<string, Voicing[]>();
  const all: Voicing[] = [];
  const rejected: RejectedVoicing[] = [];
  const seen = new Set<string>();

  for (const t of templates) {
    for (const inst of instancesOf(t, capo)) {
      const spec = parseChord(inst.chord);
      const frets = formatFrets(inst.frets);
      const reasons = spec
        ? validateShape(inst, spec, capo)
        : [`nama chord "${inst.chord}" tidak dikenali`];
      if (reasons.length > 0 || !spec) {
        rejected.push({ templateId: t.id, position: inst.position, capo, chord: inst.chord, frets, reasons });
        continue;
      }
      const key = `${spec.signature}#${frets}`;
      if (seen.has(key)) continue; // bentuk sama dari template lain: simpan yang pertama
      seen.add(key);
      const v: Voicing = {
        id: `${t.id}@${inst.position}`,
        chord: inst.chord,
        templateId: t.id,
        position: inst.position,
        frets: inst.frets,
        fingers: inst.fingers,
        barre: inst.barre,
        handPos: handPos(inst.frets),
      };
      all.push(v);
      const list = bySignature.get(spec.signature) ?? [];
      list.push(v);
      bySignature.set(spec.signature, list);
    }
  }
  for (const list of bySignature.values()) {
    list.sort((a, b) => a.handPos - b.handPos || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  return { capo, bySignature, all, rejected };
}

const cache = new Map<number, Dictionary>();

export function getDictionary(capo = 0): Dictionary {
  let d = cache.get(capo);
  if (!d) {
    d = buildDictionary(capo);
    cache.set(capo, d);
  }
  return d;
}

export interface Lookup {
  spec: ChordSpec | null;
  /** Kosong berarti "belum ada bentuk terverifikasi". */
  voicings: readonly Voicing[];
}

const slashCache = new Map<string, readonly Voicing[]>();

/** Bentuk turunan untuk slash chord (bass bukan root), dari bentuk chord dasarnya. */
function slashVoicings(spec: ChordSpec, capo: number): readonly Voicing[] {
  if (spec.bass === spec.tonic) return [];
  const key = `${capo}|${spec.signature}`;
  let list = slashCache.get(key);
  if (!list) {
    const baseSpec = parseChord(spec.name.slice(0, spec.name.lastIndexOf('/')));
    const base = baseSpec ? (getDictionary(capo).bySignature.get(baseSpec.signature) ?? []) : [];
    list = deriveSlashVoicings(base, spec, capo);
    slashCache.set(key, list);
  }
  return list;
}

/**
 * Bentuk terverifikasi untuk chord yang ditulis, dimainkan dengan capo.
 * Slash chord: bentuk template ditambah turunan dari chord dasarnya.
 * Setiap hasil divalidasi ulang terhadap ejaan chord yang diminta.
 */
export function lookupChord(name: string, capo = 0): Lookup {
  const spec = parseChord(name);
  if (!spec) return { spec: null, voicings: [] };
  const fromTemplates = getDictionary(capo).bySignature.get(spec.signature) ?? [];
  const have = new Set(fromTemplates.map((v) => formatFrets(v.frets)));
  const derived = slashVoicings(spec, capo).filter((v) => !have.has(formatFrets(v.frets)));
  const voicings = [...fromTemplates, ...derived]
    .filter((v) => validateShape(v, spec, capo).length === 0)
    .sort((a, b) => a.handPos - b.handPos || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { spec, voicings };
}
