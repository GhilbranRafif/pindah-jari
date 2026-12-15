import { describe, expect, it } from 'vitest';
import { groupByArtist, normalize, recentSongs, searchSongs, type SongSummary } from '../../src/core/library/search';

let t = 0;
const song = (title: string, artist: string): SongSummary => ({ id: `${title}|${artist}`, title, artist, openedAt: ++t });

const LIB = [
  song('Wonderwall', 'Oasis'),
  song("Don't Look Back in Anger", 'Oasis'),
  song('Halo', 'Beyoncé'),
  song('Pelan Saja', 'Rombongan Senja'),
  song('Sempurna', 'Andra and the Backbone'),
  song('Tanpa artis lagu', ''),
  song('Lagu Angka', '5 Seconds of Summer'),
  song('Oasis di Gurun', 'Penyanyi Lain'),
];
const titles = (xs: SongSummary[]) => xs.map((x) => x.title);

describe('pencarian pustaka', () => {
  it('normalize membuang aksen, tanda baca, dan huruf besar', () => {
    expect(normalize("  Beyoncé — Don't  ")).toBe('beyonce don t');
  });

  it('semua kata harus cocok di judul atau artis, urutan bebas', () => {
    expect(titles(searchSongs(LIB, 'oas wonder'))).toEqual(['Wonderwall']);
    expect(titles(searchSongs(LIB, 'wonder oas'))).toEqual(['Wonderwall']);
    expect(searchSongs(LIB, 'oasis xyz')).toEqual([]);
  });

  it('tanpa aksen tetap ketemu', () => {
    expect(titles(searchSongs(LIB, 'beyonce'))).toEqual(['Halo']);
  });

  it('cocok di judul lebih dulu daripada cocok di artis', () => {
    expect(titles(searchSongs(LIB, 'oasis'))[0]).toBe('Oasis di Gurun');
  });

  it('kueri kosong = semua lagu, terakhir dibuka lebih dulu', () => {
    expect(searchSongs(LIB, '  ')[0]!.title).toBe('Oasis di Gurun');
    expect(titles(recentSongs(LIB, 2))).toEqual(['Oasis di Gurun', 'Lagu Angka']);
  });
});

describe('kelompok per artis', () => {
  const groups = groupByArtist(LIB);

  it('urut A-Z, artis berawalan angka lalu "Tanpa artis" di akhir', () => {
    expect(groups.map((g) => g.artist)).toEqual([
      'Andra and the Backbone',
      'Beyoncé',
      'Oasis',
      'Penyanyi Lain',
      'Rombongan Senja',
      '5 Seconds of Summer',
      'Tanpa artis',
    ]);
    expect(groups.map((g) => g.letter)).toEqual(['A', 'B', 'O', 'P', 'R', '#', '#']);
  });

  it('lagu dalam satu artis urut judul', () => {
    expect(titles(groups.find((g) => g.artist === 'Oasis')!.songs)).toEqual(["Don't Look Back in Anger", 'Wonderwall']);
  });

  it('nama artis beda huruf besar/aksen digabung', () => {
    const g = groupByArtist([song('A', 'Oasis'), song('B', 'OASIS'), song('C', 'oasis ')]);
    expect(g).toHaveLength(1);
    expect(g[0]!.songs).toHaveLength(3);
  });

  it('5000 lagu: cari dan kelompokkan tetap cepat', () => {
    const many = Array.from({ length: 5000 }, (_, i) => song(`Lagu ${i}`, `Artis ${i % 300}`));
    const t0 = performance.now();
    searchSongs(many, 'artis 12 lagu');
    groupByArtist(many);
    expect(performance.now() - t0).toBeLessThan(200);
  });
});
