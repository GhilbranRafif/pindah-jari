import { useEffect, useMemo, useRef, useState } from 'react';
import { Metronome } from '../../audio/metronome';
import type { SongPlan } from '../../core/optimizer/plan';
import type { SongSection } from '../../core/parser';
import {
  DEFAULT_RAMP, loopChangesPerMinute, loopLength, sectionSteps, stepAtBeat, tempoForLoop, type TempoRamp,
} from '../../core/practice/loop';
import { useChordName } from '../chordName';
import { ChordDiagram } from '../components/ChordDiagram';
import { sectionLabel } from '../components/SongSheet';

interface Props {
  section: SongSection;
  label: string;
  plan: SongPlan;
  onFinish: (r: { seconds: number; changes: number; perMinute: number; bpm: number }) => void;
}

const BEATS_PER_BAR = 4;

function NumberField(props: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="num">
      {props.label}
      <input
        type="number"
        min={props.min}
        max={props.max}
        value={props.value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) props.onChange(Math.min(props.max, Math.max(props.min, n)));
        }}
      />
    </label>
  );
}

/** Loop satu bagian lagu dengan metronom; tempo naik bertahap tiap beberapa putaran. */
export function LoopPanel({ section, label, plan, onFinish }: Props) {
  const [ramp, setRamp] = useState<TempoRamp>(DEFAULT_RAMP);
  const [beatsPerChord, setBeatsPerChord] = useState(4);
  const [sound, setSound] = useState(true);
  const [beat, setBeat] = useState<{ beat: number; bpm: number } | null>(null);
  const steps = useMemo(() => sectionSteps(section, beatsPerChord), [section, beatsPerChord]);
  const metro = useRef<Metronome | null>(null);
  const started = useRef(0);
  const changes = useRef(0);
  const maxBpm = useRef(0);
  const running = beat !== null;

  const stop = (save: boolean) => {
    // close() juga menutup AudioContext; tanpa ini setiap Mulai membuat konteks audio baru yang tak pernah dilepas.
    void metro.current?.close();
    metro.current = null;
    if (save && started.current) {
      const seconds = (performance.now() - started.current) / 1000;
      if (seconds >= 5) {
        onFinish({
          seconds: Math.round(seconds),
          changes: changes.current,
          perMinute: (changes.current * 60) / seconds,
          bpm: maxBpm.current,
        });
      }
    }
    started.current = 0;
    setBeat(null);
  };

  useEffect(() => () => stop(false), [section]);

  const start = async () => {
    const len = loopLength(steps);
    if (len === 0) return;
    changes.current = 0;
    maxBpm.current = 0;
    let lastStep = -1;
    const m = new Metronome({
      beatsPerBar: BEATS_PER_BAR,
      sound,
      bpmAt: (n) => tempoForLoop(ramp, Math.floor(n / len)),
      onBeat: ({ beat: n, bpm }) => {
        const { step } = stepAtBeat(steps, n);
        if (lastStep !== -1 && step !== lastStep && steps[step]!.chord !== steps[lastStep]!.chord) changes.current++;
        lastStep = step;
        maxBpm.current = Math.max(maxBpm.current, bpm);
        setBeat({ beat: n, bpm });
      },
    });
    metro.current = m;
    started.current = performance.now();
    setBeat({ beat: -1, bpm: ramp.start });
    await m.start();
  };

  const len = loopLength(steps);
  const pos = beat && beat.beat >= 0 ? stepAtBeat(steps, beat.beat) : { step: 0, loop: 0 };
  const cur = steps[pos.step];
  const nxt = steps[(pos.step + 1) % steps.length];
  const nm = useChordName();
  const curShape = cur ? plan.shapes.get(cur.chord) : undefined;
  const prevStep = steps[(pos.step - 1 + steps.length) % steps.length];
  const prevShape = prevStep ? plan.shapes.get(prevStep.chord) : undefined;
  const bpm = beat?.bpm ?? ramp.start;
  const beatInBar = beat && beat.beat >= 0 ? beat.beat % BEATS_PER_BAR : -1;

  return (
    <section className="loop" aria-label="Loop bagian">
      <h2>
        <span className="big-title">{label}</span>
        <span className="count">
          {steps.length} chord, {len} ketukan
        </span>
      </h2>

      {steps.length === 0 ? (
        <p className="quiet">Bagian ini tidak memuat chord.</p>
      ) : running ? (
        <div className="loop-run">
          <div className="beats" aria-hidden="true">
            {Array.from({ length: BEATS_PER_BAR }, (_, i) => (
              <span key={i} className={i === beatInBar ? 'on' : undefined} />
            ))}
          </div>
          <div className="loop-now">
            <span className="chordname big">{cur && nm(cur.chord)}</span>
            {curShape ? (
              <ChordDiagram shape={curShape} from={prevShape} label={`Bentuk ${cur ? nm(cur.chord) : ''}`} />
            ) : (
              <p className="unverified-note">belum ada bentuk terverifikasi</p>
            )}
            <p className="quiet">
              Berikutnya <b className="chordname">{nxt && nm(nxt.chord)}</b>
            </p>
          </div>
          <dl className="loop-stats" aria-live="off">
            <div>
              <dt>Tempo</dt>
              <dd>
                <span className="stat" data-testid="bpm">{bpm}</span> BPM
              </dd>
            </div>
            <div>
              <dt>Putaran</dt>
              <dd>
                <span className="stat">{pos.loop + 1}</span>
              </dd>
            </div>
            <div>
              <dt>Perpindahan per menit</dt>
              <dd>
                <span className="stat">{loopChangesPerMinute(steps, bpm).toFixed(0)}</span>
              </dd>
            </div>
          </dl>
          <button className="primary" onClick={() => stop(true)}>
            Berhenti dan simpan
          </button>
        </div>
      ) : (
        <>
          <p className="loop-seq mono">{steps.map((s) => nm(s.chord)).join('  ')}</p>
          <div className="loop-settings">
            <NumberField label="Tempo awal" value={ramp.start} min={30} max={240} onChange={(n) => setRamp({ ...ramp, start: n })} />
            <NumberField label="Tempo target" value={ramp.target} min={30} max={240} onChange={(n) => setRamp({ ...ramp, target: n })} />
            <NumberField label="Naik (BPM)" value={ramp.step} min={0} max={30} onChange={(n) => setRamp({ ...ramp, step: n })} />
            <NumberField label="Tiap (putaran)" value={ramp.loopsPerStep} min={1} max={16} onChange={(n) => setRamp({ ...ramp, loopsPerStep: n })} />
          </div>
          <div className="loop-settings">
            <fieldset className="seg">
              <legend>Ketukan per chord</legend>
              {[2, 4, 8].map((n) => (
                <label key={n} className={beatsPerChord === n ? 'on' : undefined}>
                  <input type="radio" name="bpc" checked={beatsPerChord === n} onChange={() => setBeatsPerChord(n)} />
                  <span>{n}</span>
                </label>
              ))}
            </fieldset>
            <label className="toggle">
              <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} />
              Bunyi klik
            </label>
          </div>
          <p className="quiet small">
            Ritme tidak ada di PDF, jadi tiap chord yang tertulis diberi {beatsPerChord} ketukan. Pada{' '}
            {ramp.start} BPM ini berarti {loopChangesPerMinute(steps, ramp.start).toFixed(0)} perpindahan per menit.
          </p>
          <button className="primary" onClick={() => void start()}>
            Mulai loop {sectionLabel(section.name) || label}
          </button>
        </>
      )}
    </section>
  );
}
