import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { EXHIBIT_NOTES, READING_LIST } from './reading';

const expected = [
  null,
  '10.1007/978-3-642-10366-7_35',
  '10.1007/978-3-031-91820-9_10',
  '10.1109/tifs.2020.3045904',
  '10.1007/s00145-026-09584-7',
  null,
  '10.1109/tifs.2022.3215913',
  '10.46586/tches.v2024.i4.335-354',
];

/** The exhibits the notes name, with the element id of each on the page. */
const EXHIBIT_IDS: Readonly<Record<string, string>> = {
  'Mechanism explainer': 'mechanism',
  'Live multi-tier descent': 'descent',
  'Paper-scale results': 'paper-viz',
  'Implications and countermeasures': 'implications',
  Challenge: 'challenge',
};

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

describe('Further reading data', () => {
  it('pins the six verified DOIs and two official no-DOI sources in order', () => {
    expect(READING_LIST.map((record) => record.doi)).toEqual(expected);
    const markup = page.slice(
      page.indexOf('<!-- BEGIN GENERATED FURTHER READING -->'),
      page.indexOf('<!-- END GENERATED FURTHER READING -->'),
    );
    for (const doi of expected.filter((value): value is string => value !== null)) {
      expect(markup).toContain(`href="https://doi.org/${doi}"`);
      expect(markup).toContain(`>doi:${doi}<`);
    }
    expect(markup).toContain('href="https://eprint.iacr.org/2026/472"');
    expect(markup).toContain('href="https://eprint.iacr.org/2026/1712"');
  });

  it('names real exhibit ids and keeps card-note prose free of decimal fractions', () => {
    const named = new Set<string>();
    for (const record of READING_LIST) {
      for (const label of record.label.split(', ')) {
        named.add(label);
        expect(record.note).toContain(`${label}: `);
        expect(page).toContain(`id="${EXHIBIT_IDS[label]}"`);
      }
      expect(record.note).not.toMatch(/\b\d+\.\d+\b/);
    }
    expect([...named].sort()).toEqual(Object.keys(EXHIBIT_IDS).sort());
    for (const [id, entries] of Object.entries(EXHIBIT_NOTES)) {
      expect(page).toContain(`id="${id}"`);
      for (const entry of entries) {
        expect(entry.why).not.toMatch(/\b\d+\.\d+\b/);
        // The Challenge card's sentence is the one that closes that source's Further reading note.
        const record = READING_LIST.find((item) => (item.doi ?? item.officialSource) === entry.paper);
        expect(record?.note.endsWith(entry.why)).toBe(true);
      }
    }
  });
});
