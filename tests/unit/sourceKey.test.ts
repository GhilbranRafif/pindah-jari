import { describe, expect, it } from 'vitest';
import type { Song } from '../../src/core/parser';
import { sourceKey } from '../../src/storage/sourceKey';

const song = (title: string, artist = 'Rex Orange County'): Song => ({ title, artist, sections: [], warnings: [] });

describe('sourceKey: lagu yang sama tidak diimpor dobel', () => {
  it('alamat UG panjang, pendek, dan dengan query adalah lagu yang sama', () => {
    const k = sourceKey('ultimate-guitar', 'https://tabs.ultimate-guitar.com/tab/rex-orange-county/best-friend-chords-1869434', song('Best Friend'));
    expect(sourceKey('ultimate-guitar', 'https://tabs.ultimate-guitar.com/tab/1869434', song('Best Friend'))).toBe(k);
    expect(sourceKey('ultimate-guitar', 'https://tabs.ultimate-guitar.com/tab/rex-orange-county/best-friend-chords-1869434?app_utm=x', song('Best Friend'))).toBe(k);
    expect(sourceKey('ultimate-guitar', 'https://tabs.ultimate-guitar.com/tab/rex-orange-county/best-friend-chords-999', song('Best Friend'))).not.toBe(k);
  });

  it('PDF dengan nama file dan judul sama adalah lagu yang sama; teks pakai judul + artis', () => {
    expect(sourceKey('pdf', 'Pelan Saja.pdf', song('Pelan Saja'))).toBe(sourceKey('pdf', 'pelan saja.pdf', song('Pelan Saja ')));
    expect(sourceKey('pdf', 'a.pdf', song('X'))).not.toBe(sourceKey('pdf', 'b.pdf', song('X')));
    expect(sourceKey('teks', undefined, song('Lagu', 'A'))).not.toBe(sourceKey('teks', undefined, song('Lagu', 'B')));
  });
});
