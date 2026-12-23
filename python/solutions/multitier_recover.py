def _score(candidate, rows):
    """The violation score: how many relations disagree with this candidate vector."""
    c0, c1, c2, c3, c4, c5, c6, c7 = candidate
    violations = 0
    for a0, a1, a2, a3, a4, a5, a6, a7, threshold, observed in rows:
        predicted = (a0*c0 + a1*c1 + a2*c2 + a3*c3 + a4*c4 + a5*c5 + a6*c6 + a7*c7) >= threshold
        violations += predicted != observed
    return violations


def recover(oracle) -> bytes:
    model = oracle.info(None)
    chunks = oracle.relations(None)

    # Decode every 10-byte relation: a[0..7] and tau are signed bytes (255 is -1),
    # the last byte is the leaked bit.
    signed = lambda value: value if value < 128 else value - 256
    rows = []
    for chunk in chunks:
        for offset in range(0, len(chunk), model["record_width"]):
            rows.append(tuple(signed(value) for value in chunk[offset:offset + 9]) + (chunk[offset + 9],))

    # The secret scores 0. Start at the zero vector and roll downhill.
    candidate = [0] * model["dimension"]
    best_score = _score(candidate, rows)

    # Multi-tier search: steps of 4 cross the box quickly, steps of 2 and 1 refine.
    # Each tier repeats until a full sweep finds no better vector, because a change
    # in a later coordinate can make a change in an earlier one useful again.
    for step in (4, 2, 1):
        improved = True
        while improved:
            improved = False
            for index in range(model["dimension"]):
                original = candidate[index]
                for direction in (1, -1):
                    moved = max(-model["search_bound"], min(model["search_bound"], original + direction * step))
                    if moved == candidate[index]:
                        continue
                    previous = candidate[index]
                    candidate[index] = moved
                    value = _score(candidate, rows)
                    if value < best_score:      # keep a change only if it breaks fewer relations
                        best_score = value
                        improved = True
                        if value == 0:          # no relation is broken: this is s
                            return bytes([coefficient & 0xFF for coefficient in candidate])
                    else:
                        candidate[index] = previous

    # Rarely the search stops above score 0. Return the best vector, kept inside -2 .. 2.
    candidate = [max(-model["coefficient_bound"], min(model["coefficient_bound"], coefficient)) for coefficient in candidate]
    return bytes([coefficient & 0xFF for coefficient in candidate])
