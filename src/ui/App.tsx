import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_OPTIONS, planSong, suggestCapos, type PlanOptions } from '../core/optimizer/plan';
import { chordOccurrences, chordSequence, uniqueChords, withSourceCapo, type Song } from '../core/parser';
import { normalizePlay, type PlaySettings } from '../core/play/autoscroll';
import { sourceKey } from '../storage/sourceKey';
import { deleteSong, getSong, listSongMeta, newId, saveSong, songMeta, type SongMeta, type SongSource, type StoredSong } from '../storage/db';
import { LibraryView } from './library/LibraryView';
import { QuickSwitcher } from './library/QuickSwitcher';
import { useUgReceiver } from './useUgReceiver';
import { ChordPanel } from './components/ChordPanel';
import { ImportArea } from './components/ImportArea';
import { PlanControls } from './components/PlanControls';
import { ChordNamesContext, type ChordNames } from './chordName';
import { displayNames } from '../core/music/shapeLabel';
import { SongSheet } from './components/SongSheet';
import { DictionaryInspector } from './DictionaryInspector';
import { Icon } from './components/Icon';
import { PlayView } from './play/PlayView';
import { PracticeView } from './practice/PracticeView';

type SongView = 'lagu' | 'main' | 'latihan';
type View = SongView | 'pustaka';

const VIEW_LABEL: Record<SongView, string> = { lagu: 'Lagu', main: 'Main', latihan: 'Latihan' };

/** Ganti tampilan dengan transisi bila browser mendukung View Transitions. */
function withTransition(fn: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(fn);
  else fn();
}

interface WorkspaceProps {
  stored: StoredSong;
  view: SongView;
  onOptions: (o: PlanOptions) => void;
  onPlay: (p: PlaySettings) => void;
  onView: (v: View) => void;
  onSourceCapo: (capo: number) => void;
}

/**
 * Capo lembar: keterangan tentang SUMBER (lembar ditulis untuk capo berapa), bukan capo yang dipasang.
 * Ditampilkan sebagai teks; mengubahnya menggeser nada seluruh lagu, jadi hanya lewat "ubah" yang
 * menjelaskan akibatnya. Lagu UG memakai data UG dan tidak bisa diubah.
 */
function SheetCapo({ capo, fromUg, onChange }: { capo?: number; fromUg: boolean; onChange: (c: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(capo ?? 0);
  const text = capo === undefined ? 'capo tidak tertulis, dianggap tanpa capo' : capo === 0 ? 'tanpa capo' : `capo ${capo}`;
  if (!editing) {
    return (
      <p className="source-capo" data-testid="sheet-capo">
        {fromUg ? 'Lembar UG' : 'Lembar'}: {text}
        {!fromUg && (
          <button
            className="link-btn"
            onClick={() => {
              setValue(capo ?? 0);
              setEditing(true);
            }}
          >
            ubah
          </button>
        )}
      </p>
    );
  }
  return (
    <div className="source-capo editing" role="group" aria-label="Ubah capo lembar">
      <label>
        Lembar ini ditulis dengan
        <select value={value} onChange={(e) => setValue(Number(e.target.value))}>
          <option value={0}>tanpa capo</option>
          {Array.from({ length: 11 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              capo {i + 1}
            </option>
          ))}
        </select>
      </label>
      <p className="quiet small">
        Samakan dengan keterangan capo di lembar aslinya. Ini mengubah nada seluruh lagu; untuk main dengan capo
        lain, pakai pilihan Capo di bawah.
      </p>
      <div className="actions">
        <button className="ghost-btn" onClick={() => setEditing(false)}>
          Batal
        </button>
        <button
          className="primary"
          onClick={() => {
            onChange(value);
            setEditing(false);
          }}
        >
          Simpan
        </button>
      </div>
    </div>
  );
}

/** Capo yang bisa dipilih untuk dimainkan (sama dengan rentang saran capo). */
const MAX_PLAY_CAPO = 7;

/** Opsi awal lagu: capo mengikuti lembar asli agar bentuknya sama dengan di lembar. */
function initialOptions(song: Song): PlanOptions {
  const c = song.sourceCapo ?? 0;
  return { ...DEFAULT_OPTIONS, capo: c <= MAX_PLAY_CAPO ? c : 0 };
}

function Workspace({ stored, view, onOptions, onPlay, onView, onSourceCapo }: WorkspaceProps) {
  const { song, options } = stored;
  const seq = useMemo(() => chordSequence(song), [song]);
  const occurrences = useMemo(() => chordOccurrences(song), [song]);
  const order = useMemo(() => uniqueChords(song), [song]);
  const plan = useMemo(() => planSong(seq, options), [seq, options]);
  const suggestions = useMemo(
    () => suggestCapos(seq, { preset: options.preset, barreChallenge: options.barreChallenge }, 8),
    [seq, options.preset, options.barreChallenge],
  );
  const unverified = useMemo(() => new Set(plan.unverified), [plan]);
  const sourceCapo = song.sourceCapo ?? 0;
  const names = useMemo<ChordNames>(() => {
    const shown = displayNames(seq, options.capo, sourceCapo);
    const sounding = displayNames(seq, 0, sourceCapo);
    return { shown: (n) => shown.get(n) ?? n, sounding: (n) => sounding.get(n) ?? n };
  }, [seq, options.capo, sourceCapo]);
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

  return <ChordNamesContext.Provider value={names}>{body()}</ChordNamesContext.Provider>;

  function body() {
  if (view === 'latihan') return <PracticeView songId={stored.id} song={song} plan={plan} order={order} />;
  if (view === 'main') return <PlayView song={song} plan={plan} settings={normalizePlay(stored.play)} onSettings={onPlay} />;
  const pick = (name: string) => setActive(occurrences.find((o) => o.name === name)?.index ?? 0);

  return (
    <div className="workspace">
      <div className="left">
        <header className="song-head">
          <h1>{song.title || 'Tanpa judul'}</h1>
          {song.artist && <p className="artist">{song.artist}</p>}
          <SheetCapo
            capo={song.sourceCapo}
            fromUg={stored.source === 'ultimate-guitar'}
            onChange={onSourceCapo}
          />
          <button className="primary cta" onClick={() => onView('main')}>
            <Icon name="play" size={18} />
            Main lagu ini
          </button>
        </header>
        <PlanControls options={options} suggestions={suggestions} sheetCapo={song.sourceCapo ?? 0} onChange={onOptions} />
        {!plan.exact && (
          <p className="plan-note">
            Lagu ini punya sangat banyak chord, jadi pencarian dihentikan lebih awal. Bentuk di bawah adalah
            hasil terbaik yang ditemukan, belum tentu yang paling ringan.
          </p>
        )}
        {song.warnings.length > 0 && (
          <details className="warnings">
            <summary>{song.warnings.length} catatan dari pembaca lagu</summary>
            <ul>
              {song.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </details>
        )}
        <SongSheet song={song} occurrences={occurrences} active={active} onSelect={setActive} unverified={unverified} />
      </div>
      <ChordPanel plan={plan} order={order} active={occurrences[active]?.name} onPick={pick} />
    </div>
  );
  }
}

export function App() {
  const [hash, setHash] = useState(location.hash);
  /** Data ringkas semua lagu (tanpa lirik), terakhir dibuka lebih dulu. */
  const [library, setLibrary] = useState<SongMeta[] | null>(null);
  /** Hanya lagu yang sedang dibuka yang dimuat utuh. */
  const [current, setCurrent] = useState<StoredSong | null>(null);
  const [view, setView] = useState<View>('lagu');
  const [switcher, setSwitcher] = useState(false);
  /** Penyimpanan ke IndexedDB gagal (kuota penuh, diblokir browser): lagu bisa hilang saat dimuat ulang. */
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    void listSongMeta().then(async (metas) => {
      const first = metas[0] ? await getSong(metas[0].id) : undefined;
      setCurrent(first ?? null);
      setLibrary(metas);
    });
  }, []);

  // Ctrl+K (atau Cmd+K): pindah lagu cepat dari mana saja.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSwitcher((s) => !s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (v: View) => withTransition(() => setView(v));

  const update = useCallback((s: StoredSong) => {
    setCurrent(s);
    setLibrary((lib) => [songMeta(s), ...(lib ?? []).filter((x) => x.id !== s.id)]);
    saveSong(s).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  }, []);

  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const onImported = async (song: Song, source: SongSource, fileName?: string) => {
    const now = Date.now();
    const key = sourceKey(source, fileName, song);
    const same = (library ?? []).find((m) => m.sourceKey === key);
    const old = same && (await getSong(same.id));
    if (old) {
      // Lagu yang sama diimpor lagi: perbarui isinya, pertahankan pilihan bentuk, capo, dan pengaturan Main.
      const options = old.song.sourceCapo === song.sourceCapo ? old.options : initialOptions(song);
      update({ ...old, song, fileName, openedAt: now, options });
      setNotice(`"${song.title || 'Tanpa judul'}" sudah ada di pustaka. Isinya diperbarui, tidak dibuat dobel.`);
    } else {
      update({ id: newId(), song, source, fileName, importedAt: now, openedAt: now, options: initialOptions(song) });
    }
    setView('lagu');
  };

  const clearHash = useCallback(() => {
    history.replaceState(null, '', location.pathname + location.search);
    setHash('');
  }, []);
  const [receive, dismissReceive] = useUgReceiver(
    hash,
    library !== null,
    (song, url) => void onImported(song, 'ultimate-guitar', url),
    clearHash,
  );

  const open = async (id: string) => {
    setSwitcher(false);
    if (current?.id !== id) {
      const s = await getSong(id);
      if (!s) return;
      update({ ...s, openedAt: Date.now() });
    }
    go('lagu');
  };

  const remove = async (s: StoredSong) => {
    if (!confirm(`Hapus "${s.song.title || 'Tanpa judul'}" dari laptop ini?`)) return;
    await deleteSong(s.id);
    const rest = (library ?? []).filter((x) => x.id !== s.id);
    setLibrary(rest);
    setCurrent(null);
    if (rest.length > 0) setView('pustaka');
  };

  if (hash === '#kamus') return <DictionaryInspector />;

  const hasSongs = !!library && library.length > 0;
  const songView = view !== 'pustaka' && current ? view : null;

  return (
    <div className="app">
      <header className="topbar">
        <a className="wordmark" href="#">
          Pindah Jari
        </a>
        {hasSongs && (
          <>
            <button className="library-btn" aria-pressed={view === 'pustaka'} onClick={() => go('pustaka')}>
              Pustaka <span className="count">{library.length}</span>
            </button>
            <button className="switch-btn" onClick={() => setSwitcher(true)} aria-label="Cari lagu (Ctrl+K)">
              <span className="current-title">{current ? current.song.title || 'Tanpa judul' : 'Cari lagu'}</span>
              <kbd>Ctrl K</kbd>
            </button>
            {current && (
              <nav className="views" aria-label="Tampilan">
                {(['lagu', 'main', 'latihan'] as SongView[]).map((v) => (
                  <button key={v} aria-pressed={view === v} onClick={() => go(v)}>
                    {VIEW_LABEL[v]}
                  </button>
                ))}
              </nav>
            )}
            <ImportArea variant="compact" onImported={onImported} />
            {current && songView && (
              <button className="ghost-btn quiet-btn" onClick={() => void remove(current)}>
                Hapus lagu
              </button>
            )}
          </>
        )}
      </header>
      {saveFailed && (
        <div className="receive-status gagal" role="alert">
          <span>Lagu belum tersimpan di laptop ini. Penyimpanan browser penuh atau diblokir; perubahan akan hilang saat halaman dimuat ulang.</span>
        </div>
      )}
      {notice && (
        <div className="receive-status" role="status">
          <span>{notice}</span>
        </div>
      )}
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
      {library === null ? null : !hasSongs ? (
        <main className="empty">
          <ImportArea variant="hero" onImported={onImported} />
        </main>
      ) : current && songView ? (
        <Workspace
          key={current.id}
          stored={current}
          view={songView}
          onOptions={(options) => update({ ...current, options })}
          onPlay={(play) => update({ ...current, play })}
          onView={go}
          onSourceCapo={(capo) => {
            const song = { ...withSourceCapo(current.song, capo), sourceCapo: capo };
            update({ ...current, song, options: { ...current.options, capo: initialOptions(song).capo } });
          }}
        />
      ) : (
        <LibraryView songs={library} currentId={current?.id ?? null} onOpen={(id) => void open(id)} />
      )}
      {switcher && hasSongs && (
        <QuickSwitcher songs={library} onPick={(id) => void open(id)} onClose={() => setSwitcher(false)} />
      )}
    </div>
  );
}
