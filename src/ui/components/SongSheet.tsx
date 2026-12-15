import { useEffect, useRef } from 'react';
import type { ChordOccurrence, Song } from '../../core/parser';

interface Props {
  song: Song;
  occurrences: ChordOccurrence[];
  active: number;
  onSelect: (index: number) => void;
  unverified: ReadonlySet<string>;
}

/** "VERSE 1" -> "Verse 1" (judul bagian ditampilkan tanpa huruf kapital semua). */
export function sectionLabel(name: string): string {
  if (!name) return '';
  return name === name.toUpperCase() ? name.charAt(0) + name.slice(1).toLowerCase() : name;
}

export function SongSheet({ song, occurrences, active, onSelect, unverified }: Props) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const cur = occurrences[active];

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  // indeks global kemunculan per (bagian, baris, slot)
  const indexOf = new Map(occurrences.map((o) => [`${o.section}:${o.line}:${o.slot}`, o.index]));

  return (
    <article className="sheet" aria-label="Lirik dan chord">
      {song.sections.map((s, si) => (
        <section key={si} className="part">
          {s.name && <h3>{sectionLabel(s.name)}</h3>}
          {s.lines.map((l, li) => {
            const isActiveLine = cur?.section === si && cur.line === li;
            return (
              <div key={li} className={`row${l.breakBefore ? ' stanza' : ''}${isActiveLine ? ' current' : ''}`}>
                {l.chords.length > 0 && (
                  <div className="chords" style={{ width: `${Math.max(l.lyric.length, ...l.chords.map((c) => c.col + c.name.length))}ch` }}>
                    {l.chords.map((c, ci) => {
                      const idx = indexOf.get(`${si}:${li}:${ci}`)!;
                      const isActive = idx === active;
                      return (
                        <button
                          key={ci}
                          ref={isActive ? activeRef : undefined}
                          className={`chord${isActive ? ' active' : ''}${unverified.has(c.name) ? ' unverified' : ''}`}
                          style={{ left: `${c.col}ch` }}
                          aria-pressed={isActive}
                          title={unverified.has(c.name) ? 'Belum ada bentuk terverifikasi' : undefined}
                          onClick={() => onSelect(idx)}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                )}
                {l.lyric && <p className="lyric">{l.lyric}</p>}
              </div>
            );
          })}
        </section>
      ))}
    </article>
  );
}
