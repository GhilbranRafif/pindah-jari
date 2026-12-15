/**
 * Template bentuk chord, ditulis tangan (bukan disalin dari basis data lain).
 *
 * `shape` ditulis seperti pada posisi open (posisi 0): angka = jarak dari nut.
 * Pada posisi n > 0 setiap fret digeser +n, senar lepas menjadi bagian barre,
 * dan penjarian memakai `moved`. Template tanpa `moved` hanya berlaku di posisi 0.
 * Indeks senar 0 = E rendah ... 5 = e tinggi. Penjarian: '-' = tanpa jari.
 *
 * Template TIDAK dipercaya begitu saja: setiap hasil transposisi divalidasi
 * di validate.ts, dan yang gagal dibuang serta dicatat.
 */

export interface TemplateFingering {
  fingers: string;
  /** [jari, fret relatif dari nut posisi, senar dari, senar sampai]. */
  barre?: [1 | 2 | 3 | 4, number, number, number];
}

export interface Template {
  id: string;
  /** Keluarga bentuk (CAGED) untuk ditampilkan, mis. "bentuk E". */
  family: 'E' | 'A' | 'C' | 'G' | 'D';
  /** Akhiran nama chord, mis. "", "m", "maj7". */
  suffix: string;
  /** Interval bass dari root (semiton) untuk slash chord. */
  bassInterval?: number;
  /** Senar tempat root berada (untuk menamai chord hasil). */
  rootString: number;
  shape: string;
  open?: TemplateFingering;
  moved?: TemplateFingering;
}

export const TEMPLATES: readonly Template[] = [
  // ---- Mayor ----
  { id: 'E-maj', family: 'E', suffix: '', rootString: 0, shape: '022100',
    open: { fingers: '-231--' }, moved: { fingers: '134211', barre: [1, 0, 0, 5] } },
  { id: 'E-maj-4s', family: 'E', suffix: '', rootString: 2, shape: 'xx2100',
    open: { fingers: '--21--' }, moved: { fingers: '--3211', barre: [1, 0, 4, 5] } },
  { id: 'A-maj', family: 'A', suffix: '', rootString: 1, shape: 'x02220',
    open: { fingers: '--123-' }, moved: { fingers: '-12341', barre: [1, 0, 1, 5] } },
  { id: 'C-maj', family: 'C', suffix: '', rootString: 1, shape: 'x32010',
    open: { fingers: '-32-1-' }, moved: { fingers: '-43121', barre: [1, 0, 3, 5] } },
  { id: 'G-maj', family: 'G', suffix: '', rootString: 0, shape: '320003',
    open: { fingers: '21---3' } },
  { id: 'G-maj-b', family: 'G', suffix: '', rootString: 0, shape: '320033',
    open: { fingers: '21--34' } },
  { id: 'D-maj', family: 'D', suffix: '', rootString: 2, shape: 'xx0232',
    open: { fingers: '---132' }, moved: { fingers: '--1243' } },

  // ---- Minor ----
  { id: 'E-min', family: 'E', suffix: 'm', rootString: 0, shape: '022000',
    open: { fingers: '-23---' }, moved: { fingers: '134111', barre: [1, 0, 0, 5] } },
  { id: 'E-min-4s', family: 'E', suffix: 'm', rootString: 2, shape: 'xx2000',
    open: { fingers: '--1---' }, moved: { fingers: '--3111', barre: [1, 0, 3, 5] } },
  { id: 'A-min', family: 'A', suffix: 'm', rootString: 1, shape: 'x02210',
    open: { fingers: '--231-' }, moved: { fingers: '-13421', barre: [1, 0, 1, 5] } },
  { id: 'D-min', family: 'D', suffix: 'm', rootString: 2, shape: 'xx0231',
    open: { fingers: '---231' }, moved: { fingers: '--1342' } },

  // ---- Dominan 7 ----
  { id: 'E-7', family: 'E', suffix: '7', rootString: 0, shape: '020100',
    open: { fingers: '-2-1--' }, moved: { fingers: '131211', barre: [1, 0, 0, 5] } },
  { id: 'E-7-b', family: 'E', suffix: '7', rootString: 0, shape: '022130',
    open: { fingers: '-2314-' } },
  { id: 'A-7', family: 'A', suffix: '7', rootString: 1, shape: 'x02020',
    open: { fingers: '--2-3-' }, moved: { fingers: '-13141', barre: [1, 0, 1, 5] } },
  { id: 'C-7', family: 'C', suffix: '7', rootString: 1, shape: 'x32310',
    open: { fingers: '-3241-' } },
  { id: 'D-7', family: 'D', suffix: '7', rootString: 2, shape: 'xx0212',
    open: { fingers: '---213' }, moved: { fingers: '--1324' } },
  { id: 'G-7', family: 'G', suffix: '7', rootString: 0, shape: '320001',
    open: { fingers: '32---1' } },
  { id: 'B-7', family: 'A', suffix: '7', rootString: 1, shape: 'x21202',
    open: { fingers: '-213-4' } },

  // ---- Mayor 7 ----
  { id: 'E-maj7', family: 'E', suffix: 'maj7', rootString: 0, shape: '021100',
    open: { fingers: '-312--' }, moved: { fingers: '142311', barre: [1, 0, 0, 5] } },
  { id: 'A-maj7', family: 'A', suffix: 'maj7', rootString: 1, shape: 'x02120',
    open: { fingers: '--213-' }, moved: { fingers: '-13241', barre: [1, 0, 1, 5] } },
  { id: 'C-maj7', family: 'C', suffix: 'maj7', rootString: 1, shape: 'x32000',
    open: { fingers: '-32---' }, moved: { fingers: '-43111', barre: [1, 0, 3, 5] } },
  { id: 'D-maj7', family: 'D', suffix: 'maj7', rootString: 2, shape: 'xx0222',
    open: { fingers: '---123' }, moved: { fingers: '--1333', barre: [3, 2, 3, 5] } },
  { id: 'F-maj7', family: 'D', suffix: 'maj7', rootString: 2, shape: 'xx3210',
    open: { fingers: '--321-' } },
  { id: 'G-maj7', family: 'G', suffix: 'maj7', rootString: 0, shape: '320002',
    open: { fingers: '32---1' } },

  // ---- Minor 7 ----
  { id: 'E-m7', family: 'E', suffix: 'm7', rootString: 0, shape: '020000',
    open: { fingers: '-2----' }, moved: { fingers: '131111', barre: [1, 0, 0, 5] } },
  { id: 'E-m7-b', family: 'E', suffix: 'm7', rootString: 0, shape: '022030',
    open: { fingers: '-12-3-' } },
  { id: 'A-m7', family: 'A', suffix: 'm7', rootString: 1, shape: 'x02010',
    open: { fingers: '--2-1-' }, moved: { fingers: '-13121', barre: [1, 0, 1, 5] } },
  { id: 'D-m7', family: 'D', suffix: 'm7', rootString: 2, shape: 'xx0211',
    open: { fingers: '---211', barre: [1, 1, 4, 5] }, moved: { fingers: '--1423' } },

  // ---- Sus ----
  { id: 'A-sus2', family: 'A', suffix: 'sus2', rootString: 1, shape: 'x02200',
    open: { fingers: '--12--' }, moved: { fingers: '-13411', barre: [1, 0, 1, 5] } },
  { id: 'A-sus4', family: 'A', suffix: 'sus4', rootString: 1, shape: 'x02230',
    open: { fingers: '--123-' }, moved: { fingers: '-12341', barre: [1, 0, 1, 5] } },
  { id: 'D-sus2', family: 'D', suffix: 'sus2', rootString: 2, shape: 'xx0230',
    open: { fingers: '---13-' }, moved: { fingers: '--1341', barre: [1, 0, 2, 5] } },
  { id: 'D-sus4', family: 'D', suffix: 'sus4', rootString: 2, shape: 'xx0233',
    open: { fingers: '---134' }, moved: { fingers: '--1234' } },
  { id: 'E-sus4', family: 'E', suffix: 'sus4', rootString: 0, shape: '022200',
    open: { fingers: '-234--' }, moved: { fingers: '123411', barre: [1, 0, 0, 5] } },
  { id: 'C-sus4', family: 'C', suffix: 'sus4', rootString: 1, shape: 'x33011',
    open: { fingers: '-34-11', barre: [1, 1, 4, 5] } },
  { id: 'C-sus2', family: 'C', suffix: 'sus2', rootString: 1, shape: 'x30013',
    open: { fingers: '-3--14' } },
  { id: 'G-sus4', family: 'G', suffix: 'sus4', rootString: 0, shape: '330013',
    open: { fingers: '23--14' } },

  // ---- add9 ----
  { id: 'C-add9', family: 'C', suffix: 'add9', rootString: 1, shape: 'x32033',
    open: { fingers: '-21-34' } },

  // ---- Slash chord (hanya open) ----
  { id: 'C/G', family: 'C', suffix: '', bassInterval: 7, rootString: 1, shape: '332010',
    open: { fingers: '342-1-' } },
  { id: 'C/E', family: 'C', suffix: '', bassInterval: 4, rootString: 1, shape: '032010',
    open: { fingers: '-32-1-' } },
  { id: 'G/B', family: 'G', suffix: '', bassInterval: 4, rootString: 3, shape: 'x20003',
    open: { fingers: '-1---3' } },
  { id: 'Am/G', family: 'A', suffix: 'm', bassInterval: 10, rootString: 3, shape: '3x2210',
    open: { fingers: '4-231-' } },
  { id: 'F/C', family: 'E', suffix: '', bassInterval: 7, rootString: 2, shape: 'x33211',
    open: { fingers: '-34211', barre: [1, 1, 4, 5] } },
];
