/** Catatan latihan dan penghitung perpindahan per menit. */

export type PracticeKind = 'pasangan' | 'loop';

export interface PracticeRecord {
  id: string;
  songId: string;
  kind: PracticeKind;
  /** Mis. "C ↔ F" atau "Chorus". */
  label: string;
  at: number;
  /** Lama latihan (detik). */
  seconds: number;
  /** Perpindahan bersih yang dihitung. */
  changes: number;
  perMinute: number;
  /** Tempo tertinggi yang dicapai (mode loop). */
  bpm?: number;
}

export function perMinute(changes: number, seconds: number): number {
  return seconds > 0 ? (changes * 60) / seconds : 0;
}

/** Penghitung untuk drill satu menit: hitung ketukan "berhasil pindah". */
export class ChangeCounter {
  private times: number[] = [];
  constructor(private readonly startedAt: number) {}

  tap(now: number): number {
    this.times.push(now);
    return this.times.length;
  }

  get count(): number {
    return this.times.length;
  }

  /** Perpindahan per menit sejauh ini. */
  rate(now: number): number {
    return perMinute(this.times.length, (now - this.startedAt) / 1000);
  }
}

/** Rekor terbaik per label (perpindahan per menit tertinggi). */
export function bestByLabel(records: readonly PracticeRecord[]): Map<string, PracticeRecord> {
  const best = new Map<string, PracticeRecord>();
  for (const r of records) {
    const b = best.get(r.label);
    if (!b || r.perMinute > b.perMinute || (r.perMinute === b.perMinute && r.at < b.at)) best.set(r.label, r);
  }
  return best;
}

/** Selisih hasil terakhir terhadap hasil sebelumnya untuk label yang sama. */
export function lastChange(records: readonly PracticeRecord[], label: string): number | null {
  const list = records.filter((r) => r.label === label).sort((a, b) => a.at - b.at);
  if (list.length < 2) return null;
  return list[list.length - 1]!.perMinute - list[list.length - 2]!.perMinute;
}
