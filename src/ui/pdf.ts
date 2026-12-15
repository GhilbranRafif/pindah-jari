import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { parseUltimateGuitarPdf, type PdfJsLib, type Song } from '../core/parser';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** Baca PDF pilihan pengguna di browser (tanpa jaringan). */
export async function importPdfFile(file: File): Promise<Song> {
  const data = new Uint8Array(await file.arrayBuffer());
  return parseUltimateGuitarPdf(data, pdfjs as unknown as PdfJsLib);
}
