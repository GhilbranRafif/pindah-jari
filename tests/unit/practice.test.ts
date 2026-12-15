import { describe, expect, it } from 'vitest';
import { planSong } from '../../src/core/optimizer/plan';
import { parseChordText } from '../../src/core/parser';
import { chordList, pairDrills } from '../../src/core/practice/drills';
import {
  changesPerLoop, loopChangesPerMinute, loopLength, sectionSteps, stepAtBeat, tempoForLoop,
} from '../../src/core/practice/loop';
import { bestByLabel, ChangeCounter, lastChange, perMinute, type PracticeRecord } from '../../src/core/practice/session';

const SEQ = ['F', 'C', 'Cmaj7', 'F', 'C', 'G', 'F', 'C', 'Cmaj7', 'F', 'Fm', 'C'];

describe('drill', () => {
  const plan = planSong(SEQ);

  it('daftar chord unik memakai bentuk terpilih; chord tanpa bentuk = null', () => {
    const list = chordList(planSong([...SEQ, 'C13#11']), ['F', 'C', 'C13#11']);
    expect(list.map((x) => x.name)).toEqual(['F', 'C', 'C13#11']);
    expect(list[0]!.voicing).not.toBeNull();
    expect(list[2]!.voicing).toBeNull();
  });

  it('pasangan menggabungkan dua arah dan diurutkan biaya x frekuensi', () => {
    const drills = pairDrills(plan);
    for (let i = 1; i < drills.length; i++) expect(drills[i - 1]!.weight).toBeGreaterThanOrEqual(drills[i]!.weight);
    const cf = drills.find((d) => d.key === 'C|F')!;
    // F->C 3x, C->F tidak ada di urutan ini; Cmaj7->F 2x terpisah
    expect(cf.count).toBe(3);
    expect(cf.forward).toBeNull();
    expect(cf.backward?.from).toBe('F');
    const total = plan.transitions.reduce((s, t) => s + t.count, 0);
    expect(drills.reduce((s, d) => s + d.count, 0)).toBe(total);
  });
});

describe('loop bagian', () => {
  const song = parseChordText('[Chorus]\nF\nsatu\nC     Cmaj7\ndua\nF\ntiga\nC     G\nempat');
  const steps = sectionSteps(song.sections[0]!, 4);

  it('jadwal ketukan per chord', () => {
    expect(steps.map((s) => [s.chord, s.startBeat])).toEqual([
      ['F', 0], ['C', 4], ['Cmaj7', 8], ['F', 12], ['C', 16], ['G', 20],
    ]);
    expect(loopLength(steps)).toBe(24);
    expect(stepAtBeat(steps, 0)).toEqual({ step: 0, loop: 0 });
    expect(stepAtBeat(steps, 23)).toEqual({ step: 5, loop: 0 });
    expect(stepAtBeat(steps, 25)).toEqual({ step: 0, loop: 1 });
  });

  it('perpindahan per putaran termasuk kembali ke awal', () => {
    expect(changesPerLoop(steps)).toBe(6);
    // 6 perpindahan per 24 ketukan pada 60 BPM = 15 per menit
    expect(loopChangesPerMinute(steps, 60)).toBe(15);
  });

  it('tempo naik bertahap dan berhenti di target', () => {
    const r = { start: 60, target: 75, step: 5, loopsPerStep: 2 };
    expect([0, 1, 2, 3, 4, 5, 6, 7, 20].map((l) => tempoForLoop(r, l))).toEqual([60, 60, 65, 65, 70, 70, 75, 75, 75]);
    expect(tempoForLoop({ ...r, target: 50 }, 10)).toBe(60);
  });
});

describe('penghitung', () => {
  it('perpindahan per menit', () => {
    expect(perMinute(30, 60)).toBe(30);
    expect(perMinute(10, 30)).toBe(20);
    expect(perMinute(5, 0)).toBe(0);
    const c = new ChangeCounter(1000);
    c.tap(2000);
    c.tap(3000);
    expect(c.count).toBe(2);
    expect(c.rate(31000)).toBe(4);
  });

  it('rekor terbaik dan perubahan terakhir', () => {
    const r = (label: string, at: number, pm: number): PracticeRecord => ({
      id: String(at), songId: 's', kind: 'pasangan', label, at, seconds: 60, changes: pm, perMinute: pm,
    });
    const recs = [r('C ↔ F', 1, 20), r('C ↔ F', 2, 26), r('C ↔ F', 3, 24), r('G ↔ C', 4, 30)];
    expect(bestByLabel(recs).get('C ↔ F')!.perMinute).toBe(26);
    expect(lastChange(recs, 'C ↔ F')).toBe(-2);
    expect(lastChange(recs, 'G ↔ C')).toBeNull();
  });
});
