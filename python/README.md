# Broken Trust Python Challenge kit

Write `def recover(oracle) -> bytes:` and return exactly eight bytes. Each byte
encodes one signed toy-subkey coefficient in two's-complement order; allowed
values are -2 through 2. The game exposes:

- `oracle.info(None)`, once, with the public dimension, bounds, modulus,
  relation count and zero-noise setting;
- `oracle.relations(None)`, once, with five bounded byte chunks containing 5,000
  public records. Every ten bytes encode eight signed ternary `a` coefficients,
  signed threshold `tau`, then leaked `bit`, all in two's-complement order.

Every trial samples a fresh nonzero toy secret and fresh noiseless relations.
Only exact equality with the hidden eight-coefficient vector wins. A uniformly
random nonzero vector from the allowed space succeeds with probability
1/390,624. This is a dimension-eight teaching model, not an attack on a normal
ML-DSA implementation.

The browser and kit also place `hex`, `bytes`, `xor`, `blocks`, `concat`,
`equal`, and `complement` in student scope. Their implementations are in
`labkit/helpers.py`.

Run the dependency-free kit with the Python standard library:

```bash
python3 run_game.py solutions/multitier_recover.py --trials 20
python3 -m unittest discover -s tests -v
```
