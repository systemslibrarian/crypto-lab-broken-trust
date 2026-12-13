import 'crypto-lab-hidden-bit/experiments/style.css';
import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';

import starter from '../python/starters/recover.py?raw';
import solution from '../python/solutions/multitier_recover.py?raw';
import { createRecoverChallenge } from './challenge/recover-challenge';
import { withReading } from './reading';

export const PYTHON_STARTER = starter;
export const PYTHON_MULTITIER_RECOVERY = solution;

const exercise: StudentExercise<Uint8Array> = {
  id: 'noiseless-toy-subkey',
  label: 'Recover the noiseless toy subkey',
  description: 'Use 5,000 public one-bit relations to recover all eight signed coefficients of a fresh hidden toy subkey.',
  inputHint: 'Return exactly eight bytes. Each byte is one signed coefficient in two’s-complement order and must decode to an integer from -2 through 2.',
  apiHint: 'def recover(oracle) returns eight raw bytes. info(None) returns the public model. relations(None) may be called once and returns five byte chunks. Every ten-byte record is eight signed a coefficients, signed tau, then bit.',
  metric: {
    kind: 'recovery',
    explanation: 'Recovery success is the fraction of fresh noiseless toy trials whose returned eight-byte vector exactly equals the sampled secret. A uniformly random nonzero allowed vector succeeds with probability 1/390,624.',
  },
  card: withReading('challenge', {
    construction: 'Dimension-eight short-vector teaching model with coefficients in [-2, 2] and noiseless ternary threshold relations',
    game: 'Minimize the public relation-violation score, encode the resulting eight signed coefficients, and recover the exact fresh toy secret.',
    budget: 'One public info call and one relations call returning exactly 5,000 copied public records in five bounded byte chunks.',
    predict: 'The named multi-tier local search should recover at least 98% of fresh trials; random guessing succeeds once in 390,624 trials on average.',
  }),
  starter: 'async function attack(_oracle) { return new Uint8Array(8); }',
  python: {
    starter,
    apiHint: 'def recover(oracle) -> bytes calls info(None) and relations(None). Decode every ten-byte public record as eight signed a coefficients, signed tau, and bit; return exactly eight two’s-complement coefficient bytes.',
  },
  worked: {
    source: 'async function attack(_oracle) { return new Uint8Array(8); }',
    pythonSource: solution,
    title: 'Descend the public violation score from coarse steps to fine steps',
    prediction: 'At least 98% exact recovery across fresh 5,000-relation noiseless toy games.',
    explanation: 'The program starts at zero, tries bounded coordinate moves from coarse to fine, and keeps only strict score improvements. It sees only copied public relations. The browser separately checks exact equality with the fresh hidden toy secret, so a merely consistent-looking candidate does not receive a win.',
  },
  createGame: () => createRecoverChallenge(),
};

export function mountBrokenTrustChallenge(panel: HTMLElement): void {
  panel.classList.add('student-workspace');
  panel.setAttribute('aria-label', 'Challenge');
  mountStudentWorkspace(panel, {
    exercises: [exercise],
    kind: 'Recover',
    level: 'Advanced',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Write a local-search attack in Python and measure exact recovery of a fresh toy subkey.',
    intro: 'Each public record says which side of a threshold the hidden short vector falls on. Your program turns disagreements with those records into a score, then searches for the vector at the bottom of that landscape. Repeating the experiment shows how scarce leakage can make a secret recoverable in this toy construction without turning the result into a claim about an unmodified ML-DSA implementation.',
    rules: 'Every trial samples a fresh nonzero dimension-eight toy secret and 5,000 fresh noiseless relations from the lab’s existing model. The relations oracle may be called once. Return eight two’s-complement bytes, each decoding to -2 through 2; only exact secret equality wins. Invalid calls, malformed returns, exceptions and timeouts fail closed.',
    runtimeHint: 'Every trial receives a fresh Python namespace and game. Python runs in an isolated worker with an external deadline; a timeout terminates it and a later Run starts clean.',
    traceHint: 'The transcript contains only public parameters and copied relation records. It never exports the sampled toy secret or runtime randomness.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Write a scorer using only a record’s ternary vector, threshold and leaked bit.',
        'Search bounded coefficient moves from coarse steps down to single steps.',
        'Encode negative coefficients as two’s-complement bytes.',
        'Compare exact recoveries with the one-in-390,624 random-vector baseline.',
      ],
      handIn: 'Submit your Python program, prediction, completed run identifier, successes and Wilson interval, plus one sentence separating this noiseless toy from physical ML-DSA leakage.',
    },
    defaultTrials: 10,
    maxTrials: 100,
    pythonKit: { href: 'broken-trust-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'broken-trust-recovery-experiment.json',
  });
}
