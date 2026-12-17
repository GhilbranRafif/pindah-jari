/**
 * Tata letak PDF Ultimate Guitar -> lagu terstruktur.
 * Langkah: judul/artis dari baris teratas halaman 1, pisah kolom, kelompokkan
 * baris per y, hitung kolom karakter dari x (font monospace), klasifikasi baris.
 */
import { applySheetCapo } from './capo';
import { parseChord } from '../music/chordName';
import { assembleSections, tokenize, type ClassifiedLine } from './assemble';
import type { PdfPageText, PdfTextItem } from './pdfExtract';
import type { ChordPlacement, Song } from './song';

/** Toleransi y untuk item pada baris yang sama (pt). */
const SAME_LINE_Y = 2;
/** Celah horizontal minimum antar kolom halaman (pt). */
const COLUMN_GAP = 12;
/** Jarak baris lebih dari ini x tinggi baris normal dianggap jeda bait. */
const BREAK_FACTOR = 1.35;

interface TextLine {
  y: number;
  items: PdfTextItem[];
}

const ORANGE: [number, number, number] = [0xab, 0x67, 0x33];

/** Sinyal tambahan: warna oranye chord UG (toleran terhadap variasi kecil). */
export function isChordOrange(color: string | null): boolean {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return false;
  const rgb = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));
  return rgb.every((v, i) => Math.abs(v - ORANGE[i]!) <= 40);
}

function groupLines(items: readonly PdfTextItem[]): TextLine[] {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: TextLine[] = [];
  for (const it of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(it.y - last.y) <= SAME_LINE_Y) last.items.push(it);
    else lines.push({ y: it.y, items: [it] });
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x);
  return lines;
}

/** Pisah item menjadi kolom halaman berdasarkan celah horizontal yang kosong. */
function splitColumns(items: readonly PdfTextItem[]): PdfTextItem[][] {
  const spans = items.map((it) => [it.x, it.x + it.width] as const).sort((a, b) => a[0] - b[0]);
  const bounds: [number, number][] = [];
  for (const [a, b] of spans) {
    const last = bounds[bounds.length - 1];
    if (last && a <= last[1] + COLUMN_GAP) last[1] = Math.max(last[1], b);
    else bounds.push([a, b]);
  }
  return bounds.map(([a, b]) => items.filter((it) => it.x >= a && it.x <= b));
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
}

/** Tempatkan potongan teks pada kolom karakternya. */
function placeText(parts: { col: number; text: string }[]): string {
  let out = '';
  for (const p of parts) {
    if (out.length < p.col) out = out.padEnd(p.col, ' ');
    else if (out.length > p.col && out.length > 0 && !out.endsWith(' ')) out += ' ';
    out += p.text;
  }
  return out.trimEnd();
}

function classifyColumn(items: PdfTextItem[], warnings: string[]): ClassifiedLine[] {
  const mono = items.filter((it) => it.mono);
  const origin = Math.min(...(mono.length ? mono : items).map((it) => it.x));
  const widths = mono
    .filter((it) => it.str.length >= 3)
    .map((it) => it.width / it.str.length);
  const charW = median(widths.length ? widths : mono.map((it) => it.width / Math.max(1, it.str.length))) || 6;
  const colOf = (x: number) => Math.max(0, Math.round((x - origin) / charW));

  const lines = groupLines(items);
  const gaps = lines.slice(1).map((l, i) => l.y - lines[i]!.y);
  const lineH = Math.min(...gaps.filter((g) => g > SAME_LINE_Y), Infinity);

  const out: ClassifiedLine[] = [];
  lines.forEach((line, i) => {
    if (i > 0 && Number.isFinite(lineH) && line.y - lines[i - 1]!.y > lineH * BREAK_FACTOR) {
      out.push({ kind: 'break' });
    }
    const text = line.items.map((it) => it.str).join(' ').trim();
    const allMono = line.items.every((it) => it.mono);
    const allBold = line.items.every((it) => it.bold);

    if (!allMono) {
      if (allBold) out.push({ kind: 'header', name: text });
      else warnings.push(`Baris info dilewati: "${text}"`);
      return;
    }

    const tokens = line.items.flatMap((it) =>
      tokenize(it.str).map((t) => ({ text: t.text, col: colOf(it.x) + t.index, item: it })),
    );
    // Syarat chord: (1) font tebal monospace, (2) tata bahasa chord, (3) seluruh baris chord.
    if (allBold && tokens.length > 0) {
      const chords: ChordPlacement[] = [];
      const bad: string[] = [];
      for (const t of tokens) {
        if (parseChord(t.text)) chords.push({ name: t.text, col: t.col });
        else bad.push(t.text);
      }
      if (bad.length === 0) {
        const notOrange = tokens.filter((t) => t.item.color !== null && !isChordOrange(t.item.color));
        if (notOrange.length) {
          warnings.push(`Chord dengan warna tak biasa: ${notOrange.map((t) => t.text).join(' ')}`);
        }
        out.push({ kind: 'chords', chords });
        return;
      }
      warnings.push(`Baris tebal bukan chord (token tak dikenali: ${bad.join(' ')}): "${text}"`);
    }
    out.push({ kind: 'lyric', text: placeText(tokens.length ? lyricParts(line, colOf) : []) });
  });
  return out;
}

function lyricParts(line: TextLine, colOf: (x: number) => number) {
  return line.items.map((it) => ({ col: colOf(it.x), text: it.str.trimEnd() }));
}

export function layoutSong(pages: readonly PdfPageText[]): Song {
  const warnings: string[] = [];
  let title = '';
  let artist = '';
  const classified: ClassifiedLine[] = [];

  pages.forEach((page, p) => {
    let items = page.items.filter((it) => it.str.trim() !== '');
    if (p === 0 && items.length) {
      const top = Math.min(...items.map((it) => it.y));
      const head = items.filter((it) => Math.abs(it.y - top) <= SAME_LINE_Y);
      // Baris judul UG: judul tebal + artis biasa, atau teks tebal lebih besar dari judul bagian.
      const otherBold = items.filter((it) => !head.includes(it) && it.bold && !it.mono).map((it) => it.height);
      const hasArtist = head.some((it) => !it.bold);
      const larger =
        otherBold.length > 0 && Math.max(...head.map((it) => it.height)) > median(otherBold) * 1.2;
      if (head.every((it) => !it.mono) && (hasArtist || larger)) {
        title = head.filter((it) => it.bold).map((it) => it.str.trim()).join(' ');
        artist = head.filter((it) => !it.bold).map((it) => it.str.trim()).join(' ');
        items = items.filter((it) => !head.includes(it));
      }
    }
    for (const col of splitColumns(items)) {
      if (classified.length) classified.push({ kind: 'break' });
      classified.push(...classifyColumn(col, warnings));
    }
  });

  return applySheetCapo({ title, artist, sections: assembleSections(classified), warnings });
}
