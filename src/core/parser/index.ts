import { layoutSong } from './layout';
import { extractPdfText, type PdfJsLib } from './pdfExtract';
import type { Song } from './song';

export type { Song, SongLine, SongSection, ChordPlacement } from './song';
export { chordOccurrences, chordSequence, uniqueChords, withSourceCapo } from './song';
export type { ChordOccurrence } from './song';
export { parseChordText } from './textFallback';
export { isUltimateGuitarOrigin, parseUgContent, songFromUgMessage } from './ultimateGuitar';
export type { UgMessage, UgParseResult } from './ultimateGuitar';
export type { PdfJsLib } from './pdfExtract';

/** PDF Ultimate Guitar -> lagu terstruktur. */
export async function parseUltimateGuitarPdf(data: Uint8Array, pdfjs: PdfJsLib): Promise<Song> {
  return layoutSong(await extractPdfText(data, pdfjs));
}
export { applySheetCapo, capoInLine } from './capo';
