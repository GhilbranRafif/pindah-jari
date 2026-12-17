/**
 * Format teks Ultimate Guitar dari bookmarklet: baris dibungkus [tab]..[/tab],
 * chord ditandai [ch]..[/ch], judul bagian seperti [Verse 1].
 * Tanda [ch] menggantikan sinyal font tebal di PDF; chord tetap harus lolos
 * tata bahasa chord.
 */
import { parseChord } from '../music/chordName';
import { assembleSections, tokenize, type ClassifiedLine } from './assemble';
import { withSourceCapo, type ChordPlacement, type Song } from './song';

/** Pesan dari bookmarklet (lihat src/ui/bookmarklet.ts). */
export interface UgMessage {
  type: 'pindah-jari:lagu';
  v: 1;
  title: string;
  artist: string;
  /** Tipe lagu di UG; hanya "Chords" yang diterima. */
  tabType: string;
  content: string;
  capo: number;
  url: string;
}

/** Batas wajar panjang teks lagu, menolak kiriman yang aneh. */
const MAX_CONTENT = 200_000;

/** Origin yang boleh mengirim lagu: ultimate-guitar.com dan subdomainnya (https). */
export function isUltimateGuitarOrigin(origin: string): boolean {
  return /^https:\/\/([a-z0-9-]+\.)*ultimate-guitar\.com$/.test(origin);
}

export type UgParseResult = { ok: true; song: Song; url: string } | { ok: false; error: string };

/** Periksa bentuk pesan (data dari jendela lain, jadi tidak dipercaya) lalu parse. */
export function songFromUgMessage(data: unknown): UgParseResult {
  if (typeof data !== 'object' || data === null) return { ok: false, error: 'Kiriman tidak dikenali.' };
  const m = data as Partial<Record<keyof UgMessage, unknown>>;
  if (m.type !== 'pindah-jari:lagu') return { ok: false, error: 'Kiriman tidak dikenali.' };
  if (m.v !== 1) return { ok: false, error: 'Versi bookmarklet tidak cocok. Pasang ulang bookmarklet dari halaman Impor.' };
  if (m.tabType !== 'Chords') {
    return { ok: false, error: `Hanya lagu tipe Chords dari komunitas yang didukung (lagu ini: ${String(m.tabType)}).` };
  }
  if (typeof m.content !== 'string' || m.content.trim() === '') return { ok: false, error: 'Lagu ini tidak berisi teks chord.' };
  if (m.content.length > MAX_CONTENT) return { ok: false, error: 'Teks lagu terlalu panjang.' };
  const str = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 200) : '');
  const capo = typeof m.capo === 'number' && Number.isInteger(m.capo) && m.capo > 0 && m.capo < 13 ? m.capo : 0;
  const song = parseUgContent(m.content, { title: str(m.title), artist: str(m.artist), capo });
  return { ok: true, song, url: str(m.url) };
}

const TAG = /\[(\/?)(ch|tab)\]/g;
const HEADER = /^\[([^\]]+)\]$/;
/** Tanda ulang/pemisah yang boleh menumpang di baris chord, mis. "x2", "|". */
const REPEAT_MARK = /^(\(?x\d+\)?|\(?\d+x\)?|\|+|-+|\/+|%|\.{2,}|\(|\))$/i;

interface ParsedLine {
  /** Teks baris tanpa tag. */
  plain: string;
  /** Rentang [mulai, akhir) teks yang ada di dalam [ch]. */
  chordSpans: [number, number][];
}

function stripTags(raw: string): ParsedLine {
  let plain = '';
  let last = 0;
  let open = -1;
  const chordSpans: [number, number][] = [];
  for (const m of raw.matchAll(TAG)) {
    plain += raw.slice(last, m.index);
    last = m.index + m[0].length;
    if (m[2] !== 'ch') continue;
    if (m[1] === '') open = plain.length;
    else if (open >= 0) {
      chordSpans.push([open, plain.length]);
      open = -1;
    }
  }
  plain += raw.slice(last);
  return { plain: plain.trimEnd(), chordSpans };
}

function classify(raw: string, warnings: string[]): ClassifiedLine[] {
  const { plain, chordSpans } = stripTags(raw.replace(/\t/g, '    '));
  if (plain.trim() === '') return [{ kind: 'break' }];
  if (chordSpans.length === 0) {
    const header = HEADER.exec(plain.trim());
    return [header ? { kind: 'header', name: header[1]!.trim() } : { kind: 'lyric', text: plain }];
  }

  const chords: ChordPlacement[] = [];
  const rejected: string[] = [];
  const unknown: string[] = [];
  let leftover = plain;
  for (const [a, b] of chordSpans) {
    const name = plain.slice(a, b).trim();
    const col = a + (plain.slice(a, b).length - plain.slice(a, b).trimStart().length);
    if (name && parseChord(name)) chords.push({ name, col });
    else if (name && /^[A-G]/.test(name)) {
      // Ditulis penulis sebagai chord tetapi tak dikenali: tetap tampil dan ditandai
      // "belum ada bentuk terverifikasi" (tidak dibuang diam-diam, tidak ditebak).
      chords.push({ name, col });
      unknown.push(name);
    } else if (name) rejected.push(name);
    leftover = leftover.slice(0, a) + ' '.repeat(b - a) + leftover.slice(b);
  }
  if (rejected.length) warnings.push(`Bukan chord, dilewati: ${rejected.join(' ')}`);
  if (unknown.length) warnings.push(`Chord tak dikenali, ditandai belum ada bentuk terverifikasi: ${unknown.join(' ')}`);

  const words = tokenize(leftover).filter((t) => !REPEAT_MARK.test(t.text));
  if (words.length === 0) return chords.length ? [{ kind: 'chords', chords }] : [];
  // Chord menyisip di tengah lirik: chord di atas, sisa teks sebagai lirik.
  const lyric = leftover.trimEnd();
  return chords.length ? [{ kind: 'chords', chords }, { kind: 'lyric', text: lyric }] : [{ kind: 'lyric', text: lyric }];
}

export function parseUgContent(
  content: string,
  meta: { title?: string; artist?: string; capo?: number } = {},
): Song {
  const warnings: string[] = [];
  const lines = content.split(/\r?\n/).flatMap((raw) => classify(raw, warnings));
  const song: Song = {
    title: meta.title ?? '',
    artist: meta.artist ?? '',
    sections: assembleSections(lines),
    warnings: [...new Set(warnings)],
  };
  // Chord UG ditulis relatif capo penulis; simpan sebagai bunyi asli.
  return meta.capo ? withSourceCapo(song, meta.capo) : song;
}
