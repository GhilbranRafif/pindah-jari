import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseChord } from '../../src/core/music/chordName';
import { formatFrets, parseFrets } from '../../src/core/music/pitch';
import { diffShapes, handPosition, shapeCost, transitionCost } from '../../src/core/optimizer/cost';
import { explain } from '../../src/core/optimizer/explain';
import { DEFAULT_OPTIONS, planSong, suggestCapos, type PlanOptions } from '../../src/core/optimizer/plan';
import { branchAndBound, bruteForce, MAX_NODES, profileSequence, rankCandidates } from '../../src/core/optimizer/search';
import { EFISIEN, weightsFor, type PresetId } from '../../src/core/optimizer/weights';
import { lookupChord } from '../../src/core/voicing/dictionary';
import type { Voicing } from '../../src/core/voicing/types';
import { validateShape } from '../../src/core/voicing/validate';

/** Urutan chord Pelan Saja (dari hasil parser tahap 2), agar tes tidak butuh PDF. */
const LAGU_CONTOH = [
  'F','C','Cmaj7','F','C','G','F','C','Cmaj7','F','C','G','F','C','Cmaj7','F','C','G','F','C','Cmaj7',
  'F','C','G','F','C','Cmaj7','F','C','G','F','C','Cmaj7','F','C','G','Dm','G','C','Em','Am','Dm','G',
  'C','Em','Am','F','Fm','C','F','C','Cmaj7','F','C','G','F','C','Cmaj7','F','Fm','C',
];
const PRESETS: PresetId[] = ['mudah', 'efisien', 'suara-penuh'];

function shape(name: string, frets: string): Voicing {
  const v = lookupChord(name).voicings.find((x) => formatFrets(x.frets) === frets);
  if (!v) throw new Error(`${name} ${frets} tidak ada di kamus`);
  return v;
}

const fmt = (v: Voicing) => formatFrets(v.frets);

describe('biaya perpindahan', () => {
  it('G barre fret 3 -> Cm barre lebih murah daripada G open -> Cm barre (semua preset)', () => {
    const gBarre = shape('G', '355433');
    const gOpen = shape('G', '320003');
    const cm = shape('Cm', 'x35543');
    for (const p of PRESETS) {
      for (const challenge of [false, true]) {
        const w = weightsFor(p, challenge).transition;
        const a = transitionCost(gBarre, cm, w);
        const b = transitionCost(gOpen, cm, w);
        expect(a, `${p} tantangan=${challenge}: ${a} vs ${b}`).toBeLessThan(b);
      }
    }
  });

  it('C -> Cmaj7 punya jari yang tetap (anchor)', () => {
    const d = diffShapes(shape('C', 'x32010'), shape('Cmaj7', 'x32000'));
    const anchors = d.moves.filter((m) => m.kind === 'anchor').map((m) => m.finger);
    expect(anchors).toEqual([2, 3]);
    expect(explain(d)).toBe('Jari tengah tetap di senar 4 fret 2; jari manis tetap di senar 5 fret 3; angkat telunjuk');
  });

  it('geser pada senar sama lebih murah daripada angkat-pindah senar', () => {
    const w = EFISIEN.transition;
    // Am x02210 -> Dm xx0231: tidak ada geser; bandingkan langsung kasus sintetis
    const a = { frets: parseFrets('x3xxxx'), fingers: [null, 2, null, null, null, null], barre: null } as Voicing;
    const slide = { ...a, frets: parseFrets('x5xxxx') } as Voicing;
    const move = { ...a, frets: parseFrets('xx5xxx'), fingers: [null, null, 2, null, null, null] } as Voicing;
    expect(transitionCost(a, slide, w)).toBeLessThan(transitionCost(a, move, w));
  });

  it('posisi tangan: bentuk open di posisi 1, barre di fret barre', () => {
    expect(handPosition(shape('G', '320003'))).toBe(1);
    expect(handPosition(shape('Cm', 'x35543'))).toBe(3);
  });

  it('penjelasan barre dan posisi tangan berasal dari data', () => {
    const t = explain(diffShapes(shape('G', '320003'), shape('Cm', 'x35543')));
    // telunjuk sudah dipakai di G open (senar 5), jadi ia "pindah ke barre", bukan "dipasang"
    expect(t).toMatch(/^Telunjuk pindah ke barre fret 3 \(senar 1–5\)/);
    expect(t).toMatch(/taruh kelingking di senar 3 fret 5/);
    expect(t).toMatch(/tangan naik 2 fret/);
  });

  it('jari di fret sama: teks membedakan barre tetap, jadi barre, dan lepas barre', () => {
    // C x32010 (telunjuk senar 2) <-> F xx3211 (telunjuk barre senar 1–2): C tidak punya barre.
    const c = shape('C', 'x32010');
    const f = shape('F', 'xx3211');
    expect(explain(diffShapes(c, f))).toMatch(/^Telunjuk tetap di fret 1, rebahkan jadi barre fret 1 \(senar 1–2\)/);
    expect(explain(diffShapes(f, c))).toMatch(/^Telunjuk lepas barre, tetap di senar 2 fret 1/);
    expect(explain(diffShapes(c, f))).not.toMatch(/tetap barre/);
    // Barre ke barre dengan cakupan berbeda: C#m x46654 (senar 1–5) -> G#m xx6444 (senar 1–3).
    const t = explain(diffShapes(shape('C#m', 'x46654'), shape('G#m', 'xx6444')));
    expect(t).toMatch(/telunjuk tetap barre di fret 4, kini senar 1–3/i);
  });

  it('biaya bentuk: barre penuh lebih mahal di preset Mudah', () => {
    const f = shape('F', '133211');
    expect(shapeCost(f, weightsFor('mudah').shape)).toBeGreaterThan(shapeCost(f, weightsFor('efisien').shape));
  });
});

describe('pencarian', () => {
  it('branch-and-bound sama dengan pencarian lengkap (Pelan Saja, semua preset)', () => {
    for (const p of PRESETS) {
      const w = weightsFor(p);
      const profile = profileSequence(LAGU_CONTOH);
      const candidates = profile.chords.map((c) => rankCandidates(lookupChord(c).voicings, w));
      const problem = { profile, candidates, weights: w };
      const bb = branchAndBound(problem);
      const bf = bruteForce(problem);
      expect(bb.cost).toBeCloseTo(bf.cost, 9);
      expect(bb.choice).toEqual(bf.choice);
      expect(bb.nodes).toBeLessThan(bf.nodes);
    }
  });

  it('deterministik: 20x hasil identik, juga bila urutan kandidat diacak', () => {
    const ids = (o: PlanOptions) => [...planSong(LAGU_CONTOH, o).shapes].map(([c, v]) => `${c}=${v.id}`).join(' ');
    const opts: PlanOptions = { preset: 'efisien', barreChallenge: false, capo: 0 };
    const first = ids(opts);
    for (let i = 0; i < 20; i++) expect(ids(opts)).toBe(first);

    const w = weightsFor('efisien');
    const profile = profileSequence(LAGU_CONTOH);
    const base = profile.chords.map((c) => rankCandidates(lookupChord(c).voicings, w));
    const shuffled = profile.chords.map((c) => rankCandidates([...lookupChord(c).voicings].reverse(), w));
    const a = branchAndBound({ profile, candidates: base, weights: w });
    const b = branchAndBound({ profile, candidates: shuffled, weights: w });
    expect(a.choice.map((c, i) => base[i]![c]!.id)).toEqual(b.choice.map((c, i) => shuffled[i]![c]!.id));
  });

  it('lagu biasa dicari tuntas; lagu dengan sangat banyak chord berhenti di batas simpul', () => {
    expect(planSong(LAGU_CONTOH).exact).toBe(true);
    const pool = ['C', 'G', 'Am', 'F', 'Em', 'Dm', 'E', 'A', 'D', 'Bm', 'B7', 'E7', 'A7', 'D7', 'G7', 'C7', 'Fmaj7',
      'Cmaj7', 'Am7', 'Em7', 'Dm7', 'Bb', 'Eb', 'Ab', 'F#m', 'C#m', 'G#m', 'Bm7', 'Gm', 'Cm'];
    const seq: string[] = [];
    for (let r = 0; r < 6; r++) for (let i = 0; i < pool.length; i++) seq.push(pool[(i * 7 + r * 3) % pool.length]!);
    const started = performance.now();
    const plan = planSong(seq);
    expect(performance.now() - started).toBeLessThan(1500);
    expect(plan.exact).toBe(false);
    expect(plan.nodes).toBeLessThanOrEqual(MAX_NODES);
    expect(plan.shapes.size).toBe(pool.length);
    expect(planSong(seq).shapes).toEqual(plan.shapes); // tetap deterministik
  });

  it('frekuensi perpindahan dihitung dari urutan lagu', () => {
    const p = profileSequence(['C', 'G', 'C', 'C', 'G']);
    expect(p.chords).toEqual(['C', 'G']);
    expect(p.occurrences).toEqual([3, 2]);
    expect(p.freq).toEqual([[0, 2], [1, 0]]);
  });
});

describe('rencana lagu', () => {
  it('chord tanpa bentuk terverifikasi dicatat, tidak ditebak', () => {
    const plan = planSong(['C', 'C13#11', 'G', 'Xyz']);
    expect(plan.unverified.sort()).toEqual(['C13#11', 'Xyz']);
    expect([...plan.shapes.keys()]).toEqual(['C', 'G']);
  });

  it('preset Mudah memakai barre penuh lebih sedikit daripada Tantangan barre', () => {
    const fullBarres = (o: PlanOptions) =>
      [...planSong(LAGU_CONTOH, o).shapes.values()].filter((v) => v.barre && v.barre.to - v.barre.from >= 4).length;
    const easy = fullBarres({ preset: 'mudah', barreChallenge: false, capo: 0 });
    const challenge = fullBarres({ preset: 'efisien', barreChallenge: true, capo: 0 });
    expect(easy).toBeLessThan(challenge);
  });

  it('perpindahan diurutkan biaya x frekuensi', () => {
    const t = planSong(LAGU_CONTOH).transitions;
    for (let i = 1; i < t.length; i++) {
      expect(t[i - 1]!.cost * t[i - 1]!.count).toBeGreaterThanOrEqual(t[i]!.cost * t[i]!.count);
    }
  });
});

describe('saran capo', () => {
  it('3 saran terbaik; setiap bentuk berbunyi chord yang tertulis', () => {
    const s = suggestCapos(LAGU_CONTOH);
    expect(s).toHaveLength(3);
    for (const x of s) {
      for (const [name, v] of x.plan.shapes) {
        expect(validateShape(v, parseChord(name)!, x.capo), `${name} capo ${x.capo}`).toEqual([]);
      }
    }
    for (let i = 1; i < s.length; i++) expect(s[i - 1]!.plan.total).toBeLessThanOrEqual(s[i]!.plan.total);
  });

  it('capo yang menghilangkan bentuk chord mana pun tidak disarankan', () => {
    // Capo 1: Bb13 kehilangan bentuk, Ab13 justru mendapat bentuk (jumlah tak terverifikasi sama).
    const seq = ['C', 'Bb13', 'Ab13', 'G', 'C', 'Bb13', 'Ab13', 'G'];
    expect(planSong(seq, { ...DEFAULT_OPTIONS, capo: 1 }).unverified).toEqual(['Bb13']);
    const base = new Set(planSong(seq).unverified);
    for (const x of suggestCapos(seq, DEFAULT_OPTIONS, 8)) {
      for (const c of x.plan.unverified) expect(base.has(c), `${c} hilang di capo ${x.capo}`).toBe(true);
    }
    expect(suggestCapos(seq, DEFAULT_OPTIONS, 8).map((x) => x.capo)).not.toContain(1);
  });
});

it('laporan contoh Pelan Saja', () => {
  const lines: string[] = ['# Hasil optimizer: Pelan Saja', ''];
  for (const p of PRESETS) {
    for (const challenge of p === 'efisien' ? [false, true] : [false]) {
      const plan = planSong(LAGU_CONTOH, { preset: p, barreChallenge: challenge, capo: 0 });
      lines.push(`## Preset ${p}${challenge ? ' + tantangan barre' : ''} (biaya ${plan.total.toFixed(1)}, ${plan.nodes} simpul)`);
      for (const [c, v] of plan.shapes) lines.push(`- ${c.padEnd(6)} ${fmt(v).padEnd(14)} jari ${v.fingers.map((f) => f ?? '-').join('')}  (${v.id})`);
      lines.push('', 'Perpindahan terberat:');
      for (const t of plan.transitions.slice(0, 5)) {
        lines.push(`- ${t.from} -> ${t.to} x${t.count}, biaya ${t.cost.toFixed(1)}: ${t.text}`);
      }
      lines.push('');
    }
  }
  lines.push('## Saran capo (preset efisien)');
  for (const s of suggestCapos(LAGU_CONTOH)) {
    lines.push(`- Capo ${s.capo}: biaya ${s.plan.total.toFixed(1)}, hemat ${s.saving.toFixed(1)} (${s.savingPct.toFixed(0)}%) -> ` +
      [...s.plan.shapes].map(([c, v]) => `${c} ${fmt(v)}`).join(', '));
  }
  mkdirSync('test-output', { recursive: true });
  writeFileSync('test-output/optimizer-lagu-contoh.md', lines.join('\n'));
  console.log(lines.join('\n'));
  expect(lines.length).toBeGreaterThan(5);
});

describe('kalibrasi bobot', () => {
  // Sebelum kalibrasi, Mudah + capo 3 memilih Em xx(11)999 (posisi tangan absolut 12).
  it('saran capo tidak memilih posisi tangan di atas fret 8 absolut (semua preset)', () => {
    for (const preset of PRESETS) {
      for (const barreChallenge of [false, true]) {
        for (const s of suggestCapos(LAGU_CONTOH, { preset, barreChallenge })) {
          for (const [c, v] of s.plan.shapes) {
            const pos = handPosition(v) + s.capo;
            expect(pos, `${preset}/${barreChallenge} capo ${s.capo} ${c} ${fmt(v)}`).toBeLessThanOrEqual(8);
          }
        }
      }
    }
  });
});

describe('keputusan pengguna', () => {
  it('preset Mudah memakai F kecil xx3211 (barre 2 senar), bukan bentuk 4 jari xx3565', () => {
    const plan = planSong(LAGU_CONTOH, { preset: 'mudah', barreChallenge: false, capo: 0 });
    expect(fmt(plan.shapes.get('F')!)).toBe('xx3211');
    for (const v of plan.shapes.values()) {
      if (v.barre) expect(v.barre.to - v.barre.from + 1, fmt(v)).toBeLessThanOrEqual(3);
    }
  });
});
