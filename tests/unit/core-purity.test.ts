import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });
}

it('src/core tidak bergantung pada UI, browser, penyimpanan, atau pdf.js', () => {
  const forbidden = /from ['"](react|react-dom|idb|pdfjs-dist[^'"]*|\.\.\/\.\.\/(ui|storage|audio)[^'"]*)['"]/;
  const offenders = files('src/core').filter((f) => forbidden.test(readFileSync(f, 'utf8')));
  expect(offenders).toEqual([]);
});
