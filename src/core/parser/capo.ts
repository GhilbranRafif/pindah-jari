import { withSourceCapo, type Song } from './song';

/** "Capo: 2nd fret", "Capo 3", "capo on 4th fret", "Capo: No capo", "Capo II"? (angka romawi tidak). */
const CAPO_LINE = /^\s*(?:capo\s*[:\-]?\s*(?:on\s+)?(?:fret\s*)?(\d{1,2})(?:st|nd|rd|th)?(?:\s*fret)?|capo\s*[:\-]?\s*(?:no\s+capo|none|tanpa(?:\s+capo)?)|no\s+capo|tanpa\s+capo)\s*$/i;

/** Capo yang tertulis pada satu baris teks lembar; null bila baris itu bukan keterangan capo. */
export function capoInLine(line: string): number | null {
  const m = CAPO_LINE.exec(line);
  if (!m) return null;
  const n = m[1] === undefined ? 0 : Number(m[1]);
  return n >= 0 && n <= 11 ? n : null;
}

/**
 * Keterangan capo di lembar (baris lirik tanpa chord seperti "Capo: 2nd fret") dipakai sebagai
 * capo lembar: chord digeser ke bunyi asli dan barisnya dibuang dari lirik. Tidak ada keterangan:
 * lagu tidak diubah dan sourceCapo tetap kosong (UI menulis "capo tidak tertulis").
 */
export function applySheetCapo(song: Song): Song {
  let found: number | null = null;
  const sections = song.sections.map((s) => ({
    ...s,
    lines: s.lines.filter((l) => {
      if (found !== null || l.chords.length > 0) return true;
      const c = capoInLine(l.lyric);
      if (c === null) return true;
      found = c;
      return false;
    }),
  }));
  if (found === null) return song;
  // Bagian yang hanya berisi baris capo (biasanya kepala lembar) ikut dibuang agar tidak menyisakan ruang kosong.
  const kept = sections.filter((s) => s.name || s.lines.length > 0);
  return { ...withSourceCapo({ ...song, sections: kept }, found), sourceCapo: found };
}
