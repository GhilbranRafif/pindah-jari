import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseChord } from '../../src/core/music/chordName';
import { formatFrets } from '../../src/core/music/pitch';
import { buildDictionary, lookupChord } from '../../src/core/voicing/dictionary';
import { instancesOf } from '../../src/core/voicing/generate';
import { TEMPLATES } from '../../src/core/voicing/templates';
import { validateShape } from '../../src/core/voicing/validate';

const CAPOS = [0, 1, 2, 3, 4, 5, 6, 7];

function fretsOf(name: string, capo = 0): string[] {
  return lookupChord(name, capo).voicings.map((v) => formatFrets(v.frets));
}

describe('seluruh kamus', () => {
  it('setiap bentuk di kamus (capo 0-7) lolos validasi nada dan penjarian', () => {
    const rejectedAll = [];
    let total = 0;
    for (const capo of CAPOS) {
      const d = buildDictionary(capo);
      rejectedAll.push(...d.rejected);
      for (const v of d.all) {
        total++;
        const spec = parseChord(v.chord);
        expect(spec, v.chord).not.toBeNull();
        expect(validateShape(v, spec!, capo), `${v.id} ${v.chord} capo ${capo}`).toEqual([]);
      }
      // setiap instance template tercatat: diterima, duplikat, atau ditolak
      const instances = TEMPLATES.flatMap((t) => instancesOf(t, capo)).length;
      expect(d.all.length + d.rejected.length).toBeLessThanOrEqual(instances);
    }
    mkdirSync('test-output', { recursive: true });
    writeFileSync('test-output/rejected-voicings.json', JSON.stringify(rejectedAll, null, 2));
    console.log(`Kamus: ${total} bentuk terverifikasi (capo 0-7), ${rejectedAll.length} ditolak`);
    for (const r of rejectedAll) {
      console.log(`  DITOLAK ${r.templateId}@${r.position} capo ${r.capo} ${r.chord} ${r.frets}: ${r.reasons.join('; ')}`);
    }
    expect(total).toBeGreaterThan(0);
  });

  it('bentuk yang ditolak tidak pernah muncul di hasil pencarian', () => {
    const bad = buildDictionary(0, [
      // Template sengaja salah: "C" dengan D di senar 2.
      { id: 'SALAH', family: 'C', suffix: '', rootString: 1, shape: 'x32030', open: { fingers: '-21-3-' } },
    ]);
    expect(bad.all).toHaveLength(0);
    expect(bad.rejected[0]!.reasons.join()).toMatch(/nada asing/);
  });

  it('id bentuk unik per capo', () => {
    for (const capo of CAPOS) {
      const ids = buildDictionary(capo).all.map((v) => v.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('bentuk yang dikenal', () => {
  it.each([
    ['C', 'x32010'],
    ['F', '133211'],
    ['F', 'xx3211'],
    ['Cmaj7', 'x32000'],
    ['Fm', '133111'],
    ['Fm', 'xx3111'],
    ['G', '320003'],
    ['G', '355433'],
    ['Cm', 'x35543'],
    ['Dm', 'xx0231'],
    ['Em', '022000'],
    ['Am', 'x02210'],
    ['C/G', '332010'],
  ])('%s punya %s', (chord, frets) => {
    expect(fretsOf(chord)).toContain(frets);
  });

  it('Cmaj7 tidak memuat 332000 (bass G, bukan C)', () => {
    expect(fretsOf('Cmaj7')).not.toContain('332000');
  });
});

describe('capo', () => {
  it('bentuk G open dengan capo 2 adalah kandidat A, bukan G', () => {
    expect(fretsOf('A', 2)).toContain('320003');
    expect(fretsOf('G', 2)).not.toContain('320003');
  });

  it('semua kandidat berbunyi chord yang ditulis pada setiap capo', () => {
    for (const capo of CAPOS) {
      for (const name of ['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm']) {
        const { spec, voicings } = lookupChord(name, capo);
        for (const v of voicings) expect(validateShape(v, spec!, capo)).toEqual([]);
      }
    }
  });
});

describe('cakupan', () => {
  it('setiap chord Pelan Saja punya minimal 2 kandidat', () => {
    for (const name of ['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm']) {
      const n = lookupChord(name).voicings.length;
      console.log(`  ${name}: ${n} kandidat -> ${fretsOf(name).join(' ')}`);
      expect(n, name).toBeGreaterThanOrEqual(2);
    }
  });

  it('chord tak dikenal atau tanpa template menghasilkan daftar kosong', () => {
    expect(lookupChord('Xyz').voicings).toEqual([]);
    expect(lookupChord('Xyz').spec).toBeNull();
    expect(lookupChord('C13#11').voicings).toEqual([]);
  });

  it('enharmonis: C#m dan Dbm memberi kandidat yang sama', () => {
    expect(fretsOf('C#m')).toEqual(fretsOf('Dbm'));
    expect(fretsOf('C#m').length).toBeGreaterThan(0);
  });
});
