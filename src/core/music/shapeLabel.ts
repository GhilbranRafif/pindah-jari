import { transposeChordName } from './transpose';

/**
 * Nama chord yang ditampilkan saat memakai capo: nama BENTUK yang ditekan (relatif capo),
 * seperti lembar Ultimate Guitar. Model lagu tetap menyimpan nama bunyi asli;
 * contoh capo 2: bunyi F# -> bentuk E, bunyi C#m -> bentuk Bm.
 */
export function shapeLabel(name: string, capo: number): string {
  if (capo <= 0) return name;
  return transposeChordName(name, -capo) ?? name;
}
