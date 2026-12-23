def recover(oracle) -> bytes:
    model = oracle.info(None)        # public numbers: dimension 8, coefficients from -2 to 2, ...
    chunks = oracle.relations(None)  # five byte strings; every 10 bytes are one relation
    print(model)
    print("first relation:", list(chunks[0][:10]))
    # One relation is a[0] ... a[7], tau, bit. A byte from 128 to 255 is a negative
    # number: value - 256 (so 255 is -1). The leaked bit is 1 exactly when
    # a[0]*s[0] + ... + a[7]*s[7] >= tau for the secret vector s.
    # TODO: decode the relations and find the vector s that agrees with all of them.
    guess = [1, 0, 0, 0, 0, 0, 0, 0]  # a fixed guess: it wins about once in 390,624 games
    return bytes([c & 0xFF for c in guess])  # c & 0xFF turns -1 into 255 and -2 into 254
