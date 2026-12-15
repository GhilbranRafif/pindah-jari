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

  { id: 'C-add9-b', family: 'C', suffix: 'add9', rootString: 1, shape: 'x32030',
    open: { fingers: '-21-3-' } },
  { id: 'C-add9-m', family: 'C', suffix: 'add9', rootString: 1, shape: 'x3203x',
    open: { fingers: '-21-3-' }, moved: { fingers: '-3214-' } },
  { id: 'G-add9', family: 'G', suffix: 'add9', rootString: 0, shape: '320203',
    open: { fingers: '32-1-4' } },
  { id: 'E-add9', family: 'E', suffix: 'add9', rootString: 0, shape: '024100',
    open: { fingers: '-241--' } },
  { id: 'A-add9', family: 'A', suffix: 'add9', rootString: 1, shape: 'x02420',
    open: { fingers: '--142-' } },
  { id: 'D-add9', family: 'C', suffix: 'add9', rootString: 1, shape: 'x54230',
    open: { fingers: '-4312-' } },
  { id: 'F-add9', family: 'D', suffix: 'add9', rootString: 2, shape: 'xx3213',
    open: { fingers: '--3214' }, moved: { fingers: '--3214' } },

  // ---- madd9 ----
  { id: 'A-madd9', family: 'A', suffix: 'madd9', rootString: 1, shape: 'x02410',
    open: { fingers: '--241-' } },
  { id: 'E-madd9', family: 'E', suffix: 'madd9', rootString: 0, shape: '024000',
    open: { fingers: '-13---' } },

  // ---- 7sus4 ----
  { id: 'E-7sus4', family: 'E', suffix: '7sus4', rootString: 0, shape: '020200',
    open: { fingers: '-2-3--' }, moved: { fingers: '131411', barre: [1, 0, 0, 5] } },
  { id: 'A-7sus4', family: 'A', suffix: '7sus4', rootString: 1, shape: 'x02030',
    open: { fingers: '--2-3-' }, moved: { fingers: '-13141', barre: [1, 0, 1, 5] } },
  { id: 'D-7sus4', family: 'D', suffix: '7sus4', rootString: 2, shape: 'xx0213',
    open: { fingers: '---213' }, moved: { fingers: '--1324' } },
  { id: 'C-7sus4', family: 'A', suffix: '7sus4', rootString: 1, shape: 'x33311',
    open: { fingers: '-23411', barre: [1, 1, 4, 5] }, moved: { fingers: '-23411', barre: [1, 1, 4, 5] } },

  // ---- 6 dan m6 ----
  { id: 'E-6', family: 'E', suffix: '6', rootString: 0, shape: '022120',
    open: { fingers: '-2314-' } },
  { id: 'A-6', family: 'A', suffix: '6', rootString: 1, shape: 'x02222',
    open: { fingers: '--1111', barre: [1, 2, 2, 5] }, moved: { fingers: '-13333', barre: [3, 2, 2, 5] } },
  { id: 'D-6', family: 'D', suffix: '6', rootString: 2, shape: 'xx0202',
    open: { fingers: '---1-2' }, moved: { fingers: '--1314', barre: [1, 0, 2, 4] } },
  { id: 'G-6', family: 'G', suffix: '6', rootString: 0, shape: '320000',
    open: { fingers: '21----' } },
  { id: 'E-m6', family: 'E', suffix: 'm6', rootString: 0, shape: '022020',
    open: { fingers: '-12-3-' }, moved: { fingers: '123141', barre: [1, 0, 0, 5] } },
  { id: 'A-m6', family: 'A', suffix: 'm6', rootString: 1, shape: 'x02212',
    open: { fingers: '--2314' } },
  { id: 'D-m6', family: 'D', suffix: 'm6', rootString: 2, shape: 'xx0201',
    open: { fingers: '---2-1' }, moved: { fingers: '--1312', barre: [1, 0, 2, 4] } },

  // ---- 9 (dominan) ----
  { id: 'C-9', family: 'C', suffix: '9', rootString: 1, shape: 'x32333',
    open: { fingers: '-21333', barre: [3, 3, 3, 5] }, moved: { fingers: '-21333', barre: [3, 3, 3, 5] } },
  { id: 'E-9', family: 'E', suffix: '9', rootString: 0, shape: '020102',
    open: { fingers: '-2-1-3' }, moved: { fingers: '131214', barre: [1, 0, 0, 4] } },
  { id: 'A-9', family: 'A', suffix: '9', rootString: 1, shape: 'x02423',
    open: { fingers: '--1312', barre: [1, 2, 2, 4] } },
  { id: 'G-9', family: 'G', suffix: '9', rootString: 0, shape: '300201',
    open: { fingers: '3--2-1' } },

  // ---- Minor-mayor 7 ----
  { id: 'E-mmaj7', family: 'E', suffix: 'mmaj7', rootString: 0, shape: '021000',
    open: { fingers: '-21---' }, moved: { fingers: '132111', barre: [1, 0, 0, 5] } },
  { id: 'A-mmaj7', family: 'A', suffix: 'mmaj7', rootString: 1, shape: 'x02110',
    open: { fingers: '--312-' }, moved: { fingers: '-14231', barre: [1, 0, 1, 5] } },
  { id: 'D-mmaj7', family: 'D', suffix: 'mmaj7', rootString: 2, shape: 'xx0221',
    open: { fingers: '---231' }, moved: { fingers: '--1342' } },

  // ---- Diminished, half-diminished, augmented ----
  { id: 'A-dim', family: 'A', suffix: 'dim', rootString: 1, shape: 'x0121x',
    open: { fingers: '--132-' }, moved: { fingers: '-1243-' } },
  { id: 'D-dim', family: 'D', suffix: 'dim', rootString: 2, shape: 'xx0131',
    open: { fingers: '---132' }, moved: { fingers: '--1243' } },
  { id: 'C-dim7', family: 'A', suffix: 'dim7', rootString: 1, shape: 'x3424x',
    open: { fingers: '-2314-' }, moved: { fingers: '-2314-' } },
  { id: 'D-dim7', family: 'D', suffix: 'dim7', rootString: 2, shape: 'xx0101',
    open: { fingers: '---1-2' }, moved: { fingers: '--1213', barre: [1, 0, 2, 4] } },
  { id: 'A-m7b5', family: 'A', suffix: 'm7b5', rootString: 1, shape: 'x0101x',
    open: { fingers: '--1-2-' }, moved: { fingers: '-1324-' } },
  { id: 'E-m7b5', family: 'E', suffix: 'm7b5', rootString: 0, shape: '1x110x',
    open: { fingers: '1-23--' }, moved: { fingers: '2-341-' } },
  { id: 'D-m7b5', family: 'D', suffix: 'm7b5', rootString: 2, shape: 'xx0111',
    open: { fingers: '---111', barre: [1, 1, 3, 5] }, moved: { fingers: '--1222', barre: [2, 1, 3, 5] } },
  { id: 'A-aug', family: 'A', suffix: 'aug', rootString: 1, shape: 'x0322x',
    open: { fingers: '--423-' }, moved: { fingers: '-1423-' } },
  { id: 'C-aug', family: 'C', suffix: 'aug', rootString: 1, shape: 'x32110',
    open: { fingers: '-4321-' } },
  { id: 'E-aug', family: 'E', suffix: 'aug', rootString: 0, shape: '032110',
    open: { fingers: '-4321-' } },
  { id: 'D-aug', family: 'D', suffix: 'aug', rootString: 2, shape: 'xx0332',
    open: { fingers: '---231' }, moved: { fingers: '--1342' } },

  // ---- Perluasan (Tahap 11): 9, 11, 13, 6/9, alterasi ----
  // madd9 yang bisa digeser (bentuk Em(add9) 022002).
  { id: 'E-madd9-b', family: 'E', suffix: 'madd9', rootString: 0, shape: '022002',
    open: { fingers: '-23--1' }, moved: { fingers: '134112', barre: [1, 0, 0, 4] } },
  // maj9: x1021x = Bbmaj9 (kuint dihilangkan, boleh karena ada septim).
  { id: 'A-maj9', family: 'A', suffix: 'maj9', rootString: 1, shape: 'x1021x',
    open: { fingers: '-2-31-' }, moved: { fingers: '-2143-' } },
  { id: 'C-maj9', family: 'C', suffix: 'maj9', rootString: 1, shape: 'x30000',
    open: { fingers: '-3----' } },
  // m9: x20222 = Bm9; 020002 = Em9.
  { id: 'A-m9', family: 'A', suffix: 'm9', rootString: 1, shape: 'x20222',
    open: { fingers: '-1-234' }, moved: { fingers: '-21333', barre: [3, 2, 3, 5] } },
  { id: 'E-m9', family: 'E', suffix: 'm9', rootString: 0, shape: '020002',
    open: { fingers: '-2---3' }, moved: { fingers: '131114', barre: [1, 0, 0, 4] } },
  // add11: 002100 = Eadd11; x00220 = Aadd11; x32011 = Cadd11.
  { id: 'E-add11', family: 'E', suffix: 'add11', rootString: 0, shape: '002100',
    open: { fingers: '--21--' }, moved: { fingers: '113211', barre: [1, 0, 0, 5] } },
  { id: 'A-add11', family: 'A', suffix: 'add11', rootString: 1, shape: 'x00220',
    open: { fingers: '---12-' }, moved: { fingers: '-11341', barre: [1, 0, 1, 5] } },
  { id: 'C-add11', family: 'C', suffix: 'add11', rootString: 1, shape: 'x32011',
    open: { fingers: '-32-11', barre: [1, 1, 4, 5] } },
  // 7sus2: x02000 = A7sus2.
  { id: 'A-7sus2', family: 'A', suffix: '7sus2', rootString: 1, shape: 'x02000',
    open: { fingers: '--1---' }, moved: { fingers: '-13111', barre: [1, 0, 1, 5] } },
  // 69: x10011 = Bb6/9; m69: x20122 = Bm6/9.
  { id: 'A-69', family: 'A', suffix: '69', rootString: 1, shape: 'x10011',
    open: { fingers: '-1--23' }, moved: { fingers: '-21134', barre: [1, 0, 2, 3] } },
  { id: 'A-m69', family: 'A', suffix: 'm69', rootString: 1, shape: 'x20122',
    open: { fingers: '-2-134' }, moved: { fingers: '-31244', barre: [4, 2, 4, 5] } },
  // Dominan teralterasi (kuint boleh hilang karena ada septim).
  { id: 'A-7#9', family: 'A', suffix: '7#9', rootString: 1, shape: 'x1012x',
    open: { fingers: '-1-23-' }, moved: { fingers: '-2134-' } },
  { id: 'A-7b9', family: 'A', suffix: '7b9', rootString: 1, shape: 'x1010x',
    open: { fingers: '-1-2--' }, moved: { fingers: '-2131-', barre: [1, 0, 2, 4] } },
  { id: 'A-7#5', family: 'A', suffix: '7#5', rootString: 1, shape: 'x1x132',
    open: { fingers: '-1-243' }, moved: { fingers: '-1-243' } },
  { id: 'E-7#5', family: 'E', suffix: '7#5', rootString: 0, shape: '0x0110',
    open: { fingers: '---12-' } },
  { id: 'A-7b5', family: 'A', suffix: '7b5', rootString: 1, shape: 'x1213x',
    open: { fingers: '-1324-' }, moved: { fingers: '-1324-' } },
  // 11 (tanpa terts, seperti kata tonal): x1111x = Bb11. m11: x20220 = Bm11.
  { id: 'A-11', family: 'A', suffix: '11', rootString: 1, shape: 'x1111x',
    open: { fingers: '-1111-', barre: [1, 1, 1, 4] }, moved: { fingers: '-1111-', barre: [1, 1, 1, 4] } },
  { id: 'A-m11', family: 'A', suffix: 'm11', rootString: 1, shape: 'x20220',
    open: { fingers: '-1-23-' }, moved: { fingers: '-21341', barre: [1, 0, 2, 5] } },
  // 13: x10113 = Bb13 (kuint dihilangkan).
  { id: 'A-13', family: 'A', suffix: '13', rootString: 1, shape: 'x10113',
    open: { fingers: '-2-134' }, moved: { fingers: '-21334', barre: [3, 1, 3, 4] } },
  // maj7#11: x32002 = Cmaj7#11 (hanya open).
  { id: 'C-maj7#11', family: 'C', suffix: 'maj7#11', rootString: 1, shape: 'x32002',
    open: { fingers: '-32--1' } },

  // ---- Power chord ----
  { id: 'E-5', family: 'E', suffix: '5', rootString: 0, shape: '022xxx',
    open: { fingers: '-12---' }, moved: { fingers: '134---' } },
  { id: 'A-5', family: 'A', suffix: '5', rootString: 1, shape: 'x022xx',
    open: { fingers: '--12--' }, moved: { fingers: '-134--' } },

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
  { id: 'D/F#', family: 'D', suffix: '', bassInterval: 4, rootString: 2, shape: '200232',
    open: { fingers: '2--143' } },
  { id: 'D/F#-T', family: 'D', suffix: '', bassInterval: 4, rootString: 2, shape: '2x0232',
    open: { fingers: 'T--132' } },
  { id: 'D/A', family: 'D', suffix: '', bassInterval: 7, rootString: 2, shape: 'x00232',
    open: { fingers: '---132' } },
  { id: 'D/C', family: 'D', suffix: '', bassInterval: 10, rootString: 2, shape: 'x30232',
    open: { fingers: '-3-142' } },
  { id: 'A/C#', family: 'A', suffix: '', bassInterval: 4, rootString: 3, shape: 'x42220',
    open: { fingers: '-3111-', barre: [1, 2, 2, 4] } },
  { id: 'A/E', family: 'A', suffix: '', bassInterval: 7, rootString: 1, shape: '002220',
    open: { fingers: '--123-' } },
  { id: 'G/F#', family: 'G', suffix: '', bassInterval: 11, rootString: 3, shape: '2x0003',
    open: { fingers: '1----3' } },
  { id: 'G/D', family: 'G', suffix: '', bassInterval: 7, rootString: 3, shape: 'xx0003',
    open: { fingers: '-----3' } },
  { id: 'C/B', family: 'C', suffix: '', bassInterval: 11, rootString: 4, shape: 'x22010',
    open: { fingers: '-23-1-' } },
  { id: 'F/A', family: 'D', suffix: '', bassInterval: 4, rootString: 2, shape: 'x03211',
    open: { fingers: '--3211', barre: [1, 1, 4, 5] } },
  { id: 'F/G', family: 'D', suffix: '', bassInterval: 2, rootString: 2, shape: '3x321x',
    open: { fingers: '3-421-' } },
  { id: 'E/G#', family: 'E', suffix: '', bassInterval: 4, rootString: 2, shape: '4x2100',
    open: { fingers: '4-21--' } },
  { id: 'Em/D', family: 'E', suffix: 'm', bassInterval: 10, rootString: 5, shape: 'xx0000',
    open: { fingers: '------' } },
  { id: 'Em/F#', family: 'E', suffix: 'm', bassInterval: 2, rootString: 2, shape: '2x2000',
    open: { fingers: '1-2---' } },
  { id: 'Em/B', family: 'E', suffix: 'm', bassInterval: 7, rootString: 2, shape: 'x22000',
    open: { fingers: '-12---' } },
  { id: 'Am/C', family: 'A', suffix: 'm', bassInterval: 3, rootString: 3, shape: 'x32210',
    open: { fingers: '-4231-' } },
  { id: 'Am/E', family: 'A', suffix: 'm', bassInterval: 7, rootString: 1, shape: '002210',
    open: { fingers: '--231-' } },
  { id: 'Bm/A', family: 'A', suffix: 'm', bassInterval: 10, rootString: 3, shape: 'x04432',
    open: { fingers: '--3421' } },
  { id: 'Dm/C', family: 'D', suffix: 'm', bassInterval: 10, rootString: 2, shape: 'x30231',
    open: { fingers: '-3-241' } },
];
