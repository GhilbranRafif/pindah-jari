import type { SongPlan } from '../../core/optimizer/plan';
import { ShapeStrip } from './PlanControls';

interface Props {
  plan: SongPlan;
  order: string[];
  /** Nama chord aktif (bunyi asli). */
  active?: string;
  onPick: (name: string) => void;
}

/** Panel samping: semua bentuk chord lagu sekaligus, chord aktif disorot. */
export function ChordPanel({ plan, order, active, onPick }: Props) {
  const capo = plan.options.capo;
  return (
    <aside className="panel" aria-label="Bentuk chord">
      <h2>
        Chord lagu ini
        {capo > 0 && <span className="capo-badge">Capo {capo}</span>}
      </h2>
      {capo > 0 && (
        <p className="capo-note">
          Pasang capo di fret {capo}. Nama chord ditulis sesuai bentuk yang ditekan, seperti di Ultimate Guitar; nada
          yang terdengar tertulis di bawahnya.
        </p>
      )}
      {order.length > 0 ? (
        <ShapeStrip plan={plan} order={order} active={active} onPick={onPick} size="md" />
      ) : (
        <p className="quiet">Lagu ini tidak memuat chord.</p>
      )}
      <p className="keys">Klik chord di lirik, atau panah kiri dan kanan, untuk menyorot bentuknya.</p>
    </aside>
  );
}
