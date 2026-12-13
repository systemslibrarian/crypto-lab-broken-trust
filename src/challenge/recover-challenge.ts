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
function publicRelations(relations: readonly Relation[]): WireValue {
  const recordsPerChunk = 1_000;
  return Array.from({ length: Math.ceil(relations.length / recordsPerChunk) }, (_, chunkIndex) => {
    const records = relations.slice(chunkIndex * recordsPerChunk, (chunkIndex + 1) * recordsPerChunk);
    const chunk = new Uint8Array(records.length * 10);
    records.forEach(({ a, tau, bit }, recordIndex) => {
      const offset = recordIndex * 10;
      a.forEach((coefficient, index) => { chunk[offset + index] = encoded(coefficient); });
      chunk[offset + 8] = encoded(tau);
      chunk[offset + 9] = bit;
    });
    return chunk;
  });
}

function decodeCandidate(bytes: Uint8Array): number[] {
  const candidate = Array.from(bytes, (byte) => (byte < 128 ? byte : byte - 256));
  if (candidate.some((coefficient) => coefficient < -TOY_ETA || coefficient > TOY_ETA)) {
    throw new TypeError(`Every recovered coefficient must be in [-${TOY_ETA}, ${TOY_ETA}].`);
  }
  if (candidate.every((coefficient) => coefficient === 0)) {
    throw new TypeError('The recovered vector must be nonzero.');
  }
  return candidate;
}

/** Exact recovery of the lab's authoritative noiseless dimension-eight toy. */
export function createRecoverChallenge(platform: RecoverPlatform = webPlatform): StudentGame<Uint8Array> {
  const seeds = fresh(platform, 8);
  const instance = makeToyInstance(u32(seeds, 0));
  const relations = makeRelations(instance, CHALLENGE_RELATIONS, 0, u32(seeds, 4));

  return createBudgetedGame({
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
            record_width: 10,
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
          ? 'All eight signed coefficients exactly match this trial’s fresh hidden toy subkey.'
          : 'The returned vector does not exactly match the fresh hidden toy subkey.',
        record: {
          exact_match: won,
          dimension: TOY_N,
          relation_count: CHALLENGE_RELATIONS,
          noise_probability: 0,
        },
      };
    },
  });
}
