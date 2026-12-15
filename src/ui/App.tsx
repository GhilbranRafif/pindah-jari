import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_OPTIONS, planSong, suggestCapos, type PlanOptions } from '../core/optimizer/plan';
import { chordOccurrences, chordSequence, uniqueChords, type Song } from '../core/parser';
import { normalizePlay, type PlaySettings } from '../core/play/timeline';
import { deleteSong, listSongs, newId, saveSong, type SongSource, type StoredSong } from '../storage/db';
import { useUgReceiver } from './useUgReceiver';
import { ChordPanel } from './components/ChordPanel';
import { ImportArea } from './components/ImportArea';
import { PlanControls, ShapeStrip } from './components/PlanControls';
import { SongSheet } from './components/SongSheet';
import { DictionaryInspector } from './DictionaryInspector';
import { Icon } from './components/Icon';
import { PlayView } from './play/PlayView';
import { PracticeView } from './practice/PracticeView';

type View = 'lagu' | 'main' | 'latihan';

const VIEW_LABEL: Record<View, string> = { lagu: 'Lagu', main: 'Main', latihan: 'Latihan' };

/** Ganti tampilan dengan transisi bila browser mendukung View Transitions. */
function withTransition(fn: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(fn);
  else fn();
}

interface WorkspaceProps {
  stored: StoredSong;
  view: View;
  onOptions: (o: PlanOptions) => void;
  onPlay: (p: PlaySettings) => void;
  onView: (v: View) => void;
}

function Workspace({ stored, view, onOptions, onPlay, onView }: WorkspaceProps) {
  const { song, options } = stored;
  const seq = useMemo(() => chordSequence(song), [song]);
  const occurrences = useMemo(() => chordOccurrences(song), [song]);
  const order = useMemo(() => uniqueChords(song), [song]);
  const plan = useMemo(() => planSong(seq, options), [seq, options]);
  const suggestions = useMemo(
    () => suggestCapos(seq, { preset: options.preset, barreChallenge: options.barreChallenge }),
    [seq, options.preset, options.barreChallenge],
  );
  const unverified = useMemo(() => new Set(plan.unverified), [plan]);
  const [active, setActive] = useState(0);

  useEffect(() => setActive(0), [stored.id]);

  useEffect(() => {
    if (view !== 'lagu') return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, dialog')) return;
      if (e.key === 'ArrowRight') setActive((a) => Math.min(a + 1, occurrences.length - 1));
      else if (e.key === 'ArrowLeft') setActive((a) => Math.max(a - 1, 0));
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [occurrences.length, view]);

  if (view === 'latihan') return <PracticeView songId={stored.id} song={song} plan={plan} order={order} />;
  if (view === 'main') return <PlayView song={song} plan={plan} settings={normalizePlay(stored.play)} onSettings={onPlay} />;

  return (
    <div className="workspace">
      <div className="left">
        <header className="song-head">
          <h1>{song.title || 'Tanpa judul'}</h1>
          {song.artist && <p className="artist">{song.artist}</p>}
          <button className="primary cta" onClick={() => onView('main')}>
            <Icon name="play" size={18} />
            Main lagu ini
          </button>
        </header>
        <PlanControls options={options} suggestions={suggestions} onChange={onOptions} />
        <ShapeStrip
          plan={plan}
          order={order}
          onPick={(name) => setActive(occurrences.find((o) => o.name === name)?.index ?? 0)}
        />
        {song.warnings.length > 0 && (
          <details className="warnings">
            <summary>{song.warnings.length} catatan dari pembaca PDF</summary>
            <ul>
              {song.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </details>
        )}
        <SongSheet song={song} occurrences={occurrences} active={active} onSelect={setActive} unverified={unverified} />
      </div>
      <ChordPanel plan={plan} occurrences={occurrences} active={active} />
    </div>
  );
}

export function App() {
  const [hash, setHash] = useState(location.hash);
  const [library, setLibrary] = useState<StoredSong[] | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [view, setView] = useState<View>('lagu');

  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    void listSongs().then((songs) => {
      setLibrary(songs);
      setCurrentId(songs[0]?.id ?? null);
    });
  }, []);

  const current = library?.find((s) => s.id === currentId) ?? null;
  const go = (v: View) => withTransition(() => setView(v));

  const update = useCallback((s: StoredSong) => {
    setLibrary((lib) => [s, ...(lib ?? []).filter((x) => x.id !== s.id)]);
    void saveSong(s);
  }, []);

  const onImported = (song: Song, source: SongSource, fileName?: string) => {
    const now = Date.now();
    const s: StoredSong = {
      id: newId(),
      song,
      source,
      fileName,
      importedAt: now,
      openedAt: now,
      options: DEFAULT_OPTIONS,
    };
    update(s);
    setCurrentId(s.id);
    setView('lagu');
  };

  const clearHash = useCallback(() => {
    history.replaceState(null, '', location.pathname + location.search);
    setHash('');
  }, []);
  const [receive, dismissReceive] = useUgReceiver(
    hash,
    library !== null,
    (song, url) => onImported(song, 'ultimate-guitar', url),
    clearHash,
  );

  const open = (id: string) => {
    const s = library?.find((x) => x.id === id);
    if (!s) return;
    update({ ...s, openedAt: Date.now() });
    setCurrentId(id);
  };

  const remove = async (s: StoredSong) => {
    if (!confirm(`Hapus "${s.song.title || 'Tanpa judul'}" dari laptop ini?`)) return;
    await deleteSong(s.id);
    const rest = (library ?? []).filter((x) => x.id !== s.id);
    setLibrary(rest);
    setCurrentId(rest[0]?.id ?? null);
  };

  if (hash === '#kamus') return <DictionaryInspector />;

  return (
    <div className="app">
      <header className="topbar">
        <a className="wordmark" href="#">
          Pindah Jari
        </a>
        {library && library.length > 0 && (
          <>
            <label className="song-picker">
              <span className="visually-hidden">Lagu</span>
              <select value={currentId ?? ''} onChange={(e) => open(e.target.value)}>
                {library.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.song.title || 'Tanpa judul'}
                    {s.song.artist ? `, ${s.song.artist}` : ''}
                  </option>
                ))}
              </select>
            </label>
            {current && (
              <nav className="views" aria-label="Tampilan">
                {(['lagu', 'main', 'latihan'] as View[]).map((v) => (
                  <button key={v} aria-pressed={view === v} onClick={() => go(v)}>
                    {VIEW_LABEL[v]}
                  </button>
                ))}
              </nav>
            )}
            <ImportArea variant="compact" onImported={onImported} />
            {current && (
              <button className="ghost-btn quiet-btn" onClick={() => void remove(current)}>
                Hapus lagu
              </button>
            )}
          </>
        )}
      </header>
      {receive && (
        <div className={`receive-status ${receive.kind}`} role={receive.kind === 'gagal' ? 'alert' : 'status'}>
          <span>{receive.text}</span>
          {receive.kind === 'gagal' && (
            <button className="ghost-btn quiet-btn" onClick={dismissReceive}>
              Tutup
            </button>
          )}
        </div>
      )}
      {library === null ? null : current ? (
        <Workspace
          key={current.id}
          stored={current}
          view={view}
          onOptions={(options) => update({ ...current, options })}
          onPlay={(play) => update({ ...current, play })}
          onView={go}
        />
      ) : (
        <main className="empty">
          <ImportArea variant="hero" onImported={onImported} />
        </main>
      )}
    </div>
  );
}
