import { describe, expect, it } from 'vitest';
import {
  BASE_PX_PER_SEC, clampSpeed, DEFAULT_PLAY, effectiveSpeed, normalizePlay, parseDuration, pxPerSecond,
} from '../../src/core/play/autoscroll';

describe('autoscroll Mode Main', () => {
  it('kecepatan langsung, atau dari durasi sehingga gulir habis tepat di akhir lagu', () => {
    expect(pxPerSecond({ speed: 1 }, 3000)).toBe(BASE_PX_PER_SEC);
    expect(pxPerSecond({ speed: 1.5 }, 3000)).toBe(1.5 * BASE_PX_PER_SEC);
    expect(pxPerSecond({ speed: 1, duration: 240 }, 4800)).toBe(20);
    expect(4800 / pxPerSecond({ speed: 3, duration: 240 }, 4800)).toBe(240);
    expect(effectiveSpeed({ speed: 1, duration: 240 }, 4800)).toBe(0.8);
  });

  it('kecepatan dijepit dan dibulatkan satu desimal', () => {
    expect(clampSpeed(0.05)).toBe(0.2);
    expect(clampSpeed(9)).toBe(4);
    expect(clampSpeed(1.26)).toBe(1.3);
  });

  it('teks durasi dibaca sebagai menit:detik atau detik', () => {
    expect(parseDuration('4:00')).toBe(240);
    expect(parseDuration(' 3.25 ')).toBe(205);
    expect(parseDuration('245')).toBe(245);
    expect(parseDuration('4:75')).toBeNull();
    expect(parseDuration('abc')).toBeNull();
    expect(parseDuration('0:05')).toBeNull();
  });

  it('pengaturan lama (tempo, birama, metronom) dibuang; durasi sah dipertahankan', () => {
    expect(normalizePlay(undefined)).toEqual(DEFAULT_PLAY);
    expect(normalizePlay({ bpm: 120, beatsPerBar: 4, barsPerLine: 2, countIn: true, click: true, duration: 240 })).toEqual({ speed: 1, duration: 240 });
    expect(normalizePlay({ speed: 1.25, duration: 3 })).toEqual({ speed: 1.3 });
  });
});
