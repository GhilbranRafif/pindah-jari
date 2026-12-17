/**
 * Penyimpanan lokal (IndexedDB). Semua data lagu, termasuk lirik, dan riwayat
 * latihan hanya tersimpan di browser pengguna.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { PlanOptions } from '../core/optimizer/plan';
import { uniqueChords, type Song } from '../core/parser';
import type { PlaySettings } from '../core/play/autoscroll';
import type { PracticeRecord } from '../core/practice/session';
import { sourceKey } from './sourceKey';

export type SongSource = 'pdf' | 'teks' | 'ultimate-guitar';

export interface StoredSong {
  id: string;
  song: Song;
  source: SongSource;
  /** Nama file PDF, atau alamat halaman UG untuk lagu dari bookmarklet. */
  fileName?: string;
  importedAt: number;
  openedAt: number;
  options: PlanOptions;
  /** Pengaturan mode Main; tidak ada pada lagu lama. */
  play?: PlaySettings;
}

/** Data ringkas untuk pustaka; isi lagu (lirik) hanya dimuat saat lagu dibuka. */
export interface SongMeta {
  id: string;
  title: string;
  artist: string;
  openedAt: number;
  importedAt: number;
  source: SongSource;
  /** Jumlah chord unik. */
  chordCount: number;
  sourceCapo: number;
  /** Lihat sourceKey: lagu dengan kunci sama dianggap lagu yang sama. */
  sourceKey: string;
}

export function songMeta(s: StoredSong): SongMeta {
  return {
    id: s.id,
    title: s.song.title,
    artist: s.song.artist,
    openedAt: s.openedAt,
    importedAt: s.importedAt,
    source: s.source,
    chordCount: uniqueChords(s.song).length,
    sourceCapo: s.song.sourceCapo ?? 0,
    sourceKey: sourceKey(s.source, s.fileName, s.song),
  };
}

interface Schema extends DBSchema {
  songs: { key: string; value: StoredSong; indexes: { openedAt: number } };
  meta: { key: string; value: SongMeta };
  practice: { key: string; value: PracticeRecord; indexes: { songId: string } };
}

const DB_NAME = 'pindah-jari';
let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;

function db(): Promise<IDBPDatabase<Schema>> {
  dbPromise ??= openDB<Schema>(DB_NAME, 4, {
    async upgrade(d, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) {
        const store = d.createObjectStore('songs', { keyPath: 'id' });
        store.createIndex('openedAt', 'openedAt');
      }
      if (oldVersion < 2) {
        const practice = d.createObjectStore('practice', { keyPath: 'id' });
        practice.createIndex('songId', 'songId');
      }
      if (oldVersion < 3) d.createObjectStore('meta', { keyPath: 'id' });
      if (oldVersion < 4) {
        // Data ringkas (dipisah agar pustaka tidak memuat lirik) dihitung ulang: v4 menambah sourceKey.
        const meta = tx.objectStore('meta');
        for (const s of await tx.objectStore('songs').getAll()) await meta.put(songMeta(s));
      }
    },
  });
  return dbPromise;
}

/** Data ringkas semua lagu, yang terakhir dibuka lebih dulu. */
export async function listSongMeta(): Promise<SongMeta[]> {
  const all = await (await db()).getAll('meta');
  return all.sort((a, b) => b.openedAt - a.openedAt);
}

export async function getSong(id: string): Promise<StoredSong | undefined> {
  return (await db()).get('songs', id);
}

export async function saveSong(s: StoredSong): Promise<void> {
  const tx = (await db()).transaction(['songs', 'meta'], 'readwrite');
  await Promise.all([tx.objectStore('songs').put(s), tx.objectStore('meta').put(songMeta(s)), tx.done]);
}

/** Hapus lagu beserta riwayat latihannya. */
export async function deleteSong(id: string): Promise<void> {
  const d = await db();
  const tx = d.transaction(['songs', 'meta', 'practice'], 'readwrite');
  await tx.objectStore('songs').delete(id);
  await tx.objectStore('meta').delete(id);
  const keys = await tx.objectStore('practice').index('songId').getAllKeys(id);
  await Promise.all(keys.map((k) => tx.objectStore('practice').delete(k)));
  await tx.done;
}

export async function listPractice(songId: string): Promise<PracticeRecord[]> {
  const all = await (await db()).getAllFromIndex('practice', 'songId', songId);
  return all.sort((a, b) => b.at - a.at);
}

export async function savePractice(r: PracticeRecord): Promise<void> {
  await (await db()).put('practice', r);
}

export function newId(): string {
  return crypto.randomUUID();
}
