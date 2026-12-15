import type { ChordPlacement, Song, SongLine, SongSection } from './song';

/** Baris yang sudah diklasifikasi, sebelum disusun menjadi lagu. */
export type ClassifiedLine =
  | { kind: 'header'; name: string }
  | { kind: 'chords'; chords: ChordPlacement[] }
  | { kind: 'lyric'; text: string }
  | { kind: 'break' };

/**
 * Susun baris terklasifikasi menjadi bagian dan baris lagu: baris chord dipasangkan
 * dengan baris lirik tepat di bawahnya; tanpa lirik di bawahnya = baris instrumental.
 */
export function assembleSections(lines: readonly ClassifiedLine[]): SongSection[] {
  const sections: SongSection[] = [];
  let current: SongSection | null = null;
  let pendingBreak = false;

  const push = (line: Omit<SongLine, 'breakBefore'>) => {
    if (!current) {
      current = { name: '', lines: [] };
      sections.push(current);
    }
    current.lines.push({ ...line, breakBefore: pendingBreak && current.lines.length > 0 });
    pendingBreak = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    switch (l.kind) {
      case 'header':
        current = { name: l.name, lines: [] };
        sections.push(current);
        pendingBreak = false;
        break;
      case 'break':
        pendingBreak = true;
        break;
      case 'lyric':
        push({ lyric: l.text, chords: [] });
        break;
      case 'chords': {
        const next = lines[i + 1];
        if (next?.kind === 'lyric') {
          push({ lyric: next.text, chords: l.chords });
          i++;
        } else {
          push({ lyric: '', chords: l.chords });
        }
        break;
      }
    }
  }
  return sections.filter((s) => s.lines.length > 0 || s.name !== '');
}

export function emptySong(): Song {
  return { title: '', artist: '', sections: [], warnings: [] };
}

/** Pisah string menjadi token bukan-spasi beserta indeks karakternya. */
export function tokenize(s: string): { text: string; index: number }[] {
  const out: { text: string; index: number }[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) out.push({ text: m[0], index: m.index });
  return out;
}
