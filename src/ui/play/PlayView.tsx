import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { SongPlan } from '../../core/optimizer/plan';
import { uniqueChords, type Song } from '../../core/parser';
import {
  BASE_PX_PER_SEC, clampSpeed, DURATION_MAX, DURATION_MIN, effectiveSpeed, parseDuration, pxPerSecond, SPEED_STEP,
  type PlaySettings,
} from '../../core/play/autoscroll';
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

function mmss(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const fmtSpeed = (v: number) => `${v.toFixed(1).replace('.', ',')}×`;

function isTyping(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && !!t.closest('input, select, textarea, dialog');
}

/**
 * Mode Main = autoscroll seperti Ultimate Guitar: lembar bergulir terus dengan kecepatan tetap,
 * tanpa hitungan masuk, tanpa sorotan per chord. Pengguna bebas menggulir sendiri kapan saja;
 * gulir otomatis melanjutkan dari posisi itu.
 */
export function PlayView({ song, plan, settings, onSettings }: Props) {
  const nm = useChordName();
  const order = useMemo(() => uniqueChords(song), [song]);
  const [playing, setPlaying] = useState(false);
  const [stage, setStage] = useState(false);
  const [distance, setDistance] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Kolom terlebar di lagu: ukuran huruf diperkecil agar baris tidak terpotong.
  const maxCh = useMemo(
    () =>
      Math.max(
        20,
        ...song.sections.flatMap((s) => s.lines.map((l) => Math.max(l.lyric.length, ...l.chords.map((c) => c.col + c.name.length)))),
      ),
    [song],
  );
  const hasLines = song.sections.some((s) => s.lines.length > 0);

  /** Jarak gulir total; berubah saat ukuran layar atau mode panggung berubah. */
  useEffect(() => {
    const sc = scrollerRef.current;
    if (!sc) return;
    const measure = () => setDistance(Math.max(0, sc.scrollHeight - sc.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(sc);
    if (sc.firstElementChild) ro.observe(sc.firstElementChild);
    return () => ro.disconnect();
  }, [stage, song]);

  // Gulir otomatis. Posisi pecahan disimpan sendiri (scrollTop dibulatkan browser); bila pengguna
  // menggulir sendiri, posisi itu yang dipakai sebagai titik lanjut.
  useEffect(() => {
    if (!playing) return;
    const sc = scrollerRef.current;
    if (!sc) return;
    let raf = 0;
    let prev = performance.now();
    let y = sc.scrollTop;
    const frame = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, now - prev) / 1000);
      prev = now;
      if (Math.abs(sc.scrollTop - y) > 2) y = sc.scrollTop;
      const max = sc.scrollHeight - sc.clientHeight;
      y = Math.min(max, y + pxPerSecond(settingsRef.current, max) * dt);
      sc.scrollTop = y;
      if (y >= max - 0.5) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toggle = useCallback(() => {
    const sc = scrollerRef.current;
    if (!playing && sc && sc.scrollTop >= sc.scrollHeight - sc.clientHeight - 1) sc.scrollTop = 0;
    setPlaying((p) => !p);
  }, [playing]);

  const toTop = useCallback(() => {
    scrollerRef.current?.scrollTo({ top: 0 });
  }, []);

  const speed = effectiveSpeed(settings, distance);
  const setSpeed = useCallback(
    (next: number) => {
      const s = settingsRef.current;
      const v = clampSpeed(next);
      if (s.duration && distance > 0) {
        // Durasi diisi: kecepatan diturunkan dari durasi, jadi tombol kecepatan mengubah durasi.
        const d = Math.round(distance / (v * BASE_PX_PER_SEC));
        onSettings({ ...s, duration: Math.min(DURATION_MAX, Math.max(DURATION_MIN, d)) });
      } else onSettings({ ...s, speed: v });
    },
    [onSettings, distance],
  );

  const jumpTo = useCallback((section: number) => {
    const sc = scrollerRef.current;
    const el = sc?.querySelector<HTMLElement>(`[data-section="${section}"]`);
    if (sc && el) sc.scrollTo({ top: el.offsetTop - 12 });
  }, []);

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

  // Keyboard: spasi main/jeda, - dan + kecepatan, P panggung, Esc keluar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (e.key === ' ') toggle();
      else if (e.key === '-' || e.key === '_') setSpeed(speed - SPEED_STEP);
      else if (e.key === '+' || e.key === '=') setSpeed(speed + SPEED_STEP);
      else if (e.key === 'p' || e.key === 'P') (stage ? exitStage : enterStage)();
      else if (e.key === 'Escape' && stage) exitStage();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, setSpeed, speed, stage, enterStage, exitStage]);

  if (!hasLines) {
    return (
      <main className="play empty-play">
        <p className="quiet">Lagu ini tidak memuat lirik atau chord untuk dimainkan.</p>
      </main>
    );
  }

  const parts = song.sections.flatMap((s, si) =>
    s.lines.length > 0 ? [{ section: si, label: sectionLabel(s.name) || `Bagian ${si + 1}` }] : [],
  );

  return (
    <div ref={rootRef} className={`play${stage ? ' stage' : ''}`} data-playing={playing}>
      <header className="play-bar">
        <div className="play-title">
          <h1>{song.title || 'Tanpa judul'}</h1>
          {song.artist && <p className="artist">{song.artist}</p>}
        </div>

        <div className="transport" role="group" aria-label="Gulir otomatis">
          <button className={`play-btn${playing ? ' on' : ''}`} aria-label={playing ? 'Jeda' : 'Main'} onClick={toggle}>
            <Icon name={playing ? 'pause' : 'play'} size={28} />
          </button>
          <button className="round-btn" aria-label="Kembali ke atas" title="Kembali ke atas" onClick={toTop}>
            <Icon name="restart" size={18} />
          </button>
        </div>

        <div className="speed" role="group" aria-label="Kecepatan gulir">
          <span className="speed-label">Kecepatan</span>
          <button className="round-btn sm" aria-label="Pelankan" onClick={() => setSpeed(speed - SPEED_STEP)}>
            <Icon name="minus" size={16} />
          </button>
          <span className="speed-num" data-testid="play-speed">
            {fmtSpeed(speed)}
          </span>
          <button className="round-btn sm" aria-label="Cepatkan" onClick={() => setSpeed(speed + SPEED_STEP)}>
            <Icon name="plus" size={16} />
          </button>
        </div>

        <DurationField
          key={settings.duration ?? 'kosong'}
          duration={settings.duration}
          onChange={(duration) => onSettings(duration ? { ...settings, duration } : { speed: settings.speed })}
        />

        <button className="ghost-btn stage-btn" onClick={stage ? exitStage : () => void enterStage()}>
          <Icon name={stage ? 'exit' : 'stage'} size={18} />
          {stage ? 'Keluar panggung' : 'Mode panggung'}
        </button>
      </header>

      {parts.length > 1 && (
        <nav className="play-sections" aria-label="Bagian lagu">
          {parts.map((p) => (
            <button key={p.section} onClick={() => jumpTo(p.section)}>
              {p.label}
            </button>
          ))}
        </nav>
      )}

      <div className="play-body">
        <div
          className="play-scroller"
          ref={scrollerRef}
          tabIndex={0}
          aria-label="Lirik"
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          style={{ '--maxch': maxCh } as CSSProperties}
        >
          <div className="play-sheet">
            {song.sections.map((s, si) =>
              s.lines.length === 0 ? null : (
                <section key={si} className="play-part" data-section={si}>
                  {s.name && <h3>{sectionLabel(s.name)}</h3>}
                  {s.lines.map((l, li) => (
                    <div key={li} className="prow">
                      {l.chords.length > 0 && (
                        <div className="pchords">
                          {l.chords.map((c, k) => (
                            <span
                              key={k}
                              className={`pchord${plan.shapes.has(c.name) ? '' : ' unverified'}`}
                              style={{ left: `${c.col}ch` }}
                            >
                              {nm(c.name)}
                            </span>
                          ))}
                        </div>
                      )}
                      {l.lyric.trim() && <p className="plyric">{l.lyric}</p>}
                    </div>
                  ))}
                </section>
              ),
            )}
            <div className="play-pad" />
          </div>
        </div>

        <aside className="play-side" aria-label="Bentuk chord">
          <p className="label">Chord lagu ini</p>
          <ShapeStrip plan={plan} order={order} size="md" />
          {settings.duration && distance > 0 && (
            <p className="play-time" aria-label="Waktu">
              <span>{mmss((scrollTop / distance) * settings.duration)}</span> / {mmss(settings.duration)}
            </p>
          )}
        </aside>
      </div>

      {stage && (
        <p className="stage-hint">
          <kbd>Spasi</kbd> main/jeda <kbd>-</kbd>
          <kbd>+</kbd> kecepatan <kbd>Esc</kbd> keluar
        </p>
      )}
    </div>
  );
}

/** Durasi lagu asli (m:dd). Diisi = gulir dari awal sampai akhir tepat sepanjang durasi ini. */
function DurationField({ duration, onChange }: { duration?: number; onChange: (d?: number) => void }) {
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
          placeholder="4:00"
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
        {parsed === null ? 'Tulis seperti 4:05' : duration ? 'Kecepatan mengikuti durasi' : 'Opsional: isi agar habis pas di akhir lagu'}
      </p>
    </div>
  );
}
