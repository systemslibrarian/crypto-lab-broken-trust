# crypto-lab-broken-trust

## What It Is

> Leak **one bit** of ML-DSA's per-signature masking randomness and the secret
> subkey becomes the **bottom of a hill you can roll down** — no lattice
> reduction. This demo lets you *watch* a toy version descend, next to the
> real-scale numbers from IACR ePrint 2026/472. It runs **no attack** on real
> ML-DSA.

An **educational reconstruction** of Carsten Schubert, Niklas Julius Müller,
Jean-Pierre Seifert, and Marian Margraf, *"Descent into Broken Trust: Uncovering
ML-DSA Subkeys with Scarce Leakage and Local Optimization"*
([IACR ePrint 2026/472](https://eprint.iacr.org/2026/472)).

The primitive is **ML-DSA / CRYSTALS-Dilithium** (FIPS 204), the primary NIST
post-quantum signature standard. ML-DSA uses **rejection sampling** so released
signatures are statistically independent of the secret key — that independence is
the defense. The attack line (Liu et al., Damm et al.) shows the defense collapses
once an attacker learns **even one bit of the per-signature masking randomness**:
each leaked bit becomes an **informative relation** on a secret subkey. The paper
then (1) builds a **verification routine** that scores a candidate subkey using
*only* those relations — the true key has zero score, no lattice reduction — and
(2) descends that score with a **multi-tier hill-climbing optimizer**. It recovers
subkeys from **5,000–35,000 noiseless relations** (a **37–68× reduction** over
prior work). In separate preliminary noisy experiments on ML-DSA-44 and -87,
recovery at **~45% leaked-bit noise** required **2–6.5 million relations**;
ML-DSA-65 was not evaluated there.

This repo is a **hybrid**:

- A **live, in-browser toy engine** (`src/model.ts`) — dimension-8, integer
  coefficients — that you can actually watch descend: the violation score falling
  tier by tier to zero, with relation-count and noise sliders. It recovers a toy
  key **the demo generated itself**, purely to make the *dynamics* visible.
- A **paper-data overlay** (`src/paperData.ts`) that replays the paper's measured
  real-scale results so the toy is shown to be a faithful miniature, not a cartoon.
- A **Challenge** where students write `recover(oracle) -> bytes` in Python,
  run it against fresh 5,000-relation toy games, and download the matching
  dependency-free home-practice kit.

It is **leakage-assisted subkey recovery via local optimization** and **not** an
attack tool. This page injects no fault; the source model permits passive side
channels or deterministic stuck-at faults as possible origins of the leakage.
No real ML-DSA key, no real signatures, no captured side channel. The
honesty bridge is explicit throughout: every **toy · illustrative** number is
badged distinctly from every **paper-measured** number.

> ℹ️ **Provenance.** The paper figures are transcribed from the **full text**
> (Tables 1–4) into [`src/paperData.ts`](src/paperData.ts) and pinned by tests — the
> exact per-set, per-leakage-index relation counts (Table 2 → the 5,000–35,000 band),
> the 37.0/42.8/68.5× reductions (Table 3), and the noisy-setting results (Table 4).
> The IACR PDF is Cloudflare-gated and is **not redistributed in this repo**; see
> `PAPER-NOTES.md` for the full transcription and `BUILD-NOTES.md` for the details.

**Paper re-read 15 November 2026:** the "Implications & defenses" note on which
parameter set is most exposed now gives the paper's own reason. ML-DSA-87 needs the
fewest informative relations at j=6 (5,000, against 5,500 for ML-DSA-65 and 6,000
for ML-DSA-44, Table 2), and footnote 6 to §7 attributes that to ML-DSA-44's
*smaller* β = τ·η of 78 carrying less information per relation — not to ML-DSA-87
holding the largest β. Per
[FIPS 204](https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.204.pdf) Table 1, β is
78, 196 and 120 for ML-DSA-44, -65 and -87, so the largest of the three is
ML-DSA-65's.

### What you can explore

- **Guided tour** that walks the three-act story (Independence → Leakage → Optimization)
  and drives the demo for you — auto-offered on first visit, or `?tour=1`.
- **Live descent visualizer** — relation-count, noise, and seed sliders, play/step/reset,
  shaded tier bands, a **coefficient lock-in** animation, and an optional alternate-run overlay.
- **Interactive score-landscape heatmap** — *click a cell (or press “New start”) to start the
  climb anywhere*, hover for the exact score, with a colorblind-safe **viridis** scale + legend
  and the descent path drawn as a rolling particle.
- **Relation microscope** (one leaked relation as a concrete object) and a **no-leakage vs.
  leakage** contrast.
- **Run-N-trials** — success rate + a steps-to-recover histogram (the toy's own mirror of the
  paper's 10/10 methodology).
- **Paper-scale replay tabs** and **visualized results** — a log-scale reduction bar chart and a
  Table 2 heatmap grid — plus an **Implications & Defenses** section and an explicit
  **toy ↔ paper mapping**.
- **Deep-linkable state** with a **Copy link** button, keyboard + screen-reader
  support, colorblind-safe palettes, and `prefers-reduced-motion` support throughout.

## Exhibits

1. **Live readout and multi-tier descent** — inspect the current candidate, score,
   refinement tier and exact toy outcome.
2. **Relation microscope** — recompute one public ternary threshold relation by hand.
3. **Score landscape** — move the starting candidate and watch local optimization.
4. **Run-N trials** — measure recovery across fresh toy secrets and relation sets.
5. **Mechanism and contrast** — compare no leakage with an informative score.
6. **Toy-to-paper overlay** — keep the dimension-eight reconstruction separate
   from the paper's ML-DSA experiments.
7. **Paper-scale results and noise explorer** — inspect the cited parameter-set
   counts, reductions and preliminary noisy setting.
8. **Implications and defenses** — track subkey scope, leakage origins and the
   assumptions behind high-order masking.
9. **Challenge** — write `recover(oracle) -> bytes` in Python, run it against
   fresh 5,000-relation games, share source-only links and download the kit.
10. **Further reading** — follow the exact papers supporting each exhibit.

## When to Use It

- To build intuition for **why one leaked masking bit is catastrophic** even though
  rejection sampling hides the key in the clean case.
- To *see* the core idea — **the secret sits at the global minimum of a score you
  can evaluate without the key** — as a descending curve, not just prose.
- As a teaching aid for **local optimization / hill-climbing cryptanalysis** and for
  the distinction between a demo's qualitative dynamics and a paper's quantitative
  scale.
- Do NOT treat it as a security assessment or attack tool: it assesses no real system, recovers **no** real key, and is a teaching demo, not production code.

## Live Demo

**[systemslibrarian.github.io/crypto-lab-broken-trust](https://systemslibrarian.github.io/crypto-lab-broken-trust/)**

First-time visitors are offered a short **guided tour** (or start it anytime from the
TL;DR, or via `?tour=1`). State is deep-linkable via the query string, e.g.
`?seed=1&rels=4000&noise=0` reproduces a clean descent; raise `noise` past the toy's
ceiling to watch it stall. The **Copy link** button grabs the URL for the current state.

## What Can Go Wrong

- Leaking even a single bit of the per-signature masking randomness — for example through a side channel — turns each signature into an informative relation on a secret subkey, and the rejection-sampling independence that protects ML-DSA in the clean case no longer holds.
- Because a candidate subkey can be scored using only the leaked relations (the true key has zero score, no lattice reduction required), enough informative relations can make the secret findable. A finite zero establishes consistency with those records; the Challenge separately checks exact recovery.
- The recovery tolerates substantial noise on the leaked bits: the cited paper's preliminary ML-DSA-44/-87 experiments still succeed at ~45% noise, but require 2–6.5 million relations (and do not evaluate ML-DSA-65). An implementation that is only "mostly" constant-time or partially leaky is therefore not safe, but the 45% result must not be confused with the 5,000–35,000-relation noiseless result.
- Mistaking the toy engine's qualitative dynamics for real-scale cost: the in-browser run recovers a dimension-8 key the demo generated itself, not a real ML-DSA key, and the paper's relation counts and reduction factors are the load-bearing numbers.
- Treating one recovered subkey as the whole signing key: it supplies a strong hint and reduces the remaining lattice problem, but does not automatically reveal every ML-DSA secret component.
- [ElGhamrawy et al., ePrint 2026/2091 (September 22, 2026)](https://eprint.iacr.org/2026/2091) present a separate leakage-assisted ILWE analysis of ML-DSA signing with a noise-free signature-count estimate. It is not this lab's one-bit masking-randomness experiment, and its signature counts must not be substituted for this toy's relation count or the earlier paper's estimates. Both need leaked information; neither shows a generic break of ML-DSA from public signatures alone.

## Real-World Usage

- ML-DSA (FIPS 204) is the primary NIST post-quantum digital signature standard, intended for code signing, firmware updates, certificates, and protocol authentication.
- It is being integrated into TLS, PKI, and software-supply-chain trust as a post-quantum replacement for (or hybrid alongside) classical signatures like Ed25519 and RSA.
- The masking-randomness concern this demo illustrates is why deployed ML-DSA needs leakage-resistant implementation work, including high-order masked randomness generation and rejection sampling within a stated probing/composition model.

## How to Run Locally

```bash
git clone https://github.com/systemslibrarian/crypto-lab-broken-trust
cd crypto-lab-broken-trust
npm install
npm run dev
```

## Challenge: recover the toy subkey

The Challenge panel at the end of the page lets students write the attack in
Python and measure it in their browser.

- **What the program gets.** `oracle.info(None)` returns the public numbers of
  the toy model. `oracle.relations(None)` returns five byte strings with 5,000
  relations of 10 bytes: eight entries of a public vector `a` (each -1, 0 or 1),
  a threshold `tau` from -24 to 24 and one leaked bit, which is 1 exactly when
  `⟨a, s⟩ ≥ tau`. Negative numbers are bytes from 128 to 255 (255 is -1). Each
  method may be called once per game, and each game may take at most 4 seconds.
- **What it returns.** `def recover(oracle) -> bytes:` returns eight bytes, one
  per coefficient of the secret `s` (each from -2 to 2; -1 is 255, -2 is 254).
- **How a game is won.** Every game draws a new nonzero secret and 5,000 new
  noiseless relations from fresh random seeds. Only the exact secret wins. Any
  other allowed vector is a loss. A coefficient outside -2 to 2, the zero
  vector, a wrong length, a wrong call or more than 4 seconds ends the game as an
  error, which is never a win.
- **Predicted results.** A random guess wins about once in 390,624 games. The
  worked multi-tier search wins about 997 games in 1,000 (8,971 of 9,000 in a
  simulation). The same search with every leaked bit set to 1 wins only by
  chance. In this toy, checking all 390,624 vectors also works; a real ML-DSA
  subkey has 256 coefficients, far too many for that.
- **The kit.** The downloadable `python/` kit plays the same game on your own
  computer with the Python standard library only. It runs the student program in
  a separate process, as the page does, and decides every answer as the page
  does. See [`python/README.md`](python/README.md).

```bash
python3 python/run_game.py python/starters/recover.py
python3 python/run_game.py python/solutions/multitier_recover.py --trials 20
python3 -B -m unittest discover -s python/tests
```

## Build & Test

```bash
npm test        # the pinned toy invariants, paper-transcription guards and the Python kit's tests
npm run build   # production build into dist/
npm run preview # preview the production build
npm run test:a11y # production browser, claims and accessibility suite
```

`npm test` runs 55 Vitest checks and the 18 dependency-free Python-kit checks;
`npm run test:a11y` runs 44 production-browser checks. Requires Node 20+ and
Python 3.10+.

## Primary Sources

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Live multi-tier descent, Paper-scale results, Challenge.** Carsten Schubert, Niklas Julius Müller, Jean-Pierre Seifert and Marian Margraf, “Descent into Broken Trust: Uncovering ML-DSA Subkeys with Scarce Leakage and Local Optimization,” IACR Cryptology ePrint Archive, Report 2026/472, 2026. [Official source (no DOI)](https://eprint.iacr.org/2026/472). Live multi-tier descent: The candidate verifier and multi-tier local optimizer are the two mechanisms reconstructed by the toy descent. Paper-scale results: Tables 1–4 supply the parameter-set relation counts, reduction factors and preliminary noisy experiments displayed here. Challenge: The paper checks a candidate subkey using only the leaked relations, and finds the subkey with a multi-tier hill-climbing search that lowers a score. Your program does the same on a dimension-eight toy.
- **Mechanism explainer.** Vadim Lyubashevsky, “Fiat-Shamir with Aborts: Applications to Lattice and Factoring-Based Signatures,” Advances in Cryptology – ASIACRYPT 2009, Lecture Notes in Computer Science, 2009, pp. 598–616. [doi:10.1007/978-3-642-10366-7_35](https://doi.org/10.1007/978-3-642-10366-7_35). Mechanism explainer: The Fiat-Shamir with aborts design for lattice signatures, in which the signer aborts and retries instead of releasing a response that could reveal the secret: the rejection sampling that the explainer's first step names as ML-DSA's defense.
- **Mechanism explainer, Challenge.** Simon Damm, Nicolai Kraus, Alexander May, Julian Nowakowski and Jonas Thietke, “One Bit to Rule Them All – Imperfect Randomness Harms Lattice Signatures,” Lecture Notes in Computer Science, 2025, pp. 284–316. [doi:10.1007/978-3-031-91820-9_10](https://doi.org/10.1007/978-3-031-91820-9_10). Mechanism explainer: The filter-and-shift construction and subkey scope are the real attack boundary behind the simplified relation model. Challenge: This earlier attack uses one leaked bit per signature to recover one subkey, a part of the ML-DSA secret key. Recovering a subkey is not the same as recovering every part of the secret key.
- **Mechanism explainer.** Yuejun Liu, Yongbin Zhou, Shuo Sun, Tianyu Wang, Rui Zhang and Jingdian Ming, “On the Security of Lattice-Based Fiat-Shamir Signatures in the Presence of Randomness Leakage,” IEEE Transactions on Information Forensics and Security, 16, 2021, pp. 1868–1879. [doi:10.1109/tifs.2020.3045904](https://doi.org/10.1109/tifs.2020.3045904). Mechanism explainer: The randomness-leakage model explains how one masking bit can turn public signature data into a secret-dependent constraint.
- **Paper-scale results.** Simon Damm, Nicolai Kraus, Alexander May, Julian Nowakowski and Jonas Thietke, “One (Noisy) Bit to Rule Them All: Key Recovery from Randomness Leakage in ML-DSA,” Journal of Cryptology, 39(4), 2026, article 28. [doi:10.1007/s00145-026-09584-7](https://doi.org/10.1007/s00145-026-09584-7). Paper-scale results: In the same authors' later journal paper, the filter-and-shift attack also handles noisy leakage and still recovers the secret with 43% noise on the leaked bit, at 170 times the noise-free signature count; the source paper's 45% result shown here goes past that figure.
- **Paper-scale results.** Niklas Paskarbeit, Carsten Schubert, Marian Margraf and Jean-Pierre Seifert, “Statistical Inference from Noisy Randomness Leakage for ML-DSA Attacks,” IACR Cryptology ePrint Archive, Report 2026/1712, 2026. [Official source (no DOI)](https://eprint.iacr.org/2026/1712). Paper-scale results: The later posterior method estimates leakage error rates and weighs noisy observations under its stated statistical model.
- **Implications and countermeasures.** Zehua Qiao, Yuejun Liu, Yongbin Zhou, Jingdian Ming, Chengbin Jin and Huizhong Li, “Practical Public Template Attacks on CRYSTALS-Dilithium With Randomness Leakages,” IEEE Transactions on Information Forensics and Security, 18, 2023, pp. 1–14. [doi:10.1109/tifs.2022.3215913](https://doi.org/10.1109/tifs.2022.3215913). Implications and countermeasures: Puts the Liu et al. one-bit randomness leakage into practice with non-profiled power analysis on an Arm Cortex-M4, recovering the randomness bit from one power trace and then the private key of both unprotected and masked Dilithium.
- **Implications and countermeasures.** Jean-Sébastien Coron, François Gérard, Tancrède Lepoint, Matthias Trannoy and Rina Zeitoun, “Improved High-Order Masked Generation of Masking Vector and Rejection Sampling in Dilithium,” IACR Transactions on Cryptographic Hardware and Embedded Systems, 2024(4), 2024, pp. 335–354. [doi:10.46586/tches.v2024.i4.335-354](https://doi.org/10.46586/tches.v2024.i4.335-354). Implications and countermeasures: The high-order masked generation and rejection-sampling construction states a probing-model guarantee and its composition limits.

<!-- END GENERATED FURTHER READING -->

The list lives in `src/reading.json` and is written here and into the page by
`npm run reading:write`; `docs/doi-verification.json` holds one bibliographic
record per DOI.

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Dilithium Seal](https://systemslibrarian.github.io/crypto-lab-dilithium-seal/)
- [Dilithium Reject](https://systemslibrarian.github.io/crypto-lab-dilithium-reject/)
- [Lattice Fault](https://systemslibrarian.github.io/crypto-lab-lattice-fault/)
- [LWE Hints](https://systemslibrarian.github.io/crypto-lab-lwe-hints/)
- [Syndrome Drain](https://systemslibrarian.github.io/crypto-lab-syndrome-drain/)

<!-- END GENERATED RELATED DEMOS -->

## Part of the Crypto-Lab Suite

This is one of the **crypto-lab** demos — small, auditable, single-result
educational tools in a shared house style (Vite + TypeScript, a pure deterministic
`src/model.ts`, pinned tests, progressive-disclosure UI, dark default, honesty
badges). It is a sibling of `crypto-lab-lwe-hints`, `crypto-lab-syndrome-drain`,
and others in the suite.

---

*Part of the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
