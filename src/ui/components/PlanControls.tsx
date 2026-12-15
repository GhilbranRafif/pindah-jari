import type { CapoSuggestion, PlanOptions, SongPlan } from '../../core/optimizer/plan';
import { PRESET_LABELS, type PresetId } from '../../core/optimizer/weights';
import { ChordDiagram } from './ChordDiagram';

const PRESET_HINT: Record<PresetId, string> = {
  mudah: 'hindari barre',
  efisien: 'perpindahan paling ringan',
  'suara-penuh': 'bentuk standar, senar penuh',
};

interface Props {
  options: PlanOptions;
  suggestions: CapoSuggestion[];
  onChange: (o: PlanOptions) => void;
}

function savingText(s: CapoSuggestion): string {
  if (s.capo === 0) return 'acuan';
  if (s.saving > 0.05) return `${s.savingPct.toFixed(0)}% lebih ringan`;
  if (s.saving < -0.05) return `${(-s.savingPct).toFixed(0)}% lebih berat`;
  return 'sama';
}

export function PlanControls({ options, suggestions, onChange }: Props) {
  const inSuggestions = suggestions.some((s) => s.capo === options.capo);
  return (
    <div className="controls-bar">
      <fieldset className="seg">
        <legend>Gaya</legend>
        {(Object.keys(PRESET_LABELS) as PresetId[]).map((p) => (
          <label key={p} className={options.preset === p ? 'on' : undefined}>
            <input
              type="radio"
              name="preset"
              checked={options.preset === p}
              onChange={() => onChange({ ...options, preset: p })}
            />
            <span>{PRESET_LABELS[p]}</span>
            <small>{PRESET_HINT[p]}</small>
          </label>
        ))}
      </fieldset>
      <label className="toggle">
        <input
          type="checkbox"
          checked={options.barreChallenge}
          onChange={(e) => onChange({ ...options, barreChallenge: e.target.checked })}
        />
        Tantangan barre
      </label>
      <fieldset className="seg capo">
        <legend>Capo</legend>
        {suggestions.map((s) => (
          <label key={s.capo} className={options.capo === s.capo ? 'on' : undefined}>
            <input
              type="radio"
              name="capo"
              checked={options.capo === s.capo}
              onChange={() => onChange({ ...options, capo: s.capo })}
            />
            <span>{s.capo === 0 ? 'Tanpa capo' : `Fret ${s.capo}`}</span>
            <small>{savingText(s)}</small>
          </label>
        ))}
        <select
          aria-label="Capo lain"
          value={inSuggestions ? '' : String(options.capo)}
          onChange={(e) => e.target.value !== '' && onChange({ ...options, capo: Number(e.target.value) })}
        >
          <option value="">Lainnya</option>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((c) => (
            <option key={c} value={c}>
              {c === 0 ? 'Tanpa capo' : `Fret ${c}`}
            </option>
          ))}
        </select>
      </fieldset>
    </div>
  );
}

/** Semua bentuk yang dipakai lagu; klik untuk lompat ke kemunculan pertamanya. */
export function ShapeStrip({ plan, order, onPick }: { plan: SongPlan; order: string[]; onPick: (name: string) => void }) {
  return (
    <div className="strip" aria-label="Bentuk di lagu ini">
      {order.map((name) => {
        const v = plan.shapes.get(name);
        return (
          <button key={name} className="strip-item" onClick={() => onPick(name)}>
            {v ? (
              <ChordDiagram shape={v} size="sm" label={`Bentuk ${name}`} />
            ) : (
              <span className="strip-missing">belum ada bentuk terverifikasi</span>
            )}
            <span className="chordname">{name}</span>
          </button>
        );
      })}
    </div>
  );
}
