import { useEffect, useMemo, useState } from 'react';
import type { SongPlan } from '../../core/optimizer/plan';
import type { Song } from '../../core/parser';
import { chordList, pairDrills } from '../../core/practice/drills';
import { changesPerLoop, sectionSteps } from '../../core/practice/loop';
import { bestByLabel, type PracticeKind, type PracticeRecord } from '../../core/practice/session';
import { listPractice, newId, savePractice } from '../../storage/db';
import { useChordName } from '../chordName';
import { ChordDiagram } from '../components/ChordDiagram';
import { sectionLabel } from '../components/SongSheet';
import { LoopPanel } from './LoopPanel';
import { PairDrillPanel, pairLabel } from './PairDrillPanel';

interface Props {
  songId: string;
  song: Song;
  plan: SongPlan;
  order: string[];
}

type Mode = { kind: 'pasangan'; key: string } | { kind: 'loop'; section: number };

/** Nama bagian unik untuk riwayat, mis. "Chorus (ke-2)". */
function sectionTitle(song: Song, i: number): string {
  const name = sectionLabel(song.sections[i]!.name) || `Bagian ${i + 1}`;
  const same = song.sections.slice(0, i + 1).filter((s) => s.name === song.sections[i]!.name).length;
  const total = song.sections.filter((s) => s.name === song.sections[i]!.name).length;
  return total > 1 ? `${name} (ke-${same})` : name;
}

function when(at: number): string {
  return new Date(at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function PracticeView({ songId, song, plan, order }: Props) {
  const nm = useChordName();
  const chords = useMemo(() => chordList(plan, order), [plan, order]);
  const drills = useMemo(() => pairDrills(plan), [plan]);
  const sections = useMemo(
    () => song.sections.map((s, i) => ({ i, steps: sectionSteps(s, 4) })).filter((x) => x.steps.length > 0),
    [song],
  );
  const [mode, setMode] = useState<Mode | null>(drills[0] ? { kind: 'pasangan', key: drills[0].key } : null);
  const [history, setHistory] = useState<PracticeRecord[]>([]);

  useEffect(() => {
    void listPractice(songId).then(setHistory);
  }, [songId]);

  const best = useMemo(() => bestByLabel(history), [history]);

  const record = async (kind: PracticeKind, label: string, r: { seconds: number; changes: number; perMinute: number; bpm?: number }) => {
    const rec: PracticeRecord = { id: newId(), songId, kind, label, at: Date.now(), ...r };
    await savePractice(rec);
    setHistory((h) => [rec, ...h]);
  };

  const drill = mode?.kind === 'pasangan' ? drills.find((d) => d.key === mode.key) : undefined;

  return (
    <div className="workspace practice">
      <div className="left">
        <header className="song-head">
          <h1>Latihan {song.title || 'tanpa judul'}</h1>
        </header>

        <section aria-label="Chord di lagu ini" className="block">
          <h2>Chord di lagu ini</h2>
          <div className="strip quiet-strip">
            {chords.map((c) => (
              <figure key={c.name} className="strip-item">
                {c.voicing ? (
                  <ChordDiagram shape={c.voicing} size="sm" label={`Bentuk ${nm(c.name)}`} />
                ) : (
                  <span className="strip-missing">belum ada bentuk terverifikasi</span>
                )}
                <figcaption className="chordname">{nm(c.name)}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section aria-label="Pasangan perpindahan" className="block">
          <h2>Pasangan perpindahan</h2>
          <p className="quiet small">Yang paling berat dikali paling sering muncul ada di atas.</p>
          <ol className="pairs">
            {drills.map((d) => {
              const label = pairLabel(d);
              const b = best.get(label);
              const on = mode?.kind === 'pasangan' && mode.key === d.key;
              return (
                <li key={d.key}>
                  <button className={on ? 'pick on' : 'pick'} onClick={() => setMode({ kind: 'pasangan', key: d.key })}>
                    <span className="chordname">{`${nm(d.a)} ↔ ${nm(d.b)}`}</span>
                    <span className="meta">{d.count}× di lagu</span>
                    <span className="meter" aria-hidden="true">
                      <span style={{ width: `${(100 * d.weight) / (drills[0]?.weight || 1)}%` }} />
                    </span>
                    <span className="meta best">{b ? `rekor ${b.perMinute.toFixed(0)}/menit` : 'belum dilatih'}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-label="Loop per bagian" className="block">
          <h2>Loop per bagian</h2>
          <ul className="pairs">
            {sections.map(({ i, steps }) => {
              const label = sectionTitle(song, i);
              const on = mode?.kind === 'loop' && mode.section === i;
              return (
                <li key={i}>
                  <button className={on ? 'pick on' : 'pick'} onClick={() => setMode({ kind: 'loop', section: i })}>
                    <span>{label}</span>
                    <span className="meta">
                      {steps.length} chord, {changesPerLoop(steps)} perpindahan per putaran
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-label="Riwayat latihan" className="block">
          <h2>Riwayat</h2>
          {history.length === 0 ? (
            <p className="quiet">Belum ada latihan tersimpan untuk lagu ini.</p>
          ) : (
            <table className="history">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Latihan</th>
                  <th>Perpindahan per menit</th>
                  <th>Tempo</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 12).map((r) => (
                  <tr key={r.id}>
                    <td>{when(r.at)}</td>
                    <td>{r.label}</td>
                    <td className="num-cell">
                      {r.perMinute.toFixed(0)}
                      {best.get(r.label)?.id === r.id && <span className="badge">rekor</span>}
                    </td>
                    <td>{r.bpm ? `${r.bpm} BPM` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <aside className="panel" aria-label="Latihan aktif">
        {drill ? (
          <PairDrillPanel
            drill={drill}
            plan={plan}
            best={best.get(pairLabel(drill))}
            onFinish={(r) => void record('pasangan', pairLabel(drill), r)}
          />
        ) : mode?.kind === 'loop' ? (
          <LoopPanel
            key={mode.section}
            section={song.sections[mode.section]!}
            label={sectionTitle(song, mode.section)}
            plan={plan}
            onFinish={(r) => void record('loop', sectionTitle(song, mode.section), r)}
          />
        ) : (
          <p className="quiet">Pilih pasangan perpindahan atau bagian lagu untuk dilatih.</p>
        )}
      </aside>
    </div>
  );
}
