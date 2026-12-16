import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { chordOccurrences, type Song } from '../../core/parser';
import { chordBeats, fitTempo, MIN_TAPS, quantizeTaps, tapTargets, type TapSync } from '../../core/play/tapSync';
import { BPM_MAX, BPM_MIN } from '../../core/play/timeline';
import { sectionLabel } from '../components/SongSheet';

interface Props {
  song: Song;
  beatsPerBar: number;
  onApply: (sync: TapSync) => void;
  onClose: () => void;
}

type Step = 'intro' | 'ketuk' | 'hasil';

/** Tempo tampil: satu desimal hanya bila perlu. */
export function fmtBpm(bpm: number): string {
  return Number.isInteger(bpm) ? String(bpm) : bpm.toFixed(1).replace('.', ',');
}

function quality(error: number): { text: string; level: 'rapi' | 'cukup' | 'kurang' } {
  if (error < 0.12) return { level: 'rapi', text: 'Ketukanmu rapi.' };
  if (error < 0.22) return { level: 'cukup', text: 'Cukup rapi; beberapa ketukan sedikit meleset dan sudah dibulatkan.' };
  return { level: 'kurang', text: 'Ketukan kurang rata. Jadwal tetap bisa dipakai, tapi ketuk ulang biasanya lebih pas.' };
}

/**
 * Sesi ketuk: pengguna memutar lagu aslinya sendiri dan mengetuk satu tombol
 * setiap kali chord berganti. Tempo dan ketukan per chord dihitung otomatis.
 */
export function TapSession({ song, beatsPerBar, onApply, onClose }: Props) {
  const targets = useMemo(() => tapTargets(song), [song]);
  const occ = useMemo(() => chordOccurrences(song), [song]);
  const [step, setStep] = useState<Step>('intro');
  /** Waktu ketukan (ms, jam performance). */
  const [taps, setTaps] = useState<number[]>([]);
  const [factor, setFactor] = useState(1);

  const secs = useMemo(() => taps.map((t) => (t - taps[0]!) / 1000), [taps]);
  const fit = useMemo(() => fitTempo(secs, beatsPerBar), [secs, beatsPerBar]);
  // Ketukan terakhir yang mungkin: awal tiap target + akhir chord terakhir.
  const maxTaps = targets.length + 1;

  const tap = useCallback(
    (at: number) => {
      setTaps((t) => {
        // Ketukan ganda tak sengaja (< 120 ms) diabaikan.
        if (t.length >= maxTaps || (t.length > 0 && at - t[t.length - 1]! < 120)) return t;
        return [...t, at];
      });
    },
    [maxTaps],
  );
  useEffect(() => {
    if (taps.length === maxTaps) setStep('hasil');
  }, [taps.length, maxTaps]);
  const undo = useCallback(() => setTaps((t) => t.slice(0, -1)), []);
  const finish = useCallback(() => {
    if (taps.length >= MIN_TAPS) setStep('hasil');
  }, [taps.length]);
  const restart = useCallback(() => {
    setTaps([]);
    setFactor(1);
    setStep('ketuk');
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (step === 'intro' && e.key === 'Enter') setStep('ketuk');
      else if (step === 'ketuk' && (e.key === ' ' || e.key === 'j' || e.key === 'J')) {
        if (!e.repeat) tap(e.timeStamp || performance.now());
      } else if (step === 'ketuk' && e.key === 'Backspace') undo();
      else if (step === 'ketuk' && e.key === 'Enter') finish();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, tap, undo, finish, onClose]);

  const sync = useMemo<TapSync | null>(
    () =>
      fit
        ? { taps: secs.map((s) => Math.round(s * 1000) / 1000), bpm: Math.round(fit.bpm * factor * 10) / 10, beatsPerBar }
        : null,
    [fit, secs, factor, beatsPerBar],
  );
  const cover = useMemo(() => (sync ? chordBeats(song, sync) : null), [song, sync]);

  // Target sekarang (chord yang sedang berbunyi) dan target yang ditunggu.
  const cur = taps.length > 0 ? targets[taps.length - 1] : undefined;
  const waiting = targets[taps.length];
  const ctx = waiting ? occ[waiting.start]! : cur ? occ[cur.start]! : undefined;
  const ctxLine = ctx ? song.sections[ctx.section]!.lines[ctx.line]! : undefined;

  return (
    <div className="tap-session" role="dialog" aria-modal="true" aria-label="Sesi ketuk">
      <header className="tap-head">
        <div>
          <p className="label">Sesi ketuk</p>
          <h2>{song.title || 'Tanpa judul'}</h2>
        </div>
        <button className="ghost-btn quiet-btn" onClick={onClose}>
          Batal
        </button>
      </header>

      {step === 'intro' && (
        <section className="tap-intro">
          <h3>Ajari aplikasi tempo lagunya</h3>
          <ol className="tap-steps">
            <li>
              <span>Putar lagu aslinya dari HP atau aplikasi musikmu.</span>
            </li>
            <li>
              <span>
                Ketuk tombol besar (atau <kbd>Spasi</kbd>) <strong>tepat saat chord berganti</strong>. Ketukan pertama:
                saat chord pertama mulai.
              </span>
            </li>
            <li>
              <span>Aplikasi menghitung sendiri tempo dan berapa ketukan tiap chord.</span>
            </li>
          </ol>
          <p className="quiet">
            Tidak perlu sampai habis. Bagian yang berulang dengan chord sama (misalnya Chorus kedua) memakai hasil yang
            sama. Chord sama yang berurutan cukup diketuk sekali.
          </p>
          <button className="primary" onClick={() => setStep('ketuk')}>
            Mulai mengetuk
          </button>
        </section>
      )}

      {step === 'ketuk' && (
        <section className="tap-run">
          <div className="tap-prompt" aria-live="polite">
            <div className="tap-now">
              <p className="label">Sekarang</p>
              <p className="chordname huge" key={`c${taps.length}`}>
                {cur ? cur.name : '–'}
              </p>
            </div>
            <div className="tap-wait">
              <p className="label">{waiting ? (taps.length === 0 ? 'Ketuk saat chord pertama mulai' : 'Ketuk saat pindah ke') : 'Ketuk saat chord terakhir selesai'}</p>
              <p className="chordname big" data-testid="tap-next">
                {waiting ? waiting.name : 'Selesai'}
              </p>
            </div>
          </div>

          {ctx && ctxLine && (
            <div className="tap-context" aria-hidden="true">
              <p className="tap-part">{sectionLabel(song.sections[ctx.section]!.name) || ' '}</p>
              <div className="tap-line">
                <div className="pchords" style={{ width: `${Math.max(ctxLine.lyric.length, ...ctxLine.chords.map((c) => c.col + c.name.length))}ch` }}>
                  {ctxLine.chords.map((c, k) => {
                    const g = ctx.index - ctx.slot + k;
                    const on = waiting && g >= waiting.start && g < waiting.start + waiting.count;
                    return (
                      <span key={k} className={`pchord${on ? ' soon' : ''}`} style={{ left: `${c.col}ch` }}>
                        {c.name}
                      </span>
                    );
                  })}
                </div>
                <p className="plyric">{ctxLine.lyric.trim() ? ctxLine.lyric : 'instrumental'}</p>
              </div>
            </div>
          )}

          <button
            className="tap-pad"
            data-testid="tap-pad"
            onPointerDown={(e) => {
              e.preventDefault();
              tap(e.timeStamp || performance.now());
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          >
            <span key={taps.length} className={taps.length ? 'hit' : undefined} />
            KETUK
          </button>

          <div className="tap-meter">
            <div className="tap-progress" aria-hidden="true">
              <span style={{ transform: `scaleX(${Math.min(1, taps.length / maxTaps)})` }} />
            </div>
            <p>
              <span data-testid="tap-count">{Math.max(0, taps.length - 1)}</span> dari {targets.length} pergantian
              {fit && (
                <>
                  {' '}
                  · kira-kira <strong>{fmtBpm(Math.round(fit.bpm))} BPM</strong>
                </>
              )}
            </p>
          </div>

          <div className="tap-actions">
            <button className="ghost-btn" onClick={undo} disabled={taps.length === 0}>
              Batal ketuk terakhir <kbd>⌫</kbd>
            </button>
            <button className="primary" onClick={finish} disabled={taps.length < MIN_TAPS}>
              Selesai <kbd>Enter</kbd>
            </button>
          </div>
        </section>
      )}

      {step === 'hasil' && !fit && (
        <section className="tap-result">
          <p>Ketukan terlalu sedikit untuk menghitung tempo (minimal {MIN_TAPS}).</p>
          <div className="tap-actions">
            <button className="primary" onClick={restart}>
              Ketuk ulang
            </button>
          </div>
        </section>
      )}

      {step === 'hasil' && fit && sync && cover && (
        <section className="tap-result">
          <div className="tap-tempo">
            <p className="label">Tempo lagu</p>
            <p className="tap-bpm">
              <span data-testid="tap-bpm">{fmtBpm(sync.bpm)}</span>
              <small>BPM</small>
            </p>
            <div className="tap-factor" role="group" aria-label="Koreksi tempo">
              <span className="quiet small">Klik metronom terasa terlalu cepat atau pelan?</span>
              <button
                className={`ghost-btn${factor === 0.5 ? ' on' : ''}`}
                disabled={fit.bpm / 2 < BPM_MIN}
                onClick={() => setFactor(factor === 0.5 ? 1 : 0.5)}
              >
                Setengahkan
              </button>
              <button
                className={`ghost-btn${factor === 2 ? ' on' : ''}`}
                disabled={fit.bpm * 2 > BPM_MAX}
                onClick={() => setFactor(factor === 2 ? 1 : 2)}
              >
                Dua kali
              </button>
            </div>
            <p className={`tap-quality ${quality(fit.error).level}`}>{quality(fit.error).text}</p>
          </div>

          <div className="tap-strip-wrap">
            <p className="label">Jumlah ketukan tiap chord yang kamu ketuk</p>
            <ol className="tap-strip" data-testid="tap-strip">
              {(() => {
                const pos = quantizeTaps(sync.taps, sync.bpm);
                return targets.slice(0, pos.length - 1).map((t, j) => {
                  const k = pos[j + 1]! - pos[j]!;
                  return (
                    <li key={j} style={{ flexGrow: k, '--i': j } as CSSProperties} title={`${t.name}: ${k} ketuk`}>
                      <span className="chordname">{t.name}</span>
                      <span className="beats">{k}</span>
                    </li>
                  );
                });
              })()}
            </ol>
            <p className="quiet small">
              {cover.tapped} chord dari ketukanmu
              {cover.reused > 0 && `, ${cover.reused} dari bagian berulang`}
              {(() => {
                const rest = cover.beats.filter((b) => b === undefined).length;
                return rest > 0 ? `, ${rest} masih memakai jadwal baris.` : '. Seluruh lagu terjadwal.';
              })()}
            </p>
          </div>

          <div className="tap-actions">
            <button className="ghost-btn" onClick={restart}>
              Ketuk ulang
            </button>
            <button className="primary" onClick={() => onApply(sync)}>
              Pakai jadwal ini
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
