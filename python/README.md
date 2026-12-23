# Broken Trust Python Challenge kit

The same game as the Challenge on the page, on your own computer. You need
Python 3.10 or newer and nothing else.

## Start here

```bash
python3 run_game.py starters/recover.py              # runs, and wins only by chance
python3 run_game.py solutions/multitier_recover.py --trials 20
python3 -m unittest discover -s tests                # the kit's own tests
```

Copy `starters/recover.py`, write your attack in it, and run it with
`run_game.py`. With 20 games or fewer, every game is printed.

## The exercise: Recover the toy subkey

The secret is a toy subkey `s`: eight whole numbers, each from -2 to 2, not all
zero. Each relation has a public vector `a` with eight entries -1, 0 or 1, a
public threshold `tau` from -24 to 24, and one leaked bit:

    bit = 1 exactly when a[0]*s[0] + a[1]*s[1] + ... + a[7]*s[7] >= tau

In this game no bit is flipped (no noise). Every game draws a new secret and
5,000 new relations.

Write `def recover(oracle) -> bytes:`. The oracle has two methods:

- `oracle.info(None)` returns the public numbers: `dimension` 8,
  `coefficient_bound` 2, `search_bound` 3, `modulus` 257, `relation_count`
  5000, `record_width` 10, `chunk_count` 5 and `noise_probability` 0.
- `oracle.relations(None)` returns a list of five byte strings of 10,000 bytes.
  Every 10 bytes are one relation: `a[0]` to `a[7]`, then `tau`, then `bit`. A
  byte from 128 to 255 stands for a negative number: value - 256, so 255 is -1.

Call each method at most once in a game.

## How to win

Return exactly eight bytes, one for each coefficient of `s`, in order. A
coefficient from -2 to 2 is sent as one byte: 0, 1 and 2 stay as they are, -1
is 255 and -2 is 254 (`c & 0xFF` does this). A list of eight numbers from 0 to
255 is accepted too, as on the page.

- Your eight coefficients are exactly `s`: a win.
- Any other allowed vector: a loss. A random guess wins about once in 390,624
  games, because there are 390,624 allowed nonzero vectors.

These end the game as an error, which stops the batch and is never counted as
a win or a loss:

- a call with any argument other than `None`, a second `info` call, or a second
  `relations` call (also when your program catches the error);
- an answer that is not bytes, a byte value outside 0 to 255, or a length other
  than 8;
- a coefficient outside -2 to 2, or the zero vector;
- an exception in your program, or more than 4 seconds for one game.

The worked solution wins about 997 games in 1,000. Without the leaked bits (if
you set every bit to 1 before scoring) the same search wins only by chance.

## What is in the kit

- `run_game.py` plays fresh games and prints the success rate with a Wilson 95%
  interval. As on the page, your program runs in a separate Python process and
  gets an `oracle` with `info` and `relations` and nothing else: the secret
  stays in the other process.
- `oracle.py` is the game itself, written again in plain Python.
- `starters/recover.py` is where you start. `solutions/multitier_recover.py` is
  the worked solution: multi-tier local search on the violation score.
- `fixtures/recovery-vectors.json` has a known secret and its first 24
  relations. Use it to test your decoder and your score: the secret scores 0.
- `labkit/helpers.py` holds the helpers that are already in scope on the page
  and here: `hex`, `xor`, `blocks`, `concat`, `equal`, `complement` and `fill`.
  Python's own `bytes` works as usual.
- `tests/test_kit.py` checks that the kit decides every answer as the page does.

This is a dimension-eight teaching model, not an attack on real ML-DSA.
