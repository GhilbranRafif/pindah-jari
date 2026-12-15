/**
 * Penyimpanan lokal (IndexedDB). Semua data lagu, termasuk lirik, hanya
 * tersimpan di browser pengguna.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { PlanOptions } from '../core/optimizer/plan';
import type { Song } from '../core/parser';

export interface StoredSong {
  id: string;
  song: Song;
  source: 'pdf' | 'teks';
  fileName?: string;
  importedAt: number;
  openedAt: number;
  options: PlanOptions;
}

interface Schema extends DBSchema {
  songs: { key: string; value: StoredSong; indexes: { openedAt: number } };
}

const DB_NAME = 'pindah-jari';
let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;

function db(): Promise<IDBPDatabase<Schema>> {
  dbPromise ??= openDB<Schema>(DB_NAME, 1, {
    upgrade(d) {
      const store = d.createObjectStore('songs', { keyPath: 'id' });
      store.createIndex('openedAt', 'openedAt');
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

export async function deleteSong(id: string): Promise<void> {
  await (await db()).delete('songs', id);
}

export function newId(): string {
  return crypto.randomUUID();
}
