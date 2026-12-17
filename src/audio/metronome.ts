/**
 * Metronom Web Audio. Ketukan dijadwalkan pada jam AudioContext sedikit di
 * depan (lookahead), sehingga tetap tepat walau thread UI sibuk. UI diberi tahu
 * lewat callback pada saat ketukan benar-benar berbunyi.
 */

export interface BeatInfo {
  /** Ketukan ke-n sejak mulai (0, 1, 2, ...). */
  beat: number;
  bpm: number;
  /** Ketukan pertama birama (aksen). */
  accent: boolean;
}

export interface MetronomeOptions {
  /** Tempo untuk ketukan ke-n; dipanggil saat menjadwalkan, jadi tempo bisa naik bertahap. */
  bpmAt: (beat: number) => number;
  beatsPerBar: number;
  onBeat: (b: BeatInfo) => void;
  /** Bunyi klik; false = hanya visual. Fungsi dibaca tiap ketukan (bisa diubah saat berjalan). */
  sound?: boolean | (() => boolean);
}

const LOOKAHEAD_S = 0.12;
const TICK_MS = 25;

export class Metronome {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private nextBeat = 0;
  private nextTime = 0;
  private pending: number[] = [];

  constructor(private opts: MetronomeOptions) {}

  get running(): boolean {
    return this.timer !== null;
  }

  async start(): Promise<void> {
    if (this.running) return;
    const ctx = (this.ctx ??= new AudioContext());
    if (ctx.state === 'suspended') await ctx.resume();
    // Dihentikan/ditutup selama menunggu resume: jangan memasang timer yatim.
    if (this.ctx !== ctx || this.running) return;
    this.nextBeat = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.pending.forEach((t) => window.clearTimeout(t));
    this.pending = [];
  }

  async close(): Promise<void> {
    this.stop();
    await this.ctx?.close();
    this.ctx = null;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD_S) {
      const beat = this.nextBeat;
      const bpm = this.opts.bpmAt(beat);
      const accent = beat % this.opts.beatsPerBar === 0;
      const sound = typeof this.opts.sound === 'function' ? this.opts.sound() : this.opts.sound !== false;
      if (sound) this.click(this.nextTime, accent);
      const delay = Math.max(0, (this.nextTime - ctx.currentTime) * 1000);
      const id = window.setTimeout(() => {
        this.pending = this.pending.filter((p) => p !== id);
        this.opts.onBeat({ beat, bpm, accent });
      }, delay);
      this.pending.push(id);
      this.nextTime += 60 / bpm;
      this.nextBeat++;
    }
  }

  private click(time: number, accent: boolean): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = accent ? 1500 : 1000;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.06);
  }
}
