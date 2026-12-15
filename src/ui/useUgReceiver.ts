import { useEffect, useRef, useState } from 'react';
import { isUltimateGuitarOrigin, songFromUgMessage, type Song } from '../core/parser';
import { READY_MESSAGE, RECEIVE_HASH } from './bookmarklet';

export interface ReceiveStatus {
  kind: 'menunggu' | 'gagal';
  text: string;
}

/** Waktu tunggu kiriman dari bookmarklet sebelum menyerah. */
const TIMEOUT_MS = 8000;

/**
 * Terima lagu dari bookmarklet saat aplikasi dibuka di #terima.
 * Hanya menerima dari jendela pembuka (opener) yang ber-origin ultimate-guitar.com.
 * `ready` ditunda sampai pustaka lagu termuat, supaya lagu baru tidak tertimpa.
 */
export function useUgReceiver(
  hash: string,
  ready: boolean,
  onSong: (song: Song, url: string) => void,
  clearHash: () => void,
): [ReceiveStatus | null, () => void] {
  const [status, setStatus] = useState<ReceiveStatus | null>(null);
  const onSongRef = useRef(onSong);
  onSongRef.current = onSong;
  const active = hash === RECEIVE_HASH;

  useEffect(() => {
    if (!active || !ready) return;
    const opener = window.opener as Window | null;
    if (!opener) {
      setStatus({ kind: 'gagal', text: 'Tidak ada halaman Ultimate Guitar yang mengirim lagu. Klik bookmark dari halaman lagunya.' });
      clearHash();
      return;
    }
    setStatus({ kind: 'menunggu', text: 'Menunggu lagu dari Ultimate Guitar…' });
    const finish = (s: ReceiveStatus | null) => {
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
      setStatus(s);
      clearHash();
    };
    const onMessage = (e: MessageEvent) => {
      if (e.source !== opener || !isUltimateGuitarOrigin(e.origin)) return;
      const r = songFromUgMessage(e.data);
      if (r.ok) {
        onSongRef.current(r.song, r.url);
        finish(null);
      } else {
        finish({ kind: 'gagal', text: r.error });
      }
    };
    const timer = setTimeout(
      () => finish({ kind: 'gagal', text: 'Tidak ada lagu yang masuk. Coba klik bookmark lagi dari halaman lagu.' }),
      TIMEOUT_MS,
    );
    window.addEventListener('message', onMessage);
    // Sinyal tanpa data, aman dikirim ke origin mana pun; bookmarklet memeriksa origin kita.
    opener.postMessage(READY_MESSAGE, '*');
    return () => {
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
    };
  }, [active, ready, clearHash]);

  return [status, () => setStatus(null)];
}
