/**
 * Penyimpanan lokal (IndexedDB). Semua data lagu, termasuk lirik, dan riwayat
 * latihan hanya tersimpan di browser pengguna.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { PlanOptions } from '../core/optimizer/plan';
import type { Song } from '../core/parser';
import type { PlaySettings } from '../core/play/timeline';
import type { PracticeRecord } from '../core/practice/session';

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

interface Schema extends DBSchema {
  songs: { key: string; value: StoredSong; indexes: { openedAt: number } };
  practice: { key: string; value: PracticeRecord; indexes: { songId: string } };
}

const DB_NAME = 'pindah-jari';
let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;

function db(): Promise<IDBPDatabase<Schema>> {
  dbPromise ??= openDB<Schema>(DB_NAME, 2, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) {
        const store = d.createObjectStore('songs', { keyPath: 'id' });
        store.createIndex('openedAt', 'openedAt');
      }
      if (oldVersion < 2) {
        const practice = d.createObjectStore('practice', { keyPath: 'id' });
        practice.createIndex('songId', 'songId');
      }
    },
  });
  return dbPromise;
}

/** Lagu tersimpan, yang terakhir dibuka lebih dulu. */
export async function listSongs(): Promise<StoredSong[]> {
  const all = await (await db()).getAllFromIndex('songs', 'openedAt');
  return all.reverse();
}

export async function saveSong(s: StoredSong): Promise<void> {
  await (await db()).put('songs', s);
}

/** Hapus lagu beserta riwayat latihannya. */
export async function deleteSong(id: string): Promise<void> {
  const d = await db();
  const tx = d.transaction(['songs', 'practice'], 'readwrite');
  await tx.objectStore('songs').delete(id);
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
