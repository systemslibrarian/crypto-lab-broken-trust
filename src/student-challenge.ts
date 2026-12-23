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
  label: 'Recover the toy subkey',
  description: 'Use 5,000 leaked bits to find all eight coefficients of a new secret toy subkey s in every game.',
  inputHint: 'Return exactly eight bytes, one for each coefficient of s, in order. A coefficient from -2 to 2 is sent as one byte: 0, 1 and 2 stay as they are, -1 is 255 and -2 is 254 (c & 0xFF does this for you).',
  apiHint: 'oracle.info(None) returns the public numbers. oracle.relations(None) returns five byte strings of 10,000 bytes each. Every 10 bytes are one relation: a[0] to a[7], then tau, then the leaked bit. A byte from 128 to 255 stands for a negative number (255 is -1). Call each method at most once.',
  metric: {
    kind: 'recovery',
    explanation: 'Success rate: the share of games in which your eight bytes are exactly the secret toy subkey. There are 390,624 allowed nonzero vectors, so a random guess wins about once in 390,624 games.',
  },
  card: withReading('challenge', {
    construction: 'The lab’s toy model. The secret s has eight whole-number coefficients from -2 to 2, not all zero. Each relation has a public vector a with entries -1, 0 or 1, a public threshold tau from -24 to 24, and one leaked bit: bit = 1 exactly when ⟨a, s⟩ = a[0]·s[0] + … + a[7]·s[7] is at least tau. In this game no bit is flipped (no noise).',
    game: 'Every game draws a new secret s and 5,000 new relations from fresh random seeds. Your program sees only the relations and returns s. Only the exact vector wins; any other allowed vector is a loss. A coefficient outside -2 to 2, the zero vector or a wrong length ends the game as an error.',
    budget: 'One info call and one relations call per game. Each game may take at most 4 seconds.',
    predict: 'In what share of games will your program find s exactly? Write your guess in percent before you run. How often would a random allowed vector win?',
  }),
  starter: 'async function attack(_oracle) { return new Uint8Array(8); }',
  python: {
    starter,
    apiHint: 'def recover(oracle) -> bytes: call oracle.info(None) and oracle.relations(None) once each, decode the 10-byte relations, and return the eight coefficients of s as bytes (c & 0xFF turns -1 into 255).',
  },
  worked: {
    source: 'async function attack(_oracle) { return new Uint8Array(8); }',
    pythonSource: solution,
    title: 'Lower the violation score: big steps first, then steps of 1',
    prediction: 'About 997 games in 1,000. In a simulation of 9,000 games this search found s in 8,971.',
    explanation: 'The violation score of a vector counts the relations it disagrees with. The secret s scores 0, and with 5,000 relations every other allowed vector scores more than 0 in practice. The program starts at the zero vector and changes one coefficient at a time, first by 4, then by 2, then by 1, never past -3 or 3. It keeps a change only when the score goes down. In about 1 game in 300 it stops at a wrong vector where no single change lowers the score, and that game is a loss. The page checks your answer against the hidden s itself, so a vector that only looks good does not win. Without the leak the search fails: if you set every bit to 1 before scoring, the score says nothing about s and the same program wins only by chance. This toy has only 390,624 allowed vectors, so checking every one of them also works here. A real ML-DSA subkey has 256 coefficients, far too many to check one by one.',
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
    goal: 'Write a Python program that finds a secret toy subkey from 5,000 leaked bits, and measure how often it succeeds.',
    intro: 'In this lab, each leaked bit tells you on which side of a public threshold the secret vector lies. One bit says very little, but 5,000 of them leave only one vector that agrees with all of them. Your program gives each candidate vector a score, the number of relations it breaks, and searches for a vector with score 0. This is a small toy model of the attack in the paper, not an attack on real ML-DSA.',
    rules: 'Every game uses a new secret toy subkey and 5,000 new relations without noise. Call oracle.info(None) and oracle.relations(None) at most once each. Return eight bytes; only the exact secret wins. A wrong call, a wrong answer format, an exception or more than 4 seconds ends the game as an error and stops the batch. An error is never counted as a win.',
    runtimeHint: 'Each game starts your program again with a new oracle. Each game may take at most 4 seconds; after a time-out, the next run starts Python again.',
    traceHint: 'The record shows the public numbers and a short summary of the relations: their size and the first and last relation. It never shows the secret toy subkey.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Decode one relation by hand: the eight a values, tau and the bit. Check that bytes from 128 to 255 are negative numbers.',
        'Write a function that counts the relations a candidate vector breaks (its violation score). Test it on the kit’s fixture file, where the secret is known: the secret must score 0.',
        'Search: change one coefficient at a time, first in big steps and then by 1, and keep a change only when the score goes down.',
        'Run 10 or more games and compare your success rate with the random-guess rate of 1 in 390,624.',
        'Remove the leak: set every bit to 1 before you score. Run again and explain the result.',
      ],
      handIn: 'Hand in your program, your prediction, the exported experiment JSON, and two sentences: why the leaked bits make the search work, and why this toy result is not an attack on real ML-DSA.',
    },
    defaultTrials: 10,
    maxTrials: 100,
    pythonKit: { href: 'broken-trust-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'broken-trust-recovery-experiment.json',
  });
}
