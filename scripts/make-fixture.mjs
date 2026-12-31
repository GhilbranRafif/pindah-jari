/**
 * Membuat tests/fixtures/lagu-contoh.pdf: lagu karangan sendiri dengan susunan
 * lembar chord Ultimate Guitar (dua kolom, chord tebal monospace oranye di atas lirik).
 * Memakai font standar PDF, jadi tidak ada font atau lirik orang lain di dalamnya.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const TITLE = 'Pelan Saja';
const ARTIST = 'Rombongan Senja';

// [chord di atas lirik, lirik]. '' = jeda bait.
const VERSE = (first, second, third, fourth) => [
  ['           F', first],
  ['              C               Cmaj7', second],
  ['     F', third],
  ['   C           G', fourth],
];
const CHORUS = [
  ['F', 'Pelan saja, tak perlu lekas'],
  ['C             Cmaj7', 'Jari pindah satu per satu'],
  ['F', 'Pelan saja, lagunya panjang'],
  ['C           G', 'Aku tunggu di nada itu'],
];
const SECTIONS = [
  ['VERSE 1', [
    ['           F', 'Kita mulai pelan dari sini lagi'],
    ['              C               Cmaj7', 'Nada pertama, lalu nada kedua'],
    ['     F', 'Senar tipis bergetar sebentar'],
    ['   C           G', 'Dan jendela masih terbuka'],
    '',
    ['           F', 'Hujan sore turun ke halaman'],
    ['     C               Cmaj7', 'Kopi dingin di ujung meja'],
    ['     F', 'Belum hafal, tapi tak apa'],
    ['   C', 'Kita ulang dari awal'],
    ['  G', 'O hari'],
  ]],
  ['CHORUS', CHORUS],
  ['VERSE 2', [
    ...VERSE('Lampu gang menyala satu demi satu', 'Suara motor, lalu sunyi lagi', 'Buku lama penuh coretan', 'A minor di pojok halaman'),
    '',
    ...VERSE('Besok kita coba lebih cepat', 'Malam ini cukup begini', 'Tangan kiri mulai mengerti', 'Tangan kanan ikut menari'),
  ]],
  ['CHORUS', CHORUS],
  ['BRIDGE', [
    ['Dm        G', 'Kalau salah, ulangi saja'],
    ['C', 'Tidak ada yang menghitung'],
    ['Em        Am', 'Kalau lupa, dengar dulu'],
    ['Dm        G', 'Nadanya masih di udara'],
    ['C      Em     Am', 'Dekat, dekat sekali'],
    ['F                 Fm', 'Lalu ke mana kita lari'],
    ['C', 'Kalau bukan pulang'],
  ]],
  ['CHORUS', [
    ...CHORUS,
    '',
    ['F', 'Pelan saja, tak perlu lekas'],
    ['C             Cmaj7', 'Jari pindah satu per satu'],
    ['F           Fm', 'Pelan saja, sampai selesai'],
    ['C', 'Sampai lampunya padam'],
    ['', 'X'],
  ]],
];

const PAGE = { width: 595, height: 842 };
const SIZE = 9;
const CHAR = SIZE * 0.6; // lebar tetap Courier
const LINE = 12;
const COLUMN_X = [40, 320];
const rgb = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(' ');
const COLOR = { chord: rgb('#ab6733'), lyric: rgb('#959390'), header: rgb('#7664a8'), artist: rgb('#464340') };
const FONTS = { chord: 'F1', lyric: 'F2', header: 'F3', artist: 'F4' };

const ops = [];
function text(kind, x, y, str, size = SIZE) {
  const safe = str.replace(/[\\()]/g, '\\$&');
  ops.push(`BT /${FONTS[kind]} ${size} Tf ${COLOR[kind]} rg ${x.toFixed(2)} ${(PAGE.height - y).toFixed(2)} Td (${safe}) Tj ET`);
}

text('header', 40, 40, TITLE, 14);
text('artist', 150, 40, ARTIST, 14);
for (const [column, sections] of [SECTIONS.slice(0, 3), SECTIONS.slice(3)].entries()) {
  const x = COLUMN_X[column];
  let y = 72;
  for (const [name, lines] of sections) {
    text('header', x, y, name, 10);
    y += LINE * 1.5;
    for (const line of lines) {
      if (line === '') {
        y += LINE;
        continue;
      }
      const [chords, lyric] = line;
      if (chords) {
        for (const m of chords.matchAll(/\S+/g)) text('chord', x + m.index * CHAR, y, m[0]);
        y += LINE;
      }
      text('lyric', x, y, lyric);
      y += LINE;
    }
    y += LINE;
  }
}

const stream = ops.join('\n');
const font = (name) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
const objects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R /F4 8 0 R >> >> >>`,
  `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  font('Courier-Bold'),
  font('Courier'),
  font('Helvetica-Bold'),
  font('Helvetica'),
];
let pdf = '%PDF-1.4\n';
const offsets = objects.map((body, i) => {
  const at = pdf.length;
  pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  return at;
});
const xref = pdf.length;
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

mkdirSync('tests/fixtures', { recursive: true });
writeFileSync('tests/fixtures/lagu-contoh.pdf', pdf, 'latin1');
