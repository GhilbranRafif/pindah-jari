import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Metronome } from '../../audio/metronome';
import type { SongPlan } from '../../core/optimizer/plan';
import { uniqueChords, type Song } from '../../core/parser';
import {
  BPM_MAX, BPM_MIN, buildTimeline, DURATION_MAX, DURATION_MIN, durationSeconds, parseDuration, playBpm, positionAt,
  type PlaySettings,
} from '../../core/play/timeline';
import { useChordName } from '../chordName';
import { Icon } from '../components/Icon';
import { ShapeStrip } from '../components/PlanControls';
import { sectionLabel } from '../components/SongSheet';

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

function fmtBpm(bpm: number): string {
  return Number.isInteger(bpm) ? String(bpm) : bpm.toFixed(1).replace('.', ',');
}

function isTyping(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && !!t.closest('input, select, textarea, dialog');
}

/** Mode Main: lirik bergulir mengikuti tempo, chord menyala tepat waktu, mode panggung. */
export function PlayView({ song, plan, settings, onSettings }: Props) {
  const tl = useMemo(
    () => buildTimeline(song, settings),
    [song, settings.beatsPerBar, settings.barsPerLine], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const nm = useChordName();
  const order = useMemo(() => uniqueChords(song), [song]);
  /** Tempo yang dipakai: dari durasi lagu bila diisi, kalau tidak dari BPM. */
  const bpm = playBpm(tl, settings);
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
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

  /** Bagian lagu untuk tombol lompat: baris pertama tiap bagian yang punya isi. */
  const parts = useMemo(
    () =>
      song.sections.flatMap((s, si) => {
        const line = tl.lines.findIndex((l) => l.section === si);
        return line < 0 ? [] : [{ section: si, line, label: sectionLabel(s.name) || `Bagian ${si + 1}` }];
      }),
    [song, tl],
  );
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
        bpmAt: () => bpmRef.current,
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
          // Hanya selama hitungan masuk; setelah lagu jalan, geser mundur tidak memicu hitungan lagi.
          if (countTarget.current !== null && sb < fromBeat) {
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

  /**
   * Geser posisi beberapa ketukan tanpa berhenti, untuk menyamakan gulir dengan lagu yang diputar
   * (durasi lagu meratakan waktu; intro atau bagian instrumental panjang bisa membuatnya meleset).
   */
  const nudge = useCallback(
    (d: number) => {
      if (status === 'masuk') return;
      const clamp = (b: number) => Math.min(tl.totalBeats - 1, Math.max(0, b));
      if (playing && last.current) {
        const cur = offset.current + last.current.beat;
        const target = clamp(cur + d);
        offset.current += target - cur;
        setBeat(target);
      } else setBeat((b) => clamp(Math.floor(Math.max(0, b)) + d));
    },
    [status, playing, tl.totalBeats],
  );

  const setBpm = useCallback(
    (next: number) => {
      const s = settingsRef.current;
      if (s.duration) {
        // Durasi diisi: tombol tempo memendekkan/memanjangkan durasi.
        const d = Math.round((tl.totalBeats * 60) / Math.max(1, next));
        onSettings({ ...s, duration: Math.min(DURATION_MAX, Math.max(DURATION_MIN, d)) });
      } else onSettings({ ...s, bpm: Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(next * 10) / 10)) });
    },
    [onSettings, tl.totalBeats],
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
      if (isTyping(e.target)) return;
      const cur = Math.max(0, pos.line);
      if (e.key === ' ') toggle();
      else if (e.key === 'ArrowRight') seekLine(cur + 1);
      else if (e.key === 'ArrowLeft') seekLine(pos.lineProgress > 0.25 || pos.line < 0 ? cur : cur - 1);
      else if (e.key === ',') nudge(-1);
      else if (e.key === '.') nudge(1);
      else if (e.key === 'ArrowUp') setBpm(bpmRef.current + 5);
      else if (e.key === 'ArrowDown') setBpm(bpmRef.current - 5);
      else if (e.key === 'p' || e.key === 'P') (stage ? exitStage : enterStage)();
      else if (e.key === 'Escape' && stage) exitStage();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, seekLine, nudge, setBpm, pos.line, pos.lineProgress, stage, enterStage, exitStage]);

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
  const beatsToNext = Math.ceil(pos.beatsToNext);
  const curSection = tl.lines[Math.max(0, pos.line)]?.section;
  const total = durationSeconds(tl, bpm);
  const elapsed = (Math.max(0, beat) * 60) / bpm;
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

        <div className="nudge" role="group" aria-label="Pas-kan dengan lagu">
          <span className="nudge-label">Pas-kan</span>
          <button className="ghost-btn sm" aria-label="Mundur satu ketuk" title="Lirik mendahului lagu (tombol ,)" onClick={() => nudge(-1)}>
            <kbd>,</kbd> Mundur
          </button>
          <button className="ghost-btn sm" aria-label="Maju satu ketuk" title="Lirik tertinggal dari lagu (tombol .)" onClick={() => nudge(1)}>
            Maju <kbd>.</kbd>
          </button>
        </div>

        <div className="tempo" role="group" aria-label="Tempo">
          <button className="round-btn sm" aria-label="Pelankan 5 BPM" onClick={() => setBpm(settings.bpm - 5)}>
            <Icon name="minus" size={16} />
          </button>
          <div className="bpm">
            <span className="bpm-num" data-testid="play-bpm">
              {fmtBpm(Math.round(bpm * 10) / 10)}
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
            value={Math.round(bpm)}
            onChange={(e) => setBpm(Number(e.target.value))}
          />
        </div>

        <DurationField
          key={settings.duration ?? 'kosong'}
          duration={settings.duration}
          total={total}
          onChange={(duration) => {
            const { duration: _drop, ...rest } = settings;
            onSettings(duration ? { ...rest, duration } : rest);
          }}
        />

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
          <label className="opt">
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

      <nav className="play-sections" aria-label="Bagian lagu">
        {parts.map((p) => (
          <button
            key={p.section}
            aria-current={p.section === curSection ? 'true' : undefined}
            onClick={() => seekLine(p.line)}
          >
            {p.label}
          </button>
        ))}
      </nav>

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
                              {nm(c.name)}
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

          <p className="play-next-line" aria-label="Chord berikutnya">
            {nextChord ? (
              <>
                <span className="label">Berikutnya</span>
                <span className="chordname">{nm(nextChord.name)}</span>
                <span className={`countdown${beatsToNext <= 1 ? ' hot' : ''}`} data-testid="countdown">
                  {beatsToNext} ketuk
                </span>
              </>
            ) : (
              <span className="label">Chord terakhir</span>
            )}
          </p>
          <ShapeStrip
            plan={plan}
            order={order}
            size="md"
            active={curChord?.name}
            next={nextChord && nextChord.name !== curChord?.name && beatsToNext <= 2 ? nextChord.name : undefined}
          />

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
      {stage && (
        <p className="stage-hint">
          <kbd>Spasi</kbd> main/jeda <kbd>←</kbd>
          <kbd>→</kbd> baris <kbd>,</kbd>
          <kbd>.</kbd> pas-kan <kbd>↑</kbd>
          <kbd>↓</kbd> tempo <kbd>Esc</kbd> keluar
        </p>
      )}
    </div>
  );
}

/** Durasi lagu asli (m:dd). Diisi = gulir dari awal sampai akhir lagu tepat sepanjang durasi ini. */
function DurationField({ duration, total, onChange }: { duration?: number; total: number; onChange: (d?: number) => void }) {
  const [text, setText] = useState(duration ? mmss(duration) : '');
  const parsed = text.trim() === '' ? undefined : parseDuration(text);
  const commit = () => {
    if (parsed === null) return;
    if (parsed !== duration) onChange(parsed);
  };
  return (
    <div className="duration">
      <label className="duration-field">
        Durasi lagu
        <input
          type="text"
          inputMode="numeric"
          placeholder={mmss(total)}
          value={text}
          aria-invalid={parsed === null}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit();
              (e.target as HTMLInputElement).blur();
            }
          }}
        />
      </label>
      <p className="duration-status" data-testid="duration-status">
        {parsed === null
          ? 'Tulis seperti 4:05'
          : duration
            ? 'Gulir mengikuti durasi lagu'
            : 'Isi durasi lagu aslinya agar gulir pas'}
      </p>
    </div>
  );
}
