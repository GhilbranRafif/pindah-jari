/**
 * Ekstraksi teks PDF dengan pdf.js: teks, posisi, nama font asli, dan warna isi.
 * Modul pdf.js disuntikkan pemanggil (build legacy di Node/tes, build biasa di
 * browser), sehingga modul ini tidak bergantung lingkungan.
 */

export interface PdfTextItem {
  str: string;
  /** x kiri dalam pt. */
  x: number;
  /** Garis dasar dari atas halaman dalam pt (y membesar ke bawah). */
  y: number;
  width: number;
  height: number;
  /** Nama font asli tanpa prefiks subset, mis. "Consolas-Bold". */
  font: string;
  bold: boolean;
  mono: boolean;
  /** Warna isi "#rrggbb" bila bisa diambil dari operator list, selain itu null. */
  color: string | null;
}

export interface PdfPageText {
  width: number;
  height: number;
  items: PdfTextItem[];
}

// Bentuk minimal API pdf.js yang dipakai (menghindari ketergantungan tipe ke build tertentu).
interface PdfJsTextItem { str: string; transform: number[]; width: number; height: number; fontName: string }
interface PdfJsGlyph { unicode?: string }
interface PdfJsPage {
  getViewport(o: { scale: number }): { width: number; height: number };
  getTextContent(): Promise<{ items: unknown[] }>;
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>;
  commonObjs: { get(id: string): unknown };
}
interface PdfJsDoc { numPages: number; getPage(n: number): Promise<PdfJsPage> }
export interface PdfJsLib {
  getDocument(src: Record<string, unknown>): { promise: Promise<PdfJsDoc>; destroy(): Promise<void> };
  OPS: Record<string, number>;
}

const BOLD = /bold|black|heavy|semibold|demibold/i;
const MONO = /consolas|mono|courier|menlo|monaco|inconsolata|lucida ?console/i;

function cleanFontName(name: string): string {
  return name.replace(/^[A-Z]{6}\+/, '');
}

/** Warna per karakter tak-spasi, berurutan seperti di content stream. */
function colorStream(
  ops: { fnArray: number[]; argsArray: unknown[][] },
  OPS: Record<string, number>,
): { chars: string; colors: string[] } {
  let color = '#000000';
  let chars = '';
  const colors: string[] = [];
  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i];
    if (fn === OPS.setFillRGBColor && typeof args?.[0] === 'string') {
      color = args[0].toLowerCase();
    } else if (fn === OPS.showText && Array.isArray(args?.[0])) {
      for (const g of args[0] as (PdfJsGlyph | number | null)[]) {
        if (!g || typeof g === 'number' || !g.unicode) continue;
        for (const ch of g.unicode) {
          if (/\s/.test(ch)) continue;
          chars += ch;
          colors.push(color);
        }
      }
    }
  });
  return { chars, colors };
}

export async function extractPdfText(data: Uint8Array, pdfjs: PdfJsLib): Promise<PdfPageText[]> {
  const task = pdfjs.getDocument({
    data,
    fontExtraProperties: true,
    disableFontFace: true,
    useSystemFonts: false,
    isEvalSupported: false,
  });
  try {
    const doc = await task.promise;
    const pages: PdfPageText[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const { width, height } = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const ops = await page.getOperatorList();
      const stream = colorStream(ops, pdfjs.OPS);

      const fonts = new Map<string, { name: string; mono: boolean }>();
      const fontOf = (id: string) => {
        let f = fonts.get(id);
        if (!f) {
          let name = id;
          let mono = false;
          try {
            const o = page.commonObjs.get(id) as { name?: string; isMonospace?: boolean };
            name = cleanFontName(o.name ?? id);
            mono = !!o.isMonospace || MONO.test(name);
          } catch {
            /* font belum dimuat: biarkan nama id */
          }
          f = { name, mono };
          fonts.set(id, f);
        }
        return f;
      };

      const items: PdfTextItem[] = [];
      let cursor = 0;
      let aligned = true;
      for (const raw of content.items as PdfJsTextItem[]) {
        if (typeof raw.str !== 'string' || raw.str.trim() === '') continue;
        const font = fontOf(raw.fontName);
        // Cocokkan karakter item dengan aliran operator untuk mengambil warnanya.
        let color: string | null = null;
        const compact = raw.str.replace(/\s/g, '');
        if (aligned && stream.chars.startsWith(compact, cursor)) {
          color = stream.colors[cursor] ?? null;
          cursor += compact.length;
        } else {
          aligned = false;
        }
        items.push({
          str: raw.str,
          x: raw.transform[4]!,
          y: height - raw.transform[5]!,
          width: raw.width,
          height: raw.height,
          font: font.name,
          bold: BOLD.test(font.name),
          mono: font.mono,
          color,
        });
      }
      if (!aligned) for (const it of items) it.color = null; // jangan pakai warna separuh benar
      pages.push({ width, height, items });
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
