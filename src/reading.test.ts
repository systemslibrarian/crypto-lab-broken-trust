import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { READING_DATA, readingSectionMarkup } from './reading';

const expected = [
  undefined,
  '10.1007/978-3-031-91820-9_10',
  '10.1109/tifs.2020.3045904',
  undefined,
  '10.46586/tches.v2024.i4.335-354',
];

describe('Further reading data', () => {
  it('pins the three verified DOIs and two official no-DOI sources in order', () => {
    expect(Object.values(READING_DATA.papers).map((paper) => 'doi' in paper ? paper.doi : undefined)).toEqual(expected);
    const markup = readingSectionMarkup();
    for (const doi of expected.filter((value): value is string => value !== undefined)) {
      expect(markup).toContain(`href="https://doi.org/${doi}"`);
      expect(markup).toContain(`>doi:${doi}<`);
    }
    expect(markup).toContain('href="https://eprint.iacr.org/2026/472"');
    expect(markup).toContain('href="https://eprint.iacr.org/2026/1712"');
  });

  it('names real exhibit ids and keeps card-note prose free of decimal fractions', () => {
    const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    for (const [id, entries] of Object.entries(READING_DATA.exhibits)) {
      expect(page).toContain(`id="${id}"`);
      for (const entry of entries) expect(entry.why).not.toMatch(/\b\d+\.\d+\b/);
    }
  });
});
