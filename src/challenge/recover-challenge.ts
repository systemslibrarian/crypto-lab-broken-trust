import {
  createBudgetedGame,
  readBytes,
  type StudentGame,
  type WireValue,
} from 'crypto-lab-hidden-bit/experiments';

import {
  makeRelations,
  makeToyInstance,
  TOY_BOUND,
  TOY_ETA,
  TOY_N,
  TOY_Q,
  type Relation,
} from '../model';

export const CHALLENGE_RELATIONS = 5_000;
export const RECORD_WIDTH = 10;
export const RECORDS_PER_CHUNK = 1_000;

export interface RecoverPlatform {
  randomBytes(length: number): Uint8Array;
}

const webPlatform: RecoverPlatform = {
  randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
};

function fresh(platform: RecoverPlatform, length: number): Uint8Array {
  const value = platform.randomBytes(length);
  if (!(value instanceof Uint8Array) || value.length !== length) {
    throw new Error('Random source returned an invalid byte string.');
  }
  return value.slice();
}

function u32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) | (bytes[offset + 1]! << 16) | (bytes[offset + 2]! << 8) | bytes[offset + 3]!) >>> 0
  );
}

function encoded(value: number): number {
  return value & 0xff;
}

/** Five bounded wire chunks. Each ten-byte record is a[0..8), tau, bit. */
function publicRelations(relations: readonly Relation[]): Uint8Array[] {
  return Array.from({ length: Math.ceil(relations.length / RECORDS_PER_CHUNK) }, (_, chunkIndex) => {
    const records = relations.slice(chunkIndex * RECORDS_PER_CHUNK, (chunkIndex + 1) * RECORDS_PER_CHUNK);
    const chunk = new Uint8Array(records.length * RECORD_WIDTH);
    records.forEach(({ a, tau, bit }, recordIndex) => {
      const offset = recordIndex * RECORD_WIDTH;
      a.forEach((coefficient, index) => { chunk[offset + index] = encoded(coefficient); });
      chunk[offset + 8] = encoded(tau);
      chunk[offset + 9] = bit;
    });
    return chunk;
  });
}

function describeRecord(relation: Relation, index: number): string {
  return `relation ${index.toLocaleString('en-US')}: a = [${relation.a.join(', ')}], tau = ${relation.tau}, bit = ${relation.bit}`;
}

/**
 * The game record shows the relations call as a short summary. Printed in full,
 * its 50,000 bytes would fill the panel with 100,000 hex digits.
 */
export function relationsSummary(relations: readonly Relation[]): string {
  const chunks = Math.ceil(relations.length / RECORDS_PER_CHUNK);
  const first = relations[0];
  const last = relations[relations.length - 1];
  const ends = first && last ? ` First ${describeRecord(first, 1)}. Last ${describeRecord(last, relations.length)}.` : '';
  return `${chunks} byte strings, ${(relations.length * RECORD_WIDTH).toLocaleString('en-US')} bytes in all: ${relations.length.toLocaleString('en-US')} relations of ${RECORD_WIDTH} bytes each.${ends}`;
}

function decodeCandidate(bytes: Uint8Array): number[] {
  const candidate = Array.from(bytes, (byte) => (byte < 128 ? byte : byte - 256));
  const outside = candidate.findIndex((coefficient) => coefficient < -TOY_ETA || coefficient > TOY_ETA);
  if (candidate.some((coefficient) => coefficient < -TOY_ETA || coefficient > TOY_ETA)) {
    throw new TypeError(`Every recovered coefficient must be in [-${TOY_ETA}, ${TOY_ETA}]: each byte must be 0, 1, 2, 254 (-2) or 255 (-1), but byte ${outside} is ${bytes[outside]}.`);
  }
  if (candidate.every((coefficient) => coefficient === 0)) {
    throw new TypeError('The recovered vector must be nonzero: the secret toy subkey is never all zeros.');
  }
  return candidate;
}

/** Exact recovery of the lab's authoritative noiseless dimension-eight toy. */
export function createRecoverChallenge(platform: RecoverPlatform = webPlatform): StudentGame<Uint8Array> {
  const seeds = fresh(platform, 8);
  const instance = makeToyInstance(u32(seeds, 0));
  const relations = makeRelations(instance, CHALLENGE_RELATIONS, 0, u32(seeds, 4));

  const game = createBudgetedGame({
    budget: 1,
    publicLimit: 1,
    methods: {
      info: {
        counted: false,
        run(argument) {
          if (argument !== null) throw new TypeError('Call info(None).');
          return {
            dimension: TOY_N,
            coefficient_bound: TOY_ETA,
            search_bound: TOY_BOUND,
            modulus: TOY_Q,
            relation_count: CHALLENGE_RELATIONS,
            record_width: RECORD_WIDTH,
            chunk_count: 5,
            noise_probability: 0,
          };
        },
      },
      relations: {
        counted: true,
        run(argument): WireValue {
          if (argument !== null) throw new TypeError('Call relations(None).');
          return publicRelations(relations);
        },
      },
    },
    parseResult(raw) {
      return readBytes(raw, 'recover(oracle)', { exact: TOY_N });
    },
    judge(raw) {
      const candidate = decodeCandidate(raw);
      const won = candidate.every((coefficient, index) => coefficient === instance.secret[index]);
      return {
        won,
        title: won ? 'Toy subkey recovered' : 'Candidate subkey rejected',
        detail: won
          ? 'Your eight coefficients are exactly the secret toy subkey of this game.'
          : 'Your vector is not the secret toy subkey of this game. Only an exact match wins.',
        record: {
          exact_match: won,
          dimension: TOY_N,
          relation_count: CHALLENGE_RELATIONS,
          noise_probability: 0,
        },
      };
    },
  });
  const summary = relationsSummary(relations);
  return {
    ...game,
    async finish(answer) {
      const outcome = await game.finish(answer);
      return {
        ...outcome,
        queries: outcome.queries.map((query) => (query.method === 'relations' ? { ...query, output: summary } : query)),
      };
    },
  };
}
