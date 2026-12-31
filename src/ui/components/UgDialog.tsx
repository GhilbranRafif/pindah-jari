import { useEffect, useRef, useState, type RefObject } from 'react';
import { bookmarkletCode } from '../bookmarklet';

/** Petunjuk memasang bookmarklet "Kirim ke Pindah Jari". */
export function UgDialog({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  const link = useRef<HTMLAnchorElement>(null);
  const [hint, setHint] = useState(false);

  // React menolak href javascript:, jadi dipasang langsung di DOM.
  useEffect(() => {
    link.current?.setAttribute('href', bookmarkletCode(new URL(import.meta.env.BASE_URL, location.origin).href));
  }, []);

  return (
    <dialog ref={dialog} className="paste-dialog ug-dialog" aria-label="Ambil dari Ultimate Guitar" onClose={() => setHint(false)}>
      <h2>Ambil dari Ultimate Guitar</h2>
      <p className="quiet">Sekali pasang, lalu tiap lagu cukup satu klik dari halamannya.</p>
      <ol className="ug-steps">
        <li>
          <span>
            Seret tombol ini ke bilah bookmark browser. Bilahnya tersembunyi? Tekan <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+
            <kbd>B</kbd>.
          </span>
          <a
            ref={link}
            className="bookmarklet"
            draggable
            onClick={(e) => {
              e.preventDefault();
              setHint(true);
            }}
          >
            Kirim ke Pindah Jari
          </a>
          {hint && (
            <span className="small error" role="status">
              Jangan diklik di sini. Seret ke bilah bookmark, lalu klik dari halaman lagu Ultimate Guitar.
            </span>
          )}
        </li>
        <li>
          <span>
            Buka lagu bertipe <b>Chords</b> di Ultimate Guitar seperti biasa.
          </span>
        </li>
        <li>
          <span>
            Klik bookmark <b>Kirim ke Pindah Jari</b>. Tab baru terbuka dan lagunya langsung tersimpan di sini.
          </span>
        </li>
      </ol>
      <p className="quiet small">
        Lagu Pro dan Official tidak didukung. Pindah Jari tidak pernah menghubungi Ultimate Guitar: bookmark hanya membaca
        halaman yang sedang kamu buka. Bookmark ini mengirim ke <code>{location.host}</code>, jadi pasang dari aplikasi yang
        biasa kamu pakai.
      </p>
      <form method="dialog" className="actions">
        <button className="primary">Mengerti</button>
      </form>
    </dialog>
  );
}
