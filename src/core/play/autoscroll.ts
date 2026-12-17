/**
 * Mode Main = autoscroll seperti Ultimate Guitar: lembar bergulir terus dengan kecepatan tetap.
 * Tidak ada jadwal per chord, ketukan, atau hitungan masuk. Kecepatan diatur langsung, atau
 * diturunkan dari durasi lagu asli sehingga gulir habis tepat saat lagu selesai.
 */
export interface PlaySettings {
  /** Kecepatan gulir, kelipatan BASE_PX_PER_SEC (1 = sedang). */
  speed: number;
  /** Durasi lagu asli (detik). Ada = kecepatan dihitung dari durasi, `speed` diabaikan. */
  duration?: number;
}

export const SPEED_MIN = 0.2;
export const SPEED_MAX = 4;
export const SPEED_STEP = 0.1;
/** Kecepatan 1,0 dalam piksel per detik (kira-kira satu baris lirik tiap 4 detik di layar laptop). */
export const BASE_PX_PER_SEC = 24;
export const DURATION_MIN = 10;
export const DURATION_MAX = 30 * 60;
export const DEFAULT_PLAY: PlaySettings = { speed: 1 };

const round1 = (n: number) => Math.round(n * 10) / 10;

export function clampSpeed(speed: number): number {
  return Math.min(SPEED_MAX, Math.max(SPEED_MIN, round1(speed)));
}

/** Piksel per detik untuk jarak gulir `distance` (tinggi isi dikurangi tinggi layar). */
export function pxPerSecond(s: PlaySettings, distance: number): number {
  if (s.duration && distance > 0) return distance / s.duration;
  return s.speed * BASE_PX_PER_SEC;
}

/** Kecepatan yang sedang berlaku, dalam satuan tombol kecepatan (untuk ditampilkan dan dinaikkan/diturunkan). */
export function effectiveSpeed(s: PlaySettings, distance: number): number {
  return round1(pxPerSecond(s, distance) / BASE_PX_PER_SEC);
}

/** "4:05" / "4.05" / "245" (detik) -> detik; null bila tidak terbaca. */
export function parseDuration(text: string): number | null {
  const t = text.trim();
  const m = /^(\d{1,2})[:.](\d{1,2})$/.exec(t);
  if (m && Number(m[2]) >= 60) return null;
  const sec = m ? Number(m[1]) * 60 + Number(m[2]) : /^\d+$/.test(t) ? Number(t) : NaN;
  return Number.isFinite(sec) && sec >= DURATION_MIN && sec <= DURATION_MAX ? sec : null;
}

/** Pengaturan dari penyimpanan; data lama (tempo/birama/metronom) dibuang, durasi yang sah dipertahankan. */
export function normalizePlay(p: unknown): PlaySettings {
  const o = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
  const speed = typeof o.speed === 'number' && Number.isFinite(o.speed) ? clampSpeed(o.speed) : DEFAULT_PLAY.speed;
  const d = o.duration;
  const duration = typeof d === 'number' && Number.isFinite(d) && d >= DURATION_MIN && d <= DURATION_MAX ? Math.round(d) : undefined;
  return duration ? { speed, duration } : { speed };
}
