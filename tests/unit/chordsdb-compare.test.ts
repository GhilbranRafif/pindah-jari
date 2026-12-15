/**
 * Pembanding silang dengan @tombatossals/chords-db. TIDAK menyalin data:
 * hanya melaporkan selisih ke test-output/chordsdb-diff.md.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, it } from 'vitest';
import { parseChord } from '../../src/core/music/chordName';
import { formatFrets, pcName, type Fret } from '../../src/core/music/pitch';
import { lookupChord } from '../../src/core/voicing/dictionary';
import { validatePitches } from '../../src/core/voicing/validate';

interface DbPosition { frets: number[]; baseFret: number }
interface DbChord { key: string; suffix: string; positions: DbPosition[] }
const db = createRequire(import.meta.url)('@tombatossals/chords-db/lib/guitar.json') as {
  chords: Record<string, DbChord[]>;
};

const DB_KEY: Record<number, string> = {
  0: 'C', 1: 'Csharp', 2: 'D', 3: 'Eb', 4: 'E', 5: 'F', 6: 'Fsharp', 7: 'G', 8: 'Ab', 9: 'A', 10: 'Bb', 11: 'B',
};
const SUFFIX: Record<string, string> = { '': 'major', m: 'minor', '7': '7', maj7: 'maj7', m7: 'm7', sus2: 'sus2', sus4: 'sus4', add9: 'add9',
  '7sus4': '7sus4', '6': '6', m6: 'm6', '9': '9', dim: 'dim', dim7: 'dim7', aug: 'aug', m7b5: 'm7b5',
  madd9: 'madd9', mmaj7: 'mmaj7' };

function dbFrets(p: DbPosition): Fret[] {
  return p.frets.map((f) => (f < 0 ? null : f === 0 ? 0 : f + p.baseFret - 1));
}

it('laporan selisih kamus vs chords-db', () => {
  const lines: string[] = ['# Selisih kamus Pindah Jari vs chords-db', '',
    'Hanya laporan. Tidak ada bentuk yang disalin otomatis.', ''];
  let dbInvalid = 0;
  let onlyDb = 0;
  for (let root = 0; root < 12; root++) {
    for (const [ours, theirs] of Object.entries(SUFFIX)) {
      const name = pcName(root) + ours;
      const spec = parseChord(name)!;
      const entry = db.chords[DB_KEY[root]!]?.find((c) => c.suffix === theirs);
      const mine = new Set(lookupChord(name).voicings.map((v) => formatFrets(v.frets)));
      const theirsList = (entry?.positions ?? []).map((p) => {
        const frets = dbFrets(p);
        return { frets: formatFrets(frets), errors: validatePitches({ frets }, spec) };
      });
      const rows: string[] = [];
      for (const t of theirsList) {
        if (t.errors.length) {
          dbInvalid++;
          rows.push(`- chords-db \`${t.frets}\` GAGAL validasi kita: ${t.errors.join('; ')}`);
        } else if (!mine.has(t.frets)) {
          onlyDb++;
          rows.push(`- chords-db \`${t.frets}\` valid nadanya, tidak ada di kamus kita`);
        }
      }
      const theirSet = new Set(theirsList.map((t) => t.frets));
      const onlyOurs = [...mine].filter((f) => !theirSet.has(f));
      if (onlyOurs.length) rows.push(`- hanya di kamus kita: ${onlyOurs.map((f) => `\`${f}\``).join(' ')}`);
      if (rows.length) lines.push(`## ${name}`, ...rows, '');
    }
  }
  lines.splice(4, 0, `Ringkasan: ${dbInvalid} bentuk chords-db gagal validasi nada kita; ${onlyDb} bentuk valid chords-db belum ada di kamus.`, '');
  mkdirSync('test-output', { recursive: true });
  writeFileSync('test-output/chordsdb-diff.md', lines.join('\n'));
  console.log(`chords-db: ${dbInvalid} gagal validasi, ${onlyDb} valid tetapi tidak di kamus (lihat test-output/chordsdb-diff.md)`);
  expect(lines.length).toBeGreaterThan(4);
});
