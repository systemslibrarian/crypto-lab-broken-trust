def _score(candidate, rows):
    c0, c1, c2, c3, c4, c5, c6, c7 = candidate
    violations = 0
    for a0, a1, a2, a3, a4, a5, a6, a7, threshold, observed in rows:
        predicted = (a0*c0 + a1*c1 + a2*c2 + a3*c3 + a4*c4 + a5*c5 + a6*c6 + a7*c7) >= threshold
        violations += predicted != observed
    return violations


def recover(oracle) -> bytes:
    model = oracle.info(None)
    chunks = oracle.relations(None)
    signed = lambda value: value if value < 128 else value - 256
    rows = []
    for chunk in chunks:
        for offset in range(0, len(chunk), model["record_width"]):
            rows.append(tuple(signed(value) for value in chunk[offset:offset + 9]) + (chunk[offset + 9],))
    candidate = [0] * model["dimension"]
    best_score = _score(candidate, rows)

    # Coordinate descent over the public bounded box. Repeating each tier lets
    # improvements in later coordinates reopen improvements in earlier ones.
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
                    if value < best_score:
                        best_score = value
                        improved = True
                        if value == 0:
                            return bytes([coefficient & 0xFF for coefficient in candidate])
                    else:
                        candidate[index] = previous

    candidate = [max(-model["coefficient_bound"], min(model["coefficient_bound"], coefficient)) for coefficient in candidate]
    return bytes([coefficient & 0xFF for coefficient in candidate])
