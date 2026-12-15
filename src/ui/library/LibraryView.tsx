import { useDeferredValue, useMemo, useState } from 'react';
import { artistLabel, groupByArtist, recentSongs, searchSongs, titleLabel } from '../../core/library/search';
import type { SongMeta } from '../../storage/db';

interface Props {
  songs: SongMeta[];
  currentId: string | null;
  onOpen: (id: string) => void;
}

function SongRow({ s, current, showArtist, onOpen }: { s: SongMeta; current: boolean; showArtist: boolean; onOpen: (id: string) => void }) {
  return (
    <li>
      <button className={`lib-row${current ? ' current' : ''}`} onClick={() => onOpen(s.id)}>
        <span className="lib-title">{titleLabel(s)}</span>
        {showArtist && <span className="lib-artist">{artistLabel(s)}</span>}
        <span className="lib-meta">
          {current && <span className="now">sedang dibuka</span>}
          {s.chordCount} chord{s.sourceCapo > 0 ? ` · capo ${s.sourceCapo}` : ''}
        </span>
      </button>
    </li>
  );
}

export function LibraryView({ songs, currentId, onOpen }: Props) {
  const [query, setQuery] = useState('');
  const q = useDeferredValue(query);
  const searching = q.trim() !== '';
  const results = useMemo(() => (searching ? searchSongs(songs, q) : []), [songs, q, searching]);
  const groups = useMemo(() => groupByArtist(songs), [songs]);
  const recent = useMemo(() => recentSongs(songs, 5), [songs]);
  const letters = useMemo(() => [...new Set(groups.map((g) => g.letter))], [groups]);

  return (
    <main className="library">
      <header className="lib-head">
        <h1>Pustaka</h1>
        <p className="quiet">
          {songs.length} lagu dari {groups.length} artis
        </p>
      </header>
      <input
        className="lib-search"
        type="search"
        autoFocus
        placeholder="Cari judul atau artis…"
        aria-label="Cari judul atau artis"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) onOpen(results[0].id);
        }}
      />

      {searching ? (
        <section aria-label="Hasil pencarian">
          <h2 className="lib-label">{results.length > 0 ? `${results.length} hasil` : 'Tidak ada hasil'}</h2>
          {results.length === 0 ? (
            <p className="quiet">Tidak ada lagu yang cocok dengan “{q.trim()}”. Coba sebagian judul atau nama artis.</p>
          ) : (
            <ul className="lib-list">
              {results.map((s) => (
                <SongRow key={s.id} s={s} current={s.id === currentId} showArtist onOpen={onOpen} />
              ))}
            </ul>
          )}
        </section>
      ) : (
        <>
          <section aria-label="Terakhir dibuka">
            <h2 className="lib-label">Terakhir dibuka</h2>
            <ul className="lib-list">
              {recent.map((s) => (
                <SongRow key={s.id} s={s} current={s.id === currentId} showArtist onOpen={onOpen} />
              ))}
            </ul>
          </section>

          {letters.length > 1 && (
            <nav className="lib-letters" aria-label="Lompat ke huruf">
              {letters.map((l) => (
                <a key={l} href={`#huruf-${l}`} onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(`huruf-${l}`)?.scrollIntoView({ block: 'start' });
                }}>
                  {l}
                </a>
              ))}
            </nav>
          )}

          <section aria-label="Semua artis">
            {groups.map((g, i) => (
              <section
                key={g.artist}
                className="lib-group"
                id={i === 0 || groups[i - 1]!.letter !== g.letter ? `huruf-${g.letter}` : undefined}
                aria-label={g.artist}
              >
                <h2 className="lib-artist-name">
                  {g.artist} <span className="count">{g.songs.length}</span>
                </h2>
                <ul className="lib-list">
                  {g.songs.map((s) => (
                    <SongRow key={s.id} s={s} current={s.id === currentId} showArtist={false} onOpen={onOpen} />
                  ))}
                </ul>
              </section>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
