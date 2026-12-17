/**
 * Cadangan: teks tempel berformat chord-di-atas-lirik. Tanpa info font, sehingga
 * baris chord hanya dikenali bila SEMUA tokennya lolos tata bahasa chord.
 */
import { applySheetCapo } from './capo';
import { parseChord } from '../music/chordName';
import { assembleSections, tokenize, type ClassifiedLine } from './assemble';
import type { Song } from './song';

const SECTION_WORDS =
  /^(intro|verse|chorus|pre-?chorus|bridge|outro|interlude|solo|refrain|reff?|instrumental|coda|hook|ending|bait|tag|break)(\s*\d+)?$/i;

function headerName(line: string): string | null {
  const t = line.trim();
  const bracket = /^\[([^\]]+)\]:?$/.exec(t);
  if (bracket) return bracket[1]!.trim();
  const plain = t.replace(/:$/, '');
  return SECTION_WORDS.test(plain) ? plain : null;
}

export function parseChordText(text: string, meta: { title?: string; artist?: string } = {}): Song {
  const lines: ClassifiedLine[] = [];
  for (const raw of text.replace(/\t/g, '    ').split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (line.trim() === '') {
      lines.push({ kind: 'break' });
      continue;
    }
    const header = headerName(line);
    if (header) {
      lines.push({ kind: 'header', name: header });
      continue;
    }
    const tokens = tokenize(line);
    if (tokens.every((t) => parseChord(t.text))) {
      lines.push({ kind: 'chords', chords: tokens.map((t) => ({ name: t.text, col: t.index })) });
    } else {
      lines.push({ kind: 'lyric', text: line });
    }
  }
  return applySheetCapo({
    title: meta.title ?? '',
    artist: meta.artist ?? '',
    sections: assembleSections(lines),
    warnings: [],
  });
}
