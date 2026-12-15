import { diffShapes } from '../../core/optimizer/cost';
import { explainParts } from '../../core/optimizer/explain';
import type { SongPlan } from '../../core/optimizer/plan';
import type { ChordOccurrence } from '../../core/parser';
import { shapeName } from '../../core/voicing/shapeName';
import type { Voicing } from '../../core/voicing/types';
import { ChordDiagram } from './ChordDiagram';

interface Props {
  plan: SongPlan;
  occurrences: ChordOccurrence[];
  active: number;
}

function ShapeNote({ v, capo, easy }: { v: Voicing; capo: number; easy: boolean }) {
  const parts: string[] = [];
  if (capo > 0) parts.push(`bentuk ${shapeName(v)} dengan capo ${capo}`);
  if (v.barre) {
    const n = v.barre.to - v.barre.from + 1;
    parts.push(n >= 5 ? `barre penuh di fret ${v.barre.fret}` : `barre kecil ${n} senar di fret ${v.barre.fret}`);
  }
  if (parts.length === 0) return null;
  return (
    <p className={`shape-note${easy && v.barre ? ' warn' : ''}`}>
      {parts.join(', ')}
      {easy && v.barre ? '. Chord ini tetap butuh barre.' : ''}
    </p>
  );
}

function Unverified({ name }: { name: string }) {
  return (
    <p className="unverified-note">
      <b className="chordname">{name}</b> belum ada bentuk terverifikasi. Chord ini dilewati saat menghitung perpindahan.
    </p>
  );
}

/** Chord berikutnya yang berbeda dari chord aktif. */
function nextDifferent(occ: ChordOccurrence[], active: number): ChordOccurrence | null {
  const cur = occ[active];
  if (!cur) return null;
  for (let i = active + 1; i < occ.length; i++) if (occ[i]!.name !== cur.name) return occ[i]!;
  return null;
}

export function ChordPanel({ plan, occurrences, active }: Props) {
  const cur = occurrences[active];
  if (!cur) {
    return (
      <aside className="panel">
        <p className="quiet">Lagu ini tidak memuat chord.</p>
      </aside>
    );
  }
  const next = nextDifferent(occurrences, active);
  const a = plan.shapes.get(cur.name);
  const b = next ? plan.shapes.get(next.name) : undefined;
  const capo = plan.options.capo;
  const easy = plan.options.preset === 'mudah';
  const t = next && plan.transitions.find((x) => x.from === cur.name && x.to === next.name);

  return (
    <aside className="panel" aria-label="Bentuk chord">
      <section className="now" aria-label="Chord sekarang">
        <h2>
          <span className="chordname big">{cur.name}</span>
          <span className="count">
            {active + 1} dari {occurrences.length}
          </span>
        </h2>
        {a ? (
          <>
            <ChordDiagram shape={a} label={`Bentuk ${cur.name}`} />
            <ShapeNote v={a} capo={capo} easy={easy} />
          </>
        ) : (
          <Unverified name={cur.name} />
        )}
      </section>

      <section className="next" aria-label="Perpindahan berikutnya">
        {next ? (
          <>
            <h2>
              Ke <span className="chordname">{next.name}</span>
              {t && <span className="count">{t.count}× di lagu ini</span>}
            </h2>
            {a && b ? (
              <div className="move">
                <ChordDiagram shape={b} from={a} size="md" label={`Perpindahan ${cur.name} ke ${next.name}`} />
                <ul className="steps">
                  {explainParts(diffShapes(a, b)).map((s) => (
                    <li key={s} className={s.includes(' tetap') ? 'keep' : undefined}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <Unverified name={!b ? next.name : cur.name} />
            )}
          </>
        ) : (
          <p className="quiet">Ini chord terakhir lagu.</p>
        )}
      </section>
      <p className="keys">Panah kiri dan kanan untuk pindah chord.</p>
    </aside>
  );
}
