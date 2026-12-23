import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

import fixture from '../../python/fixtures/recovery-vectors.json';
import {
  CHALLENGE_RELATIONS,
  createRecoverChallenge,
  type RecoverPlatform,
} from './recover-challenge';

const seededPlatform = (): RecoverPlatform => ({
  randomBytes(length) {
    expect(length).toBe(8);
    return Uint8Array.of(0x07, 0x5b, 0xcd, 0x15, 0x3a, 0xde, 0x68, 0xb1);
  },
});

const answer = Uint8Array.from(fixture.secret, (coefficient) => coefficient & 0xff);

describe('Broken Trust recovery challenger', () => {
  it('independently reproduces the shared fixture and exposes 5,000 copied public records', async () => {
    const game = createRecoverChallenge(seededPlatform());
    expect(await game.oracles.info(null)).toEqual({
      dimension: 8,
      coefficient_bound: 2,
      search_bound: 3,
      modulus: 257,
      relation_count: CHALLENGE_RELATIONS,
      record_width: 10,
      chunk_count: 5,
      noise_probability: 0,
    });
    const chunks = await game.oracles.relations(null) as unknown as Uint8Array[];
    expect(chunks).toHaveLength(5);
    expect(chunks.every((chunk) => chunk instanceof Uint8Array && chunk.length === 10_000)).toBe(true);
    const signed = (value: number): number => value < 128 ? value : value - 256;
    const relations = Array.from({ length: fixture.relations.length }, (_, index) => {
      const offset = index * 10;
      return {
        a: Array.from(chunks[0]!.slice(offset, offset + 8), signed),
        tau: signed(chunks[0]![offset + 8]!),
        bit: chunks[0]![offset + 9]!,
      };
    });
    expect(relations).toEqual(fixture.relations);
    expect((await game.finish(game.parseResult(answer))).won).toBe(true);
  });

  it('rejects a wrong allowed vector rather than accepting consistency alone', async () => {
    const wrong = answer.slice();
    wrong[0] = 1;
    const game = createRecoverChallenge(seededPlatform());
    await game.oracles.relations(null);
    expect((await game.finish(game.parseResult(wrong))).won).toBe(false);
  });

  it('fails closed on malformed, out-of-range and zero vectors', async () => {
    expect(() => createRecoverChallenge(seededPlatform()).parseResult('00')).toThrow(/byte array/);
    expect(() => createRecoverChallenge(seededPlatform()).parseResult(new Uint8Array(7))).toThrow(/exactly 8 bytes/);
    expect(() => createRecoverChallenge(seededPlatform()).parseResult(new Uint8Array(9))).toThrow(/exactly 8 bytes/);
    await expect(createRecoverChallenge(seededPlatform()).finish(Uint8Array.of(3, 0, 0, 0, 0, 0, 0, 0))).rejects.toThrow(/\[-2, 2\]/);
    await expect(createRecoverChallenge(seededPlatform()).finish(new Uint8Array(8))).rejects.toThrow(/nonzero/);
  });

  it('fails closed on invalid and repeated oracle calls', async () => {
    const invalid = createRecoverChallenge(seededPlatform());
    await expect(invalid.oracles.relations(1)).rejects.toThrow(/Call relations\(None\)/);
    await expect(invalid.oracles.info(null)).rejects.toThrow(/game has ended/);
    const invalidInfo = createRecoverChallenge(seededPlatform());
    await expect(invalidInfo.oracles.info(1)).rejects.toThrow(/Call info\(None\)/);
    await expect(invalidInfo.oracles.relations(null)).rejects.toThrow(/game has ended/);
    const repeated = createRecoverChallenge(seededPlatform());
    await repeated.oracles.relations(null);
    await expect(repeated.oracles.relations(null)).rejects.toThrow(/Over budget/);
  });

  it('requires an exact eight-byte random sample from the platform', () => {
    expect(() => createRecoverChallenge({ randomBytes: () => new Uint8Array(7) })).toThrow(/invalid byte string/);
  });

  it('draws every page game from crypto.getRandomValues, so each game is new', async () => {
    const spy = vi.spyOn(globalThis.crypto, 'getRandomValues');
    try {
      const one = createRecoverChallenge();
      const two = createRecoverChallenge();
      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy.mock.calls.every(([array]) => array instanceof Uint8Array && array.length === 8)).toBe(true);
      const first = await one.oracles.relations(null) as unknown as Uint8Array[];
      const second = await two.oracles.relations(null) as unknown as Uint8Array[];
      expect(Buffer.from(first[0]!).equals(Buffer.from(second[0]!))).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });

  it('allows one info call per game', async () => {
    const game = createRecoverChallenge(seededPlatform());
    await game.oracles.info(null);
    await expect(game.oracles.info(null)).rejects.toThrow('This game allows at most 1 calls to its public helper oracles.');
    await expect(game.oracles.relations(null)).rejects.toThrow(/game has ended/);
  });

  it('wins only when every one of the eight coefficients is right', async () => {
    for (let index = 0; index < 8; index += 1) {
      const wrong = answer.slice();
      wrong[index] = wrong[index] === 0 ? 1 : 0;
      const game = createRecoverChallenge(seededPlatform());
      expect((await game.finish(game.parseResult(wrong))).won, `coefficient ${index}`).toBe(false);
    }
    const game = createRecoverChallenge(seededPlatform());
    expect((await game.finish(game.parseResult(Array.from(answer)))).won).toBe(true);
  });

  it('explains the result and records only public facts, with the relations as a short summary', async () => {
    const winner = createRecoverChallenge(seededPlatform());
    await winner.oracles.info(null);
    const chunks = await winner.oracles.relations(null) as unknown as Uint8Array[];
    const won = await winner.finish(winner.parseResult(answer));
    expect([won.title, won.detail]).toEqual(['Toy subkey recovered', 'Your eight coefficients are exactly the secret toy subkey of this game.']);
    expect(won.record).toEqual({ exact_match: true, dimension: 8, relation_count: 5_000, noise_probability: 0 });
    const signed = (value: number): number => (value < 128 ? value : value - 256);
    const tail = Array.from(chunks[4]!.slice(9_990), signed);
    const head = fixture.relations[0]!;
    expect(won.queries).toEqual([
      { method: 'info (public)', input: 'null', output: 'dimension: 8 ; coefficient_bound: 2 ; search_bound: 3 ; modulus: 257 ; relation_count: 5000 ; record_width: 10 ; chunk_count: 5 ; noise_probability: 0' },
      {
        method: 'relations',
        input: 'null',
        output: `5 byte strings, 50,000 bytes in all: 5,000 relations of 10 bytes each. First relation 1: a = [${head.a.join(', ')}], tau = ${head.tau}, bit = ${head.bit}. Last relation 5,000: a = [${tail.slice(0, 8).join(', ')}], tau = ${tail[8]}, bit = ${chunks[4]![9_999]}.`,
      },
    ]);
    const loser = createRecoverChallenge(seededPlatform());
    const wrong = answer.slice();
    wrong[0] = 1;
    const lost = await loser.finish(loser.parseResult(wrong));
    expect([lost.title, lost.detail]).toEqual(['Candidate subkey rejected', 'Your vector is not the secret toy subkey of this game. Only an exact match wins.']);
    expect(lost.record).toEqual({ exact_match: false, dimension: 8, relation_count: 5_000, noise_probability: 0 });
  });

  it('names the byte that is out of range and explains the zero vector', async () => {
    await expect(createRecoverChallenge(seededPlatform()).finish(Uint8Array.of(0, 0, 0, 0, 0, 0, 0, 253)))
      .rejects.toThrow('Every recovered coefficient must be in [-2, 2]: each byte must be 0, 1, 2, 254 (-2) or 255 (-1), but byte 7 is 253.');
    await expect(createRecoverChallenge(seededPlatform()).finish(new Uint8Array(8)))
      .rejects.toThrow('The recovered vector must be nonzero: the secret toy subkey is never all zeros.');
    expect(() => createRecoverChallenge(seededPlatform()).parseResult([1, -1, 0, 0, 0, 0, 0, 0])).toThrow(/byte 1 is not a whole number from 0 to 255/);
  });

  it('ships the page’s own Python helpers in the kit', () => {
    expect(readFileSync(new URL('../../python/labkit/helpers.py', import.meta.url), 'utf8')).toBe(
      readFileSync(new URL('../../node_modules/crypto-lab-hidden-bit/python/labkit/helpers.py', import.meta.url), 'utf8'),
    );
  });
});
