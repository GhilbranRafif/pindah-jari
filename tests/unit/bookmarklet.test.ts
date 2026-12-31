import { describe, expect, it } from 'vitest';
import { bookmarkletCode } from '../../src/ui/bookmarklet';

const decode = (code: string) => decodeURIComponent(code.slice('javascript:'.length));

describe('alamat tujuan bookmarklet', () => {
  it('di akar situs', () => {
    const code = decode(bookmarkletCode('http://localhost:4173/'));
    expect(code).toContain('window.open("http://localhost:4173/#terima"');
    expect(code).toContain('const APP = "http://localhost:4173";');
  });

  it('di subfolder: membuka subfolder, tetapi origin pesan tanpa subfolder', () => {
    const code = decode(bookmarkletCode('https://contoh.github.io/pindah-jari/'));
    expect(code).toContain('window.open("https://contoh.github.io/pindah-jari/#terima"');
    expect(code).toContain('const APP = "https://contoh.github.io";');
  });
});
