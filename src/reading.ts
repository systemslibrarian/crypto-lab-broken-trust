import {
  withReadingNotes,
  type ReadingData,
  type ReadingPaper,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';
import readingList from './reading.json';

/** One record of src/reading.json, the page's Further reading list. That list is written into
 * index.html and README.md by scripts/reading-sync.mjs (npm run reading:write). Relevant sections
 * were read from the catalog copies before its notes were written. */
export interface ReadingRecord {
  readonly label: string;
  readonly citation: string;
  readonly doi: string | null;
  readonly catalogId: string | null;
  readonly checkedUtc: string;
  readonly officialSource?: string;
  readonly linkLabel?: string;
  readonly noDoiReason?: string;
  readonly note: string;
}

export const READING_LIST: readonly ReadingRecord[] = readingList;

/** The Challenge card also points at two sources from inside its own panel: the Further reading
 * entries with these keys, under the short names the card's links show. */
const DESCENT = 'https://eprint.iacr.org/2026/472';
const ONE_BIT = '10.1007/978-3-031-91820-9_10';
const SHORT_NAMES: Readonly<Record<string, string>> = {
  [DESCENT]: 'Schubert et al. (2026)',
  [ONE_BIT]: 'Damm et al. (2025)',
};

function paperFromList(key: string): ReadingPaper {
  const record = READING_LIST.find((entry) => (entry.doi ?? entry.officialSource) === key);
  if (!record) throw new Error(`The Challenge cites ${key}, which is not in src/reading.json.`);
  return {
    ...(record.doi ? { doi: record.doi } : { url: record.officialSource }),
    cite: record.citation.replace(/\.$/, ''),
    short: SHORT_NAMES[key]!,
    library: record.catalogId ?? key,
    checkedUtc: record.checkedUtc,
  };
}

/** Panel id (an element id on the page) to the Further reading entries its card cites, with the
 * card's own sentence. The same sentences close those entries' notes in src/reading.json. */
export const EXHIBIT_NOTES = {
  challenge: [
    { paper: DESCENT, why: 'The paper checks a candidate subkey using only the leaked relations, and finds the subkey with a multi-tier hill-climbing search that lowers a score. Your program does the same on a dimension-eight toy.' },
    { paper: ONE_BIT, why: 'This earlier attack uses one leaked bit per signature to recover one subkey, a part of the ML-DSA secret key. Recovering a subkey is not the same as recovering every part of the secret key.' },
  ],
} as const;

const CARD_READING: ReadingData = {
  papers: Object.fromEntries(Object.keys(SHORT_NAMES).map((key) => [key, paperFromList(key)])),
  exhibits: EXHIBIT_NOTES,
  labels: {},
};

export function withReading(id: keyof typeof EXHIBIT_NOTES, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(CARD_READING, id, card);
}
