/**
 * Pencarian dan pengelompokan pustaka lagu. Bekerja pada data ringkas
 * (judul, artis), bukan isi lagu, sehingga tetap instan untuk ribuan lagu.
 */

export interface SongSummary {
  id: string;
  title: string;
  artist: string;
  openedAt: number;
}

/** Huruf kecil tanpa aksen, spasi dirapikan: "Beyoncé  Knowles" -> "beyonce knowles". */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const NO_ARTIST = 'Tanpa artis';
const NO_TITLE = 'Tanpa judul';

export function artistLabel(s: { artist: string }): string {
  return s.artist.trim() || NO_ARTIST;
}

export function titleLabel(s: { title: string }): string {
  return s.title.trim() || NO_TITLE;
}

/**
 * Skor kecocokan satu kata terhadap teks (makin kecil makin baik), null = tidak cocok.
 * 0 = awal teks, 1 = awal kata, 2 = di tengah kata.
 */
function tokenScore(text: string, token: string): number | null {
  const i = text.indexOf(token);
  if (i < 0) return null;
  if (i === 0) return 0;
  if (text.includes(` ${token}`)) return 1;
  return 2;
}

/**
 * Cari lagu: setiap kata pencarian harus cocok dengan judul atau artis
 * (urutan kata bebas, mis. "oas wonder"). Diurutkan: cocok di judul lebih dulu,
 * lalu posisi kecocokan, lalu yang terakhir dibuka.
 */
export function searchSongs<T extends SongSummary>(songs: readonly T[], query: string): T[] {
  const tokens = normalize(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return [...songs].sort((a, b) => b.openedAt - a.openedAt);
  const scored: { song: T; score: number }[] = [];
  for (const song of songs) {
    const title = normalize(song.title);
    const artist = normalize(song.artist);
    let score = 0;
    let ok = true;
    for (const t of tokens) {
      const inTitle = tokenScore(title, t);
      const inArtist = tokenScore(artist, t);
      if (inTitle === null && inArtist === null) {
        ok = false;
        break;
      }
      // Judul diutamakan: cocok di artis mendapat tambahan 3.
      score += Math.min(inTitle ?? Infinity, (inArtist ?? Infinity) + 3);
    }
    if (ok) scored.push({ song, score });
  }
  return scored.sort((a, b) => a.score - b.score || b.song.openedAt - a.song.openedAt).map((s) => s.song);
}

export interface ArtistGroup<T> {
  artist: string;
  /** Huruf penanda untuk lompatan A-Z ("#" untuk angka/simbol). */
  letter: string;
  songs: T[];
}

const collator = new Intl.Collator('id', { sensitivity: 'base', numeric: true });

/** Kelompokkan per artis (A-Z, "Tanpa artis" paling akhir), lagu diurutkan per judul. */
export function groupByArtist<T extends SongSummary>(songs: readonly T[]): ArtistGroup<T>[] {
  const byKey = new Map<string, ArtistGroup<T>>();
  for (const s of songs) {
    const artist = artistLabel(s);
    const key = s.artist.trim() ? normalize(artist) : '￿';
    let g = byKey.get(key);
    if (!g) {
      const first = normalize(artist).charAt(0).toUpperCase();
      g = { artist, letter: s.artist.trim() && /[A-Z]/.test(first) ? first : '#', songs: [] };
      byKey.set(key, g);
    }
    g.songs.push(s);
  }
  const groups = [...byKey.entries()].sort(([a, ga], [b, gb]) => {
    if (a === '￿' || b === '￿') return a === b ? 0 : a === '￿' ? 1 : -1;
    if ((ga.letter === '#') !== (gb.letter === '#')) return ga.letter === '#' ? 1 : -1;
    return collator.compare(ga.artist, gb.artist);
  });
  for (const [, g] of groups) g.songs.sort((a, b) => collator.compare(titleLabel(a), titleLabel(b)));
  return groups.map(([, g]) => g);
}

/** Lagu yang terakhir dibuka. */
export function recentSongs<T extends SongSummary>(songs: readonly T[], n: number): T[] {
  return [...songs].sort((a, b) => b.openedAt - a.openedAt).slice(0, n);
}
