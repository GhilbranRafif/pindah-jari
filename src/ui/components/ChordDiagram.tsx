import { diffShapes, fingerPlaces, type FingerPlace } from '../../core/optimizer/cost';
import { fingerName } from '../../core/optimizer/explain';
import { formatFrets, stringNumber } from '../../core/music/pitch';
import type { Finger, Shape } from '../../core/voicing/types';

interface Props {
  shape: Shape;
  /** Bentuk sebelumnya: menampilkan jari tetap (oranye) dan posisi lama (garis putus). */
  from?: Shape | null;
  size?: 'lg' | 'md' | 'sm';
  label: string;
}

const ROWS = 5;
const DIM = {
  lg: { cell: 34, row: 40, pad: 34, top: 34 },
  md: { cell: 26, row: 30, pad: 28, top: 28 },
  // pad kiri cukup untuk nomor fret: bentuk di posisi tinggi tidak boleh terbaca sebagai posisi open
  sm: { cell: 11, row: 13, pad: 16, top: 14 },
};
const INLAYS = [3, 5, 7, 9, 15];

function pressed(s: Shape): number[] {
  return s.frets.filter((f): f is number => f !== null && f > 0);
}

/** Jendela fret yang ditampilkan; mencakup bentuk asal bila muat. */
function windowFor(shape: Shape, from?: Shape | null): { base: number; withFrom: boolean } {
  const fit = (frets: number[]) => {
    if (frets.length === 0) return 1;
    const max = Math.max(...frets);
    return max <= ROWS ? 1 : Math.min(...frets);
  };
  if (from) {
    const all = [...pressed(shape), ...pressed(from)];
    const base = fit(all);
    if (all.length === 0 || Math.max(...all) - base < ROWS) return { base, withFrom: true };
  }
  return { base: fit(pressed(shape)), withFrom: false };
}

export function ChordDiagram({ shape, from, size = 'lg', label }: Props) {
  const d = DIM[size];
  const { base, withFrom } = windowFor(shape, from);
  const width = d.pad + d.cell * 5 + d.pad * 0.6;
  const height = d.top + d.row * ROWS + 10;
  const x = (s: number) => d.pad + s * d.cell;
  const yMid = (fret: number) => d.top + (fret - base + 0.5) * d.row;
  const inWindow = (fret: number) => fret >= base && fret < base + ROWS;

  const diff = from ? diffShapes(from, shape) : null;
  const anchors = new Set<Finger>(diff?.moves.filter((m) => m.kind === 'anchor').map((m) => m.finger) ?? []);
  const places = fingerPlaces(shape);
  const fromPlaces = from && withFrom ? fingerPlaces(from) : new Map<Finger, FingerPlace>();
  const r = d.cell * 0.36;
  const showNumbers = size !== 'sm';

  const center = (p: FingerPlace) => {
    const lo = Math.min(...p.strings);
    const hi = Math.max(...p.strings);
    return { cx: (x(lo) + x(hi)) / 2, cy: yMid(p.fret), half: (x(hi) - x(lo)) / 2 };
  };

  return (
    <svg
      className={`diagram diagram-${size}`}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-label={`${label}: ${formatFrets(shape.frets)}`}
    >
      {/* inlay papan jari */}
      {INLAYS.filter(inWindow).map((f) => (
        <circle key={`in${f}`} className="inlay" cx={(x(2) + x(3)) / 2} cy={yMid(f)} r={d.cell * 0.14} />
      ))}
      {/* fret */}
      {Array.from({ length: ROWS + 1 }, (_, i) => (
        <line
          key={`f${i}`}
          className={i === 0 && base === 1 ? 'nut' : 'fret'}
          x1={x(0)}
          x2={x(5)}
          y1={d.top + i * d.row}
          y2={d.top + i * d.row}
        />
      ))}
      {/* senar: yang rendah lebih tebal */}
      {Array.from({ length: 6 }, (_, s) => (
        <line
          key={`s${s}`}
          className="string"
          style={{ strokeWidth: size === 'sm' ? 0.8 : 1.6 - s * 0.18 }}
          x1={x(s)}
          x2={x(s)}
          y1={d.top}
          y2={d.top + d.row * ROWS}
        />
      ))}
      {/* Nomor fret selalu tampil (juga di diagram kecil): tanpa ini barre fret 6 terlihat seperti fret 1. */}
      {base > 1 && (
        <text
          className="fretno"
          x={d.pad - (size === 'sm' ? 4 : 10)}
          y={yMid(base) + (size === 'sm' ? 3 : 4)}
          textAnchor="end"
        >
          {base}
        </text>
      )}
      {/* senar lepas / mati */}
      {shape.frets.map((f, s) =>
        f === 0 ? (
          <circle key={`o${s}`} className="open" cx={x(s)} cy={d.top - d.row * 0.38} r={r * 0.55} />
        ) : f === null ? (
          <path
            key={`m${s}`}
            className="muted"
            d={`M${x(s) - r * 0.5} ${d.top - d.row * 0.38 - r * 0.5} l${r} ${r} m0 ${-r} l${-r} ${r}`}
          />
        ) : null,
      )}
      {/* posisi lama jari yang berpindah */}
      {[...fromPlaces].map(([finger, p]) => {
        if (anchors.has(finger) || !inWindow(p.fret)) return null;
        const c = center(p);
        const now = places.get(finger);
        const n = now && inWindow(now.fret) ? center(now) : null;
        return (
          <g key={`g${finger}`} className="ghost">
            {n && <line className="trail" x1={c.cx} y1={c.cy} x2={n.cx} y2={n.cy} />}
            {c.half > 0 ? (
              <rect x={c.cx - c.half - r} y={c.cy - r} width={c.half * 2 + r * 2} height={r * 2} rx={r} />
            ) : (
              <circle cx={c.cx} cy={c.cy} r={r} />
            )}
          </g>
        );
      })}
      {/* jari: digeser dengan transform agar perpindahan terlihat bergerak */}
      {[...places].map(([finger, p]) => {
        const c = center(p);
        const anchor = anchors.has(finger);
        return (
          <g
            key={`j${finger}`}
            className={anchor ? 'finger anchor' : 'finger'}
            style={{ transform: `translate(${c.cx}px, ${c.cy}px)` }}
          >
            <title>
              {fingerName(finger)}
              {anchor ? ' (tetap)' : ''}: {p.strings.length > 1 ? `barre fret ${p.fret}` : `senar ${stringNumber(p.strings[0]!)} fret ${p.fret}`}
            </title>
            {c.half > 0 ? (
              <rect x={-c.half - r} y={-r} width={c.half * 2 + r * 2} height={r * 2} rx={r} />
            ) : (
              <circle r={r} />
            )}
            {showNumbers && (
              <text y={r * 0.38} textAnchor="middle">
                {finger}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
