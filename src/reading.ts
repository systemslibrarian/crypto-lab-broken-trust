import {
  renderReadingSection,
  withReadingNotes,
  type ReadingData,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';

/** Relevant sections were read from the catalog copies before these notes were
 * written. DOI metadata was verified with Crossref on 13 December 2026. */
export const READING_DATA = {
  papers: {
    descent: {
      url: 'https://eprint.iacr.org/2026/472',
      cite: 'Carsten Schubert, Niklas Julius Müller, Jean-Pierre Seifert and Marian Margraf, “Descent into Broken Trust: Uncovering ML-DSA Subkeys with Scarce Leakage and Local Optimization,” IACR Cryptology ePrint Archive, Report 2026/472, 2026',
      short: 'Schubert et al. (2026)',
      library: 'CL1750',
      checkedUtc: '2026-12-13',
    },
    oneBit: {
      doi: '10.1007/978-3-031-91820-9_10',
      cite: 'Simon Damm, Nicolai Kraus, Alexander May, Julian Nowakowski and Jonas Thietke, “One Bit to Rule Them All – Imperfect Randomness Harms Lattice Signatures,” Lecture Notes in Computer Science, 2025, pp. 284–316',
      short: 'Damm et al. (2025)',
      library: 'CL948',
      checkedUtc: '2026-12-13',
    },
    fiatShamir: {
      doi: '10.1109/tifs.2020.3045904',
      cite: 'Yuejun Liu, Yongbin Zhou, Shuo Sun, Tianyu Wang, Rui Zhang and Jingdian Ming, “On the Security of Lattice-Based Fiat-Shamir Signatures in the Presence of Randomness Leakage,” IEEE Transactions on Information Forensics and Security, 16, 2021, pp. 1868–1879',
      short: 'Liu et al. (2021)',
      library: 'EP2019-0715',
      checkedUtc: '2026-12-13',
    },
    inference: {
      url: 'https://eprint.iacr.org/2026/1712',
      cite: 'Niklas Paskarbeit, Carsten Schubert, Marian Margraf and Jean-Pierre Seifert, “Statistical Inference from Noisy Randomness Leakage for ML-DSA Attacks,” IACR Cryptology ePrint Archive, Report 2026/1712, 2026',
      short: 'Paskarbeit et al. (2026)',
      library: 'CL2265',
      checkedUtc: '2026-12-13',
    },
    masking: {
      doi: '10.46586/tches.v2024.i4.335-354',
      cite: 'Jean-Sébastien Coron, François Gérard, Tancrède Lepoint, Matthias Trannoy and Rina Zeitoun, “Improved High-Order Masked Generation of Masking Vector and Rejection Sampling in Dilithium,” IACR Transactions on Cryptographic Hardware and Embedded Systems, 2024(4), 2024, pp. 335–354',
      short: 'Coron et al. (2024)',
      library: 'CL739',
      checkedUtc: '2026-12-13',
    },
  },
  exhibits: {
    mechanism: [
      { paper: 'fiatShamir', why: 'The randomness-leakage model explains how one masking bit can turn public signature data into a secret-dependent constraint.' },
      { paper: 'oneBit', why: 'The filter-and-shift construction and subkey scope are the real attack boundary behind the simplified relation model.' },
    ],
    descent: [
      { paper: 'descent', why: 'The candidate verifier and multi-tier local optimizer are the two mechanisms reconstructed by the toy descent.' },
    ],
    'paper-viz': [
      { paper: 'descent', why: 'Tables 1–4 supply the parameter-set relation counts, reduction factors and preliminary noisy experiments displayed here.' },
      { paper: 'inference', why: 'The later posterior method estimates leakage error rates and weighs noisy observations under its stated statistical model.' },
    ],
    implications: [
      { paper: 'masking', why: 'The high-order masked generation and rejection-sampling construction states a probing-model guarantee and its composition limits.' },
    ],
    challenge: [
      { paper: 'descent', why: 'The paper checks a candidate subkey using only the leaked relations, and finds the subkey with a multi-tier hill-climbing search that lowers a score. Your program does the same on a dimension-eight toy.' },
      { paper: 'oneBit', why: 'This earlier attack uses one leaked bit per signature to recover one subkey, a part of the ML-DSA secret key. Recovering a subkey is not the same as recovering every part of the secret key.' },
    ],
  },
  labels: {
    mechanism: 'Mechanism explainer',
    descent: 'Live multi-tier descent',
    'paper-viz': 'Paper-scale results',
    implications: 'Implications and countermeasures',
    challenge: 'Challenge',
  },
} as const satisfies ReadingData;

export function withReading(id: string, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(READING_DATA, id, card);
}

export function readingSectionMarkup(): string {
  return renderReadingSection(READING_DATA);
}
