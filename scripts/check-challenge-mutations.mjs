/** Tier A Challenge mutations. Every mutant builds, changes the production
 * artifact, fails its named owner, and is restored in an isolated copy. */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temporary = mkdtempSync(join(tmpdir(), 'broken-trust-challenge-mutations-'));
const sourceFile = 'src/challenge/recover-challenge.ts';
const testFile = 'src/challenge/recover-challenge.test.ts';
const original = readFileSync(join(root, sourceFile), 'utf8');

const owners = {
  'exact match inverted': 'independently reproduces the shared fixture and exposes 5,000 copied public records',
  'every allowed vector accepted': 'rejects a wrong allowed vector rather than accepting consistency alone',
  'nine-byte recovery accepted': 'fails closed on malformed, out-of-range and zero vectors',
  'coefficient range guard disabled': 'fails closed on malformed, out-of-range and zero vectors',
  'zero vector accepted': 'fails closed on malformed, out-of-range and zero vectors',
  'noisy relations substituted': 'independently reproduces the shared fixture and exposes 5,000 copied public records',
  'instance seed shifted': 'independently reproduces the shared fixture and exposes 5,000 copied public records',
  'relation seed shifted': 'independently reproduces the shared fixture and exposes 5,000 copied public records',
  'last relation omitted': 'independently reproduces the shared fixture and exposes 5,000 copied public records',
  'wire chunk boundary changed': 'independently reproduces the shared fixture and exposes 5,000 copied public records',
  'signed relation packing corrupted': 'independently reproduces the shared fixture and exposes 5,000 copied public records',
  'hidden secret leaked by info': 'independently reproduces the shared fixture and exposes 5,000 copied public records',
  'second relation query permitted': 'fails closed on invalid and repeated oracle calls',
  'relations argument ignored': 'fails closed on invalid and repeated oracle calls',
  'info argument ignored': 'fails closed on invalid and repeated oracle calls',
  'short random sample accepted': 'requires an exact eight-byte random sample from the platform',
  'signed recovery decoding shifted': 'independently reproduces the shared fixture and exposes 5,000 copied public records',
  'second info call permitted': 'allows one info call per game',
  'page randomness replaced by zeros': 'draws every page game from crypto.getRandomValues, so each game is new',
  'last coefficient ignored by the judge': 'wins only when every one of the eight coefficients is right',
  'full relation bytes printed in the record': 'explains the result and records only public facts, with the relations as a short summary',
  'hidden secret leaked by the record': 'explains the result and records only public facts, with the relations as a short summary',
  'win detail text changed': 'explains the result and records only public facts, with the relations as a short summary',
  'out-of-range byte not named': 'names the byte that is out of range and explains the zero vector',
};

const mutations = [
  ['exact match inverted',
    'const won = candidate.every((coefficient, index) => coefficient === instance.secret[index]);',
    'const won = candidate.every((coefficient, index) => coefficient !== instance.secret[index]);'],
  ['every allowed vector accepted',
    'const won = candidate.every((coefficient, index) => coefficient === instance.secret[index]);',
    'const won = candidate.length === TOY_N;'],
  ['nine-byte recovery accepted',
    "readBytes(raw, 'recover(oracle)', { exact: TOY_N });",
    "readBytes(raw, 'recover(oracle)', { min: TOY_N, max: TOY_N + 1 });"],
  ['coefficient range guard disabled',
    'candidate.some((coefficient) => coefficient < -TOY_ETA || coefficient > TOY_ETA)',
    'candidate.every((coefficient) => coefficient < -TOY_ETA || coefficient > TOY_ETA)'],
  ['zero vector accepted',
    'candidate.every((coefficient) => coefficient === 0)',
    'candidate.length === 0'],
  ['noisy relations substituted',
    'makeRelations(instance, CHALLENGE_RELATIONS, 0, u32(seeds, 4));',
    'makeRelations(instance, CHALLENGE_RELATIONS, 1, u32(seeds, 4));'],
  ['instance seed shifted',
    'makeToyInstance(u32(seeds, 0));',
    'makeToyInstance(u32(seeds, 0) ^ 1);'],
  ['relation seed shifted',
    'makeRelations(instance, CHALLENGE_RELATIONS, 0, u32(seeds, 4));',
    'makeRelations(instance, CHALLENGE_RELATIONS, 0, u32(seeds, 4) ^ 1);'],
  ['last relation omitted',
    'export const CHALLENGE_RELATIONS = 5_000;',
    'export const CHALLENGE_RELATIONS = 4_999;'],
  ['wire chunk boundary changed',
    'export const RECORDS_PER_CHUNK = 1_000;',
    'export const RECORDS_PER_CHUNK = 999;'],
  ['signed relation packing corrupted',
    'return value & 0xff;',
    'return value & 0x7f;'],
  ['hidden secret leaked by info',
    'return {\n            dimension: TOY_N,\n            coefficient_bound: TOY_ETA,',
    'return {\n            hidden_secret: instance.secret.slice(),\n            dimension: TOY_N,\n            coefficient_bound: TOY_ETA,'],
  ['second relation query permitted',
    'budget: 1,',
    'budget: 2,'],
  ['relations argument ignored',
    "if (argument !== null) throw new TypeError('Call relations(None).');",
    "if (typeof argument === 'symbol') throw new TypeError('Call relations(None).');"],
  ['info argument ignored',
    "if (argument !== null) throw new TypeError('Call info(None).');",
    "if (typeof argument === 'symbol') throw new TypeError('Call info(None).');"],
  ['short random sample accepted',
    'if (!(value instanceof Uint8Array) || value.length !== length) {',
    'if (value.length < 0) {'],
  ['signed recovery decoding shifted',
    '(byte < 128 ? byte : byte - 256)',
    '(byte < 128 ? byte : byte - 255)'],
  ['second info call permitted',
    'publicLimit: 1,',
    'publicLimit: 2,'],
  ['page randomness replaced by zeros',
    'randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),',
    'randomBytes: (length) => new Uint8Array(length),'],
  ['last coefficient ignored by the judge',
    'const won = candidate.every((coefficient, index) => coefficient === instance.secret[index]);',
    'const won = candidate.every((coefficient, index) => index === TOY_N - 1 || coefficient === instance.secret[index]);'],
  ['full relation bytes printed in the record',
    "query.method === 'relations' ? { ...query, output: summary } : query",
    "query.method === 'relations (public)' ? { ...query, output: summary } : query"],
  ['hidden secret leaked by the record',
    'exact_match: won,',
    'exact_match: won,\n          secret: instance.secret.slice(),'],
  ['win detail text changed',
    "'Your eight coefficients are exactly the secret toy subkey of this game.'",
    "'All eight signed coefficients exactly match this trial’s fresh hidden toy subkey.'"],
  ['out-of-range byte not named',
    'but byte ${outside} is ${bytes[outside]}.',
    'but byte ${outside} is out of range.'],
];

function run(command, args) {
  return spawnSync(command, args, {
    cwd: temporary,
    encoding: 'utf8',
    timeout: 600_000,
    maxBuffer: 32 * 1024 * 1024,
  });
}

function requirePass(command, args, label) {
  const result = run(command, args);
  if (result.error || result.status !== 0) throw new Error(`${label}\n${result.stdout}\n${result.stderr}`);
  return result;
}

function artifactHash() {
  const dist = join(temporary, 'dist');
  const files = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory).sort()) {
      const path = join(directory, entry);
      if (statSync(path).isDirectory()) walk(path);
      else files.push(path);
    }
  };
  walk(dist);
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(relative(dist, file));
    hash.update(readFileSync(file));
  }
  return hash.digest('hex');
}

const build = () => {
  requirePass('npm', ['run', 'build'], 'production build failed');
  return artifactHash();
};
const test = () => run('npx', ['vitest', 'run', testFile]);
const restore = () => writeFileSync(join(temporary, sourceFile), original);
const skipped = new Set(['.git', 'node_modules', 'dist', 'test-results', 'playwright-report', 'mutation-logs']);
const evidence = {
  recordedAt: new Date().toISOString(),
  baselinePassed: false,
  baselineArtifactSha256: '',
  sourceSha256: createHash('sha256').update(original).digest('hex'),
  mutations: [],
  restored: false,
  restoredArtifactSha256: '',
  allKilled: false,
};

try {
  cpSync(root, temporary, {
    recursive: true,
    filter: (path) => !skipped.has(relative(root, path).split(/[\\/]/)[0]),
  });
  symlinkSync(join(root, 'node_modules'), join(temporary, 'node_modules'), 'dir');
  const baselineTest = test();
  if (baselineTest.status !== 0) throw new Error(`baseline focused test failed\n${baselineTest.stdout}\n${baselineTest.stderr}`);
  evidence.baselinePassed = true;
  evidence.baselineArtifactSha256 = build();
  for (const [name, before, after] of mutations) {
    restore();
    const current = readFileSync(join(temporary, sourceFile), 'utf8');
    if (current.split(before).length !== 2) throw new Error(`${name}: mutation anchor must occur exactly once`);
    writeFileSync(join(temporary, sourceFile), current.replace(before, after));
    const mutantArtifactSha256 = build();
    if (mutantArtifactSha256 === evidence.baselineArtifactSha256) throw new Error(`${name}: production artifact did not change`);
    const result = test();
    const output = (result.stdout + result.stderr).replace(/\x1b\[[0-9;]*m/g, '');
    const owner = owners[name];
    if (result.status === 0 || !output.includes(owner) || !/AssertionError|expected|promise rejected/.test(output)) {
      throw new Error(`${name}: named owner did not kill the mutant\n${output}`);
    }
    evidence.mutations.push({ name, owner, mutantArtifactSha256, killed: true });
    console.log(`KILLED: ${name} (${owner}).`);
  }
  restore();
  const restoredTest = test();
  evidence.restoredArtifactSha256 = build();
  evidence.restored = restoredTest.status === 0
    && evidence.restoredArtifactSha256 === evidence.baselineArtifactSha256
    && readFileSync(join(temporary, sourceFile), 'utf8') === original
    && readFileSync(join(root, sourceFile), 'utf8') === original;
  if (!evidence.restored) throw new Error('restoration did not return the exact source, artifact and passing test');
  evidence.allKilled = evidence.mutations.length === mutations.length;
  console.log(`All ${mutations.length} Challenge mutations were killed; exact artifact and focused tests restored.`);
  writeFileSync(join(root, 'mutation-evidence-challenge.json'), `${JSON.stringify(evidence, null, 2)}\n`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
