import type { Song } from '../core/parser';
import type { SongSource } from './db';

/**
 * Kunci asal lagu: impor kedua dari sumber yang sama memperbarui lagu lama, tidak membuat salinan.
 * - Ultimate Guitar: nomor tab di akhir alamat, sehingga /tab/artis/lagu-chords-123 dan /tab/123 sama.
 * - PDF: nama file + judul. Teks tempel: judul + artis.
 */
export function sourceKey(source: SongSource, fileName: string | undefined, song: Song): string {
  const norm = (s: string | undefined) => (s ?? '').trim().toLowerCase();
  if (source === 'ultimate-guitar' && fileName) {
    try {
      const u = new URL(fileName);
      const id = /(\d+)\/?$/.exec(u.pathname)?.[1];
      return id ? `ug:${id}` : `ug:${u.host}${u.pathname.replace(/\/$/, '')}`;
    } catch {
      return `ug:${fileName}`;
    }
  }
  if (source === 'pdf') return `pdf:${norm(fileName)}|${norm(song.title)}`;
  return `${source}:${norm(song.title)}|${norm(song.artist)}`;
}
