import { useEffect, useRef, useState } from 'react';
import { diffShapes } from '../../core/optimizer/cost';
import { explainParts } from '../../core/optimizer/explain';
import type { SongPlan } from '../../core/optimizer/plan';
import type { PairDrill } from '../../core/practice/drills';
import { ChangeCounter, perMinute, type PracticeRecord } from '../../core/practice/session';
import { useChordName } from '../chordName';
import { ChordDiagram } from '../components/ChordDiagram';

interface Props {
  drill: PairDrill;
  plan: SongPlan;
  best: PracticeRecord | undefined;
  onFinish: (r: { seconds: number; changes: number; perMinute: number }) => void;
}

const DURATIONS = [30, 60, 120];

export function pairLabel(d: PairDrill): string {
  return `${d.a} ↔ ${d.b}`;
}

/**
 * Drill "satu menit": pindah bolak-balik A dan B secepat mungkin dengan bersih;
 * tekan spasi tiap kali bentuk baru berbunyi bersih.
 */
export function PairDrillPanel({ drill, plan, best, onFinish }: Props) {
  const nm = useChordName();
  const a = plan.shapes.get(drill.a);
  const b = plan.shapes.get(drill.b);
  const [duration, setDuration] = useState(60);
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState(duration);
  const [count, setCount] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const counter = useRef<ChangeCounter | null>(null);
  const endAt = useRef(0);

  useEffect(() => {
    setRunning(false);
    setCount(0);
    setResult(null);
    setLeft(duration);
  }, [drill.key, duration]);

  const tap = () => {
    if (!running || !counter.current) return;
    setCount(counter.current.tap(performance.now()));
  };

  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if ((e.target as HTMLElement).closest('button, input, select, textarea')) return;
      e.preventDefault();
      tap();
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setInterval(() => {
      const remain = Math.max(0, Math.ceil((endAt.current - performance.now()) / 1000));
      setLeft(remain);
      if (remain === 0) {
        window.clearInterval(timer);
        setRunning(false);
        const changes = counter.current?.count ?? 0;
        const pm = perMinute(changes, duration);
        setResult(pm);
        onFinish({ seconds: duration, changes, perMinute: pm });
      }
    }, 100);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearInterval(timer);
    };
  }, [running]);

  const start = () => {
    counter.current = new ChangeCounter(performance.now());
    endAt.current = performance.now() + duration * 1000;
    setCount(0);
    setResult(null);
    setLeft(duration);
    setRunning(true);
  };

  if (!a || !b) {
    return <p className="unverified-note">Pasangan ini memuat chord tanpa bentuk terverifikasi.</p>;
  }
  // Bentuk yang harus dibentuk sekarang: mulai dari A, bergantian tiap ketukan berhasil.
  const target = count % 2 === 0 ? a : b;
  const other = count % 2 === 0 ? b : a;
  const targetName = count % 2 === 0 ? drill.a : drill.b;

  return (
    <section className="drill" aria-label="Drill pasangan">
      <h2>
        <span className="chordname big">{`${nm(drill.a)} ↔ ${nm(drill.b)}`}</span>
        <span className="count">{drill.count}× di lagu ini</span>
      </h2>

      {running ? (
        <div className="drill-run">
          <div className="drill-target">
            <p className="quiet">Bentuk sekarang</p>
            <span className="chordname big">{nm(targetName)}</span>
            <ChordDiagram shape={target} from={other} label={`Bentuk ${nm(targetName)}`} />
          </div>
          <div className="drill-stats" aria-live="polite">
            <p>
              <span className="stat">{left}</span> detik
            </p>
            <p>
              <span className="stat">{count}</span> perpindahan
            </p>
            <button className="primary big-btn" onClick={tap}>
              Pindah bersih
            </button>
            <p className="quiet small">Atau tekan spasi tiap kali bentuk baru berbunyi bersih.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="pair-diagrams">
            <figure>
              <ChordDiagram shape={a} from={b} size="md" label={`Bentuk ${nm(drill.a)}`} />
              <figcaption className="chordname">{nm(drill.a)}</figcaption>
            </figure>
            <figure>
              <ChordDiagram shape={b} from={a} size="md" label={`Bentuk ${nm(drill.b)}`} />
              <figcaption className="chordname">{nm(drill.b)}</figcaption>
            </figure>
          </div>
          <ul className="steps">
            {explainParts(diffShapes(a, b)).map((s) => (
              <li key={s} className={s.includes(' tetap') ? 'keep' : undefined}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </li>
            ))}
          </ul>
          {result !== null && (
            <p className="result" role="status">
              <span className="stat">{result.toFixed(0)}</span> perpindahan per menit
              {best && best.perMinute > result ? `, rekor ${best.perMinute.toFixed(0)}` : best ? ', rekor baru' : ''}
            </p>
          )}
          <div className="drill-start">
            <fieldset className="seg">
              <legend>Lama</legend>
              {DURATIONS.map((d) => (
                <label key={d} className={duration === d ? 'on' : undefined}>
                  <input type="radio" name="dur" checked={duration === d} onChange={() => setDuration(d)} />
                  <span>{d} detik</span>
                </label>
              ))}
            </fieldset>
            <button className="primary" onClick={start}>
              {result === null ? 'Mulai' : 'Ulangi'}
            </button>
          </div>
          {best && result === null && (
            <p className="quiet">Rekor: {best.perMinute.toFixed(0)} perpindahan per menit.</p>
          )}
        </>
      )}
    </section>
  );
}
