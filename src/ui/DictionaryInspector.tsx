import { useMemo, useState } from 'react';
import { formatFrets, pcName, stringNumber } from '../core/music/pitch';
import { getDictionary, lookupChord } from '../core/voicing/dictionary';
import type { Voicing } from '../core/voicing/types';

const SONG_CHORDS = ['F', 'C', 'Cmaj7', 'G', 'Dm', 'Em', 'Am', 'Fm'];

function fingersText(v: Voicing): string {
  return v.fingers.map((f) => (f === null ? '-' : String(f))).join('');
}

function barreText(v: Voicing): string {
  if (!v.barre) return '—';
  const b = v.barre;
  return `jari ${b.finger}, fret ${b.fret}, senar ${stringNumber(b.to)}–${stringNumber(b.from)}`;
}

/** Halaman pemeriksa kamus (tahap 1): menampilkan bentuk terverifikasi per chord. */
export function DictionaryInspector() {
  const [name, setName] = useState('Fm');
  const [capo, setCapo] = useState(0);
  const result = useMemo(() => lookupChord(name, capo), [name, capo]);
  const dict = getDictionary(capo);

  return (
    <main className="wrap">
      <h1>Pemeriksa kamus chord</h1>
      <p className="sub">Hanya bentuk yang lolos validasi nada dan penjarian yang ditampilkan.</p>

      <div className="controls">
        <label>
          Nama chord
          <input className="mono" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Capo
          <select value={capo} onChange={(e) => setCapo(Number(e.target.value))}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((c) => (
              <option key={c} value={c}>{c === 0 ? 'Tanpa capo' : `Fret ${c}`}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="quick">
        {SONG_CHORDS.map((c) => (
          <button key={c} aria-pressed={c === name} onClick={() => setName(c)}>{c}</button>
        ))}
      </div>

      {!result.spec ? (
        <p className="empty">Nama chord “{name}” tidak dikenali.</p>
      ) : result.voicings.length === 0 ? (
        <p className="empty">{name}: belum ada bentuk terverifikasi.</p>
      ) : (
        <>
          <p>
            Nada: <span className="mono">{[...result.spec.pcs].map(pcName).join(' ')}</span> · bass{' '}
            <span className="mono">{pcName(result.spec.bass)}</span> · {result.voicings.length} bentuk
          </p>
          <table>
            <thead>
              <tr><th>Fret (6→1)</th><th>Jari</th><th>Barre</th><th>Template</th><th>Posisi tangan</th></tr>
            </thead>
            <tbody>
              {result.voicings.map((v) => (
                <tr key={v.id}>
                  <td className="frets mono">{formatFrets(v.frets)}</td>
                  <td className="mono">{fingersText(v)}</td>
                  <td>{barreText(v)}</td>
                  <td className="mono">{v.id}</td>
                  <td>{v.handPos === 0 ? 'open' : `fret ${v.handPos}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="summary">
        Kamus capo {capo}: {dict.all.length} bentuk terverifikasi, {dict.rejected.length} ditolak.
      </p>
    </main>
  );
}
