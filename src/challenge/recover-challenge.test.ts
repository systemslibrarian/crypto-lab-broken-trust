import { describe, expect, it } from 'vitest';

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
});
