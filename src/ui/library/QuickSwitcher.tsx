import { useEffect, useMemo, useRef, useState } from 'react';
import { artistLabel, searchSongs, titleLabel } from '../../core/library/search';
import type { SongMeta } from '../../storage/db';

const LIMIT = 8;

interface Props {
  songs: SongMeta[];
  onPick: (id: string) => void;
  onClose: () => void;
}

/** Ctrl+K: kotak cari kecil untuk pindah lagu tanpa membuka Pustaka. */
export function QuickSwitcher({ songs, onPick, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState(0);
  const results = useMemo(() => searchSongs(songs, query).slice(0, LIMIT), [songs, query]);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => setSel(0), [query]);

  return (
    <dialog
      ref={dialog}
      className="switcher"
      aria-label="Pindah lagu"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <input
        autoFocus
        type="search"
        placeholder="Ketik judul atau artis…"
        aria-label="Cari lagu"
        role="combobox"
        aria-expanded="true"
        aria-controls="switcher-list"
        aria-activedescendant={results[sel] ? `sw-${results[sel].id}` : undefined}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setSel((i) => Math.min(i + 1, results.length - 1));
          else if (e.key === 'ArrowUp') setSel((i) => Math.max(i - 1, 0));
          else if (e.key === 'Enter' && results[sel]) onPick(results[sel].id);
          else return;
          e.preventDefault();
        }}
      />
      {results.length === 0 ? (
        <p className="quiet switcher-empty">Tidak ada lagu yang cocok.</p>
      ) : (
        <ul id="switcher-list" role="listbox" aria-label={query ? 'Hasil' : 'Terakhir dibuka'}>
          {results.map((s, i) => (
            <li
              key={s.id}
              id={`sw-${s.id}`}
              role="option"
              aria-selected={i === sel}
              onMouseEnter={() => setSel(i)}
              onClick={() => onPick(s.id)}
            >
              <span className="lib-title">{titleLabel(s)}</span>
              <span className="lib-artist">{artistLabel(s)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="switcher-hint quiet small">
        <kbd>↑</kbd> <kbd>↓</kbd> pilih · <kbd>Enter</kbd> buka · <kbd>Esc</kbd> tutup
      </p>
    </dialog>
  );
}
