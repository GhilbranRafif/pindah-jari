import { useState } from 'react';
import type { CapoSuggestion, PlanOptions, SongPlan } from '../../core/optimizer/plan';
import { PRESET_LABELS, type PresetId } from '../../core/optimizer/weights';
import { useChordNames } from '../chordName';
import { ChordDiagram } from './ChordDiagram';

const PRESET_HINT: Record<PresetId, string> = {
  mudah: 'hindari barre',
  efisien: 'perpindahan paling ringan',
  'suara-penuh': 'bentuk standar, senar penuh',
};

interface Props {
  options: PlanOptions;
  /** Semua capo yang layak, urut dari paling ringan. */
  suggestions: CapoSuggestion[];
  /** Capo tempat lembar ditulis: selalu ditawarkan, diberi tanda "seperti lembar". */
  sheetCapo: number;
  onChange: (o: PlanOptions) => void;
}

function savingText(s: CapoSuggestion): string {
  if (s.capo === 0) return 'acuan';
  if (s.saving > 0.05) return `${s.savingPct.toFixed(0)}% lebih ringan`;
  if (s.saving < -0.05) return `${(-s.savingPct).toFixed(0)}% lebih berat`;
  return 'sama';
}

/**
 * Pilihan capo: capo lembar dan tanpa capo selalu ada (seperti tombol capo di UG),
 * ditambah capo paling ringan lainnya sampai empat pilihan.
 */
function capoChoices(all: CapoSuggestion[], sheetCapo: number): CapoSuggestion[] {
  const must = [sheetCapo, 0];
  const picked = all.filter((s) => must.includes(s.capo));
  for (const s of all) if (picked.length < 4 && !picked.includes(s)) picked.push(s);
  return picked.sort((a, b) => (a.capo === sheetCapo ? -1 : b.capo === sheetCapo ? 1 : a.capo - b.capo));
}

function capoText(capo: number, sheetCapo: number): string {
  return `${capo === 0 ? 'Tanpa capo' : `Capo fret ${capo}`}${capo === sheetCapo ? ' (seperti lembar)' : ''}`;
}

/** Gaya dan capo: ringkas satu baris (lirik naik ke atas), dibuka saat ingin diubah. */
export function PlanControls(props: Props) {
  const [open, setOpen] = useState(false);
  const { options, suggestions: all, sheetCapo } = props;
  if (open) return <PlanControlsFull {...props} onDone={() => setOpen(false)} />;
  const lighter = all.find((s) => s.capo !== options.capo && s.saving > 0.05);
  const current = all.find((s) => s.capo === options.capo);
  const better = lighter && (!current || lighter.plan.total < current.plan.total) ? lighter : undefined;
  return (
    <div className="plan-summary" data-testid="plan-summary">
      <span className="chip">{PRESET_LABELS[options.preset]}</span>
      <span className="chip">{capoText(options.capo, sheetCapo)}</span>
      {options.barreChallenge && <span className="chip">Tantangan barre</span>}
      {better && (
        <span className="hint">
          lebih ringan: {better.capo === 0 ? 'tanpa capo' : `capo fret ${better.capo}`}
        </span>
      )}
      <button className="link-btn" onClick={() => setOpen(true)}>
        Ubah gaya & capo
      </button>
    </div>
  );
}

function PlanControlsFull({ options, suggestions: all, sheetCapo, onChange, onDone }: Props & { onDone: () => void }) {
  const suggestions = capoChoices(all, sheetCapo);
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
            <small>{s.capo === sheetCapo ? `seperti lembar${s.capo === 0 ? '' : `, ${savingText(s)}`}` : savingText(s)}</small>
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
      <button className="ghost-btn sm done-btn" onClick={onDone}>
        Selesai
      </button>
    </div>
  );
}

interface StripProps {
  plan: SongPlan;
  order: string[];
  /** Chord yang sedang aktif / segera berikutnya (nama bunyi asli), diberi sorotan. */
  active?: string;
  next?: string;
  /** Klik bentuk: lompat ke kemunculan pertamanya. Tanpa ini item tidak bisa diklik. */
  onPick?: (name: string) => void;
  /** md: diagram dengan nomor jari, untuk panel samping. */
  size?: 'sm' | 'md';
}

/** Semua bentuk chord yang dipakai lagu, nama ditulis relatif capo seperti lembar UG. */
export function ShapeStrip({ plan, order, active, next, onPick, size = 'sm' }: StripProps) {
  const names = useChordNames();
  const nm = names.shown;
  return (
    <div className="strip" aria-label="Bentuk di lagu ini">
      {order.map((name) => {
        const v = plan.shapes.get(name);
        const cls = `strip-item${name === active ? ' active' : name === next ? ' soon' : ''}`;
        const body = (
          <>
            {v ? (
              <ChordDiagram shape={v} size={size} label={`Bentuk ${nm(name)}`} />
            ) : (
              <span className="strip-missing">belum ada bentuk terverifikasi</span>
            )}
            <span className="chordname">{nm(name)}</span>
            {names.sounding(name) !== nm(name) && <span className="sounding">bunyi {names.sounding(name)}</span>}
          </>
        );
        return onPick ? (
          <button key={name} className={cls} aria-pressed={name === active} onClick={() => onPick(name)}>
            {body}
          </button>
        ) : (
          <div key={name} className={cls} aria-current={name === active ? 'true' : undefined}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
