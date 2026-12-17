import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Metronome } from '../../audio/metronome';
import { diffShapes } from '../../core/optimizer/cost';
import { explainParts } from '../../core/optimizer/explain';
import type { SongPlan } from '../../core/optimizer/plan';
import type { Song } from '../../core/parser';
import { chordBeats } from '../../core/play/tapSync';
import {
  BPM_MAX, BPM_MIN, buildTimeline, durationSeconds, positionAt, type PlaySettings,
} from '../../core/play/timeline';
import { ChordDiagram } from '../components/ChordDiagram';
import { Icon } from '../components/Icon';
import { sectionLabel } from '../components/SongSheet';
import { fmtBpm, TapSession } from './TapSession';

interface Props {
  song: Song;
  plan: SongPlan;
  settings: PlaySettings;
  onSettings: (s: PlaySettings) => void;
}

type Status = 'siap' | 'masuk' | 'main' | 'jeda' | 'selesai';

function mmss(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function isTyping(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && !!t.closest('input, select, textarea, dialog');
}

/** Mode Main: lirik bergulir mengikuti tempo, chord menyala tepat waktu, mode panggung. */
export function PlayView({ song, plan, settings, onSettings }: Props) {
  const synced = useMemo(() => chordBeats(song, settings.sync), [song, settings.sync]);
  const tl = useMemo(
    () => buildTimeline(song, settings, synced.beats),
    [song, settings.beatsPerBar, settings.barsPerLine, synced], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [tapping, setTapping] = useState(false);
  const [beat, setBeat] = useState(0);
  const [status, setStatus] = useState<Status>('siap');
  const [countIn, setCountIn] = useState(0);
  const [stage, setStage] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const metro = useRef<Metronome | null>(null);
  const offset = useRef(0);
  const last = useRef<{ beat: number; at: number; bpm: number } | null>(null);
  /**
   * Ketukan tujuan selama hitungan masuk. Tampilan (baris aktif, gulir, chord) sudah
   * berada di tujuan sejak hitungan mulai, bukan di birama sebelumnya; tanpa ini
   * panah kanan berulang saat main selalu kembali ke baris yang sama.
   */
  const countTarget = useRef<number | null>(null);
  const shownBeat = (b: number) => (countTarget.current === null ? b : Math.max(b, countTarget.current));
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const lineEls = useRef<(HTMLDivElement | null)[]>([]);
  const playing = status === 'main' || status === 'masuk';

  const lineIndexOf = useMemo(() => new Map(tl.lines.map((l, i) => [`${l.section}:${l.line}`, i])), [tl]);
  const chordIndexOf = useMemo(
    () => new Map(tl.chords.map((c) => [c.index, c])),
    [tl],
  );
  const shown = shownBeat(beat);
  const rawPos = positionAt(tl, shown);
  // Hitung mundur ke chord berikutnya tetap termasuk sisa hitungan masuk.
  const pos = { ...rawPos, beatsToNext: rawPos.beatsToNext + (shown - beat) };
  // Kolom terlebar di lagu: ukuran huruf diperkecil agar baris tidak terpotong.
  const maxCh = useMemo(
    () =>
      Math.max(
        20,
        ...song.sections.flatMap((s) => s.lines.map((l) => Math.max(l.lyric.length, ...l.chords.map((c) => c.col + c.name.length)))),
      ),
    [song],
  );
  const bar = settings.beatsPerBar;

  const stop = useCallback(() => {
    metro.current?.stop();
    void metro.current?.close();
    metro.current = null;
    last.current = null;
    countTarget.current = null;
  }, []);

  const start = useCallback(
    (fromBeat: number) => {
      stop();
      const s = settingsRef.current;
      const countBeats = s.countIn ? s.beatsPerBar : 0;
      offset.current = fromBeat - countBeats;
      countTarget.current = countBeats > 0 ? fromBeat : null;
      setBeat(fromBeat - countBeats);
      setStatus(countBeats > 0 ? 'masuk' : 'main');
      setCountIn(countBeats);
      const m = new Metronome({
        bpmAt: () => settingsRef.current.bpm,
        beatsPerBar: s.beatsPerBar,
        sound: () => settingsRef.current.click,
        onBeat: (b) => {
          last.current = { beat: b.beat, at: performance.now(), bpm: b.bpm };
          const sb = offset.current + b.beat;
          if (sb >= tl.totalBeats) {
            stop();
            setBeat(tl.totalBeats);
            setStatus('selesai');
            return;
          }
          if (sb >= fromBeat) countTarget.current = null;
          setBeat(sb);
          if (sb < fromBeat) {
            setStatus('masuk');
            setCountIn(fromBeat - sb);
          } else setStatus('main');
        },
      });
      metro.current = m;
      void m.start();
    },
    [stop, tl.totalBeats],
  );

  useEffect(() => stop, [stop]);

  // Pengaturan birama berubah: jadwal berubah, hentikan dan mulai dari awal baris.
  useEffect(() => {
    stop();
    setStatus((st) => (st === 'siap' ? st : 'jeda'));
    setBeat(0);
  }, [tl, stop]);

  const barStart = (b: number) => Math.max(0, Math.floor(Math.max(0, b) / bar) * bar);

  const toggle = useCallback(() => {
    if (playing) {
      stop();
      setStatus('jeda');
      setBeat((b) => Math.max(0, b));
      return;
    }
    start(status === 'selesai' ? 0 : barStart(beat));
  }, [playing, status, beat, start, stop]); // eslint-disable-line react-hooks/exhaustive-deps

  const seekLine = useCallback(
    (lineIdx: number) => {
      const l = tl.lines[Math.min(tl.lines.length - 1, Math.max(0, lineIdx))];
      if (!l) return;
      // Baris tanpa chord dari sesi ketuk bisa mulai di tengah ketukan.
      const at = Math.floor(l.startBeat);
      if (playing) start(at);
      else {
        setBeat(at);
        setStatus((st) => (st === 'selesai' ? 'jeda' : st));
        const el = lineEls.current[tl.lines.indexOf(l)];
        const sc = scrollerRef.current;
        if (el && sc) sc.scrollTo({ top: el.offsetTop - sc.clientHeight * 0.4, behavior: 'smooth' });
      }
    },
    [tl, playing, start],
  );

  const setBpm = useCallback(
    (bpm: number) =>
      onSettings({ ...settingsRef.current, bpm: Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm * 10) / 10)) }),
    [onSettings],
  );

  const enterStage = useCallback(async () => {
    setStage(true);
    try {
      await rootRef.current?.requestFullscreen?.();
    } catch {
      /* layar penuh ditolak: mode panggung tetap jalan di jendela */
    }
  }, []);
  const exitStage = useCallback(() => {
    setStage(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }, []);

  useEffect(() => {
    const on = () => {
      if (!document.fullscreenElement) setStage(false);
    };
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  // Keyboard: spasi main/jeda, panah kiri/kanan pindah baris, atas/bawah tempo, P panggung.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tapping || isTyping(e.target)) return;
      const cur = Math.max(0, pos.line);
      if (e.key === ' ') toggle();
      else if (e.key === 'ArrowRight') seekLine(cur + 1);
      else if (e.key === 'ArrowLeft') seekLine(pos.lineProgress > 0.25 || pos.line < 0 ? cur : cur - 1);
      else if (e.key === 'ArrowUp') setBpm(settingsRef.current.bpm + 5);
      else if (e.key === 'ArrowDown') setBpm(settingsRef.current.bpm - 5);
      else if (e.key === 'p' || e.key === 'P') (stage ? exitStage : enterStage)();
      else if (e.key === 'Escape' && stage) exitStage();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, seekLine, setBpm, pos.line, pos.lineProgress, stage, enterStage, exitStage, tapping]);

  const openTapping = useCallback(() => {
    stop();
    setStatus((st) => (st === 'siap' ? st : 'jeda'));
    setTapping(true);
  }, [stop]);

  // Gulir halus: posisi pecahan dihitung tiap frame dari ketukan terakhir.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const l = last.current;
      const sc = scrollerRef.current;
      if (!l || !sc) return;
      const frac = Math.min(1, (performance.now() - l.at) / (60000 / l.bpm));
      const p = positionAt(tl, shownBeat(offset.current + l.beat + frac));
      const idx = Math.max(0, p.line);
      const el = lineEls.current[idx];
      if (!el) return;
      const nextEl = lineEls.current[idx + 1];
      const y0 = el.offsetTop + el.offsetHeight / 2;
      const y1 = nextEl ? nextEl.offsetTop + nextEl.offsetHeight / 2 : y0;
      const y = p.line < 0 ? y0 : y0 + (y1 - y0) * p.lineProgress;
      sc.scrollTop = y - sc.clientHeight * 0.42;
      el.style.setProperty('--p', String(p.line < 0 ? 0 : p.lineProgress));
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, tl]);

  const curChord = pos.chord >= 0 ? chordIndexOf.get(pos.chord) : undefined;
  const nextChord = pos.next >= 0 ? chordIndexOf.get(pos.next) : undefined;
  const a = curChord ? plan.shapes.get(curChord.name) : undefined;
  const b = nextChord ? plan.shapes.get(nextChord.name) : undefined;
  const beatsToNext = Math.ceil(pos.beatsToNext);
  const changing = nextChord && curChord && nextChord.name !== curChord.name;
  const total = durationSeconds(tl, settings.bpm);
  const elapsed = (Math.max(0, beat) * 60) / settings.bpm;
  const beatInBar = ((beat % bar) + bar) % bar;

  if (tl.lines.length === 0) {
    return (
      <main className="play empty-play">
        <p className="quiet">Lagu ini tidak memuat lirik atau chord untuk dimainkan.</p>
      </main>
    );
  }

  return (
    <div ref={rootRef} className={`play${stage ? ' stage' : ''}`} data-status={status}>
      <header className="play-bar">
        <div className="play-title">
          <h1>{song.title || 'Tanpa judul'}</h1>
          {song.artist && <p className="artist">{song.artist}</p>}
        </div>

        <div className="transport" role="group" aria-label="Kendali main">
          <button className="round-btn" aria-label="Baris sebelumnya" onClick={() => seekLine(Math.max(0, pos.line) - 1)}>
            <Icon name="prev" size={18} />
          </button>
          <button className={`play-btn${playing ? ' on' : ''}`} aria-label={playing ? 'Jeda' : 'Main'} onClick={toggle}>
            <Icon name={playing ? 'pause' : 'play'} size={30} />
          </button>
          <button className="round-btn" aria-label="Baris berikutnya" onClick={() => seekLine(Math.max(0, pos.line) + 1)}>
            <Icon name="next" size={18} />
          </button>
          <button className="round-btn" aria-label="Ulang dari awal" onClick={() => (playing ? start(0) : seekLine(0))}>
            <Icon name="restart" size={18} />
          </button>
        </div>

        <div className="tempo" role="group" aria-label="Tempo">
          <button className="round-btn sm" aria-label="Pelankan 5 BPM" onClick={() => setBpm(settings.bpm - 5)}>
            <Icon name="minus" size={16} />
          </button>
          <div className="bpm">
            <span className="bpm-num" data-testid="play-bpm">
              {fmtBpm(settings.bpm)}
            </span>
            <span className="bpm-unit">BPM</span>
          </div>
          <button className="round-btn sm" aria-label="Cepatkan 5 BPM" onClick={() => setBpm(settings.bpm + 5)}>
            <Icon name="plus" size={16} />
          </button>
          <input
            type="range"
            className="bpm-range"
            aria-label="Tempo (BPM)"
            min={BPM_MIN}
            max={BPM_MAX}
            value={settings.bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
          />
        </div>

        <div className="tap-entry">
          <button className="ghost-btn" onClick={openTapping}>
            <Icon name="tap" size={18} />
            {settings.sync ? 'Ketuk ulang tempo' : 'Ketuk tempo lagu'}
          </button>
          {settings.sync ? (
            <p className="tap-status" data-testid="tap-status">
              Jadwal dari ketukanmu
              <button
                className="link-btn"
                onClick={() => {
                  const { sync: _drop, ...rest } = settings;
                  onSettings(rest);
                }}
              >
                Hapus
              </button>
            </p>
          ) : (
            <p className="tap-status quiet">Jadwal masih tebakan</p>
          )}
        </div>

        <div className="play-opts">
          <label className="opt">
            Ketukan per birama
            <select
              value={settings.beatsPerBar}
              onChange={(e) => onSettings({ ...settings, beatsPerBar: Number(e.target.value) })}
            >
              {[2, 3, 4, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="opt" title={settings.sync ? 'Hanya untuk bagian yang belum diketuk' : undefined}>
            Birama per baris
            <select
              value={settings.barsPerLine}
              onChange={(e) => onSettings({ ...settings, barsPerLine: Number(e.target.value) })}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="switch">
            <input type="checkbox" checked={settings.click} onChange={(e) => onSettings({ ...settings, click: e.target.checked })} />
            <span aria-hidden="true" />
            Klik metronom
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.countIn}
              onChange={(e) => onSettings({ ...settings, countIn: e.target.checked })}
            />
            <span aria-hidden="true" />
            Hitungan masuk
          </label>
        </div>

        <button className="ghost-btn stage-btn" onClick={stage ? exitStage : () => void enterStage()}>
          <Icon name={stage ? 'exit' : 'stage'} size={18} />
          {stage ? 'Keluar panggung' : 'Mode panggung'}
        </button>
      </header>

      <div className="play-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${tl.totalBeats ? Math.max(0, beat) / tl.totalBeats : 0})` }} />
      </div>

      <div className="play-body">
        <div
          className="play-scroller"
          ref={scrollerRef}
          aria-label="Lirik berjalan"
          style={{ '--maxch': maxCh } as CSSProperties}
        >
          <div className="play-pad" />
          {song.sections.map((s, si) => (
            <section key={si} className="play-part">
              {s.name && <h3>{sectionLabel(s.name)}</h3>}
              {s.lines.map((l, li) => {
                const idx = lineIndexOf.get(`${si}:${li}`);
                if (idx === undefined) return null;
                const state = idx === Math.max(0, pos.line) ? ' current' : idx < pos.line ? ' past' : '';
                const ci = tl.chords.findIndex((c) => c.section === si && c.line === li);
                return (
                  <div
                    key={li}
                    ref={(el) => {
                      lineEls.current[idx] = el;
                    }}
                    className={`prow${state}`}
                    onClick={() => seekLine(idx)}
                  >
                    {l.chords.length > 0 && (
                      <div
                        className="pchords"
                        style={{ width: `${Math.max(l.lyric.length, ...l.chords.map((c) => c.col + c.name.length))}ch` }}
                      >
                        {l.chords.map((c, k) => {
                          const g = tl.chords[ci + k]!.index;
                          const cls = g === pos.chord ? ' active' : g === pos.next && pos.beatsToNext <= 2 ? ' soon' : '';
                          return (
                            <span
                              key={k}
                              className={`pchord${cls}${plan.shapes.has(c.name) ? '' : ' unverified'}`}
                              style={{ left: `${c.col}ch` }}
                            >
                              {c.name}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {l.lyric.trim() ? <p className="plyric">{l.lyric}</p> : <p className="plyric inst">instrumental</p>}
                    <span className="playhead" aria-hidden="true" />
                  </div>
                );
              })}
            </section>
          ))}
          <div className="play-pad end">
            {status === 'selesai' && (
              <p className="done">
                Selesai. Tekan <kbd>Spasi</kbd> untuk main lagi.
              </p>
            )}
          </div>
        </div>

        <aside className="play-side" aria-label="Chord main">
          <div className="beat-dots" aria-hidden="true">
            {Array.from({ length: bar }, (_, i) => (
              <span key={`${i}-${playing ? beat : 'x'}`} className={playing && i === beatInBar ? 'on' : undefined} />
            ))}
          </div>

          <section className="play-now" aria-label="Chord sekarang">
            <p className="label">Sekarang</p>
            {curChord ? (
              <>
                <p key={`n${pos.chord}`} className="chordname huge pop">
                  {curChord.name}
                </p>
                {a ? (
                  <ChordDiagram shape={a} label={`Bentuk ${curChord.name}`} />
                ) : (
                  <p className="unverified-note">Belum ada bentuk terverifikasi.</p>
                )}
              </>
            ) : (
              <p className="chordname huge dim">–</p>
            )}
          </section>

          <section className="play-next" aria-label="Chord berikutnya">
            {nextChord ? (
              <>
                <div className="next-head">
                  <p className="label">Berikutnya</p>
                  <span className="chordname">{nextChord.name}</span>
                  <span className={`countdown${beatsToNext <= 1 ? ' hot' : ''}`} data-testid="countdown">
                    {beatsToNext} ketuk
                  </span>
                </div>
                {a && b && changing ? (
                  <div className="move">
                    <ChordDiagram shape={b} from={a} size="md" label={`Perpindahan ${curChord!.name} ke ${nextChord.name}`} />
                    <ul className="steps">
                      {explainParts(diffShapes(a, b))
                        .slice(0, 3)
                        .map((s) => (
                          <li key={s} className={s.includes(' tetap') ? 'keep' : undefined}>
                            {s.charAt(0).toUpperCase() + s.slice(1)}
                          </li>
                        ))}
                    </ul>
                  </div>
                ) : !changing && curChord ? (
                  <p className="quiet small">Chord sama, petik ulang.</p>
                ) : b ? (
                  <ChordDiagram shape={b} size="md" label={`Bentuk ${nextChord.name}`} />
                ) : (
                  <p className="unverified-note">Belum ada bentuk terverifikasi.</p>
                )}
              </>
            ) : (
              <p className="quiet">Chord terakhir.</p>
            )}
          </section>

          <p className="play-time" aria-label="Waktu">
            <span>{mmss(elapsed)}</span> / {mmss(total)}
          </p>
        </aside>
      </div>

      {status === 'masuk' && (
        <div className="count-in" aria-live="assertive">
          <span key={countIn}>{countIn}</span>
        </div>
      )}
      {tapping && (
        <TapSession
          song={song}
          beatsPerBar={settings.beatsPerBar}
          onClose={() => setTapping(false)}
          onApply={(sync) => {
            onSettings({ ...settings, sync, bpm: sync.bpm, beatsPerBar: sync.beatsPerBar });
            setTapping(false);
          }}
        />
      )}
      {stage && (
        <p className="stage-hint">
          <kbd>Spasi</kbd> main/jeda <kbd>←</kbd>
          <kbd>→</kbd> baris <kbd>↑</kbd>
          <kbd>↓</kbd> tempo <kbd>Esc</kbd> keluar
        </p>
      )}
    </div>
  );
}
