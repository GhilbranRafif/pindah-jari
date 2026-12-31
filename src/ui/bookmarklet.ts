/**
 * Bookmarklet "Kirim ke Pindah Jari". Berjalan di halaman lagu UG yang sedang
 * dibuka pengguna: membaca data lagu dari halaman itu (tanpa permintaan
 * jaringan), membuka Pindah Jari di #terima, menunggu sinyal "siap", lalu
 * mengirim lagu lewat postMessage hanya ke origin aplikasi.
 * Format pesan: UgMessage di src/core/parser/ultimateGuitar.ts.
 */

export const READY_MESSAGE = 'pindah-jari:siap';
export const RECEIVE_HASH = '#terima';

/** `appUrl`: alamat lengkap aplikasi, termasuk subfoldernya, mis. https://contoh.github.io/pindah-jari/ */
export function bookmarkletCode(appUrl: string): string {
  const { origin, href } = new URL(RECEIVE_HASH, appUrl);
  const src = `(() => {
  const APP = ${JSON.stringify(origin)};
  if (!/(^|\\.)ultimate-guitar\\.com$/.test(location.hostname)) {
    alert('Buka halaman lagu di Ultimate Guitar dulu, lalu klik bookmark ini.');
    return;
  }
  let d;
  try { d = window.UGAPP.store.page.data; } catch (e) {}
  const t = d && d.tab;
  const content = d && d.tab_view && d.tab_view.wiki_tab && d.tab_view.wiki_tab.content;
  if (!t) {
    alert('Data lagu tidak ditemukan. Kalau ini halaman lagu, struktur Ultimate Guitar mungkin sudah berubah.');
    return;
  }
  if (t.type !== 'Chords' || !content) {
    alert('Pindah Jari hanya menerima lagu tipe Chords dari komunitas. Lagu ini: ' + t.type + '.');
    return;
  }
  if (!location.pathname.split(/[\\/-]/).includes(String(t.id))) {
    alert('Muat ulang halaman ini dulu (F5), lalu klik bookmark lagi.');
    return;
  }
  const msg = {
    type: 'pindah-jari:lagu', v: 1,
    title: t.song_name || '', artist: t.artist_name || '', tabType: t.type,
    content: content, capo: (d.tab_view.meta && d.tab_view.meta.capo) || 0,
    url: t.tab_url || location.href,
  };
  const w = window.open(${JSON.stringify(href)}, '_blank');
  if (!w) {
    alert('Jendela Pindah Jari diblokir. Izinkan pop-up untuk situs ini, lalu klik lagi.');
    return;
  }
  const on = (e) => {
    if (e.origin !== APP || e.source !== w || e.data !== ${JSON.stringify(READY_MESSAGE)}) return;
    window.removeEventListener('message', on);
    w.postMessage(msg, APP);
  };
  window.addEventListener('message', on);
})();`;
  return 'javascript:' + encodeURIComponent(src.replace(/\n\s*/g, ' '));
}
