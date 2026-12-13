"""Native mirror of Broken Trust's noiseless toy-subkey recovery game."""

import secrets

DIMENSION = 8
COEFFICIENT_BOUND = 2
SEARCH_BOUND = 3
MODULUS = 257
RELATION_COUNT = 5_000
TAU_RANGE = DIMENSION * SEARCH_BOUND
_MASK32 = 0xFFFFFFFF


class GameError(Exception):
    pass


class _Rng:
    def __init__(self, seed):
        self._state = seed & _MASK32

    def next(self):
        self._state = (self._state + 0x6D2B79F5) & _MASK32
        value = ((self._state ^ (self._state >> 15)) * (1 | self._state)) & _MASK32
        mixed = (((value ^ (value >> 7)) * (61 | value)) & _MASK32)
        value = ((value + mixed) & _MASK32) ^ value
        return ((value ^ (value >> 14)) & _MASK32) / 4294967296

    def integer(self, low, high):
        return low + int(self.next() * (high - low + 1))


def make_secret(seed):
    rng = _Rng(seed)
    secret = ()
    for _ in range(16):
        secret = tuple(rng.integer(-COEFFICIENT_BOUND, COEFFICIENT_BOUND) for _ in range(DIMENSION))
        if any(secret):
            return secret
    return secret


def predicted_bit(vector, coefficients, threshold):
    return int(sum(left * right for left, right in zip(vector, coefficients)) >= threshold)


def make_relations(secret, count, seed):
    rng = _Rng(seed)
    output = []
    for _ in range(count):
        coefficients = tuple(rng.integer(-1, 1) for _ in range(DIMENSION))
        threshold = rng.integer(-TAU_RANGE, TAU_RANGE)
        # The browser model draws the independent noise coin even when p = 0,
        # so advance the shared fixture stream here as well.
        rng.next()
        output.append({
            "a": coefficients,
            "tau": threshold,
            "bit": predicted_bit(secret, coefficients, threshold),
        })
    return tuple(output)


def pack_relations(relations):
    chunks = []
    for start in range(0, len(relations), 1_000):
        encoded = bytearray()
        for record in relations[start:start + 1_000]:
            encoded.extend(value & 0xFF for value in record["a"])
            encoded.append(record["tau"] & 0xFF)
            encoded.append(record["bit"])
        chunks.append(bytes(encoded))
    return tuple(chunks)


class RecoverGame:
    def __init__(self, instance_seed=None, relation_seed=None, relation_count=RELATION_COUNT):
        if instance_seed is None:
            instance_seed = secrets.randbits(32)
        if relation_seed is None:
            relation_seed = secrets.randbits(32)
        if type(instance_seed) is not int or type(relation_seed) is not int:
            raise GameError("seeds must be integers")
        if type(relation_count) is not int or relation_count < 1:
            raise GameError("relation_count must be a positive integer")
        self._secret = make_secret(instance_seed)
        self._relations = make_relations(self._secret, relation_count, relation_seed)
        self._relation_count = relation_count
        self._info_calls = 0
        self._relation_calls = 0
        self._failure = None
        self._closed = False

    def _check(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError("this game has ended")

    def _fail(self, message):
        self._failure = GameError(message)
        raise self._failure

    def info(self, argument):
        self._check()
        if argument is not None:
            self._fail("call info(None)")
        self._info_calls += 1
        if self._info_calls > 1:
            self._fail("info may be called once")
        return {
            "dimension": DIMENSION,
            "coefficient_bound": COEFFICIENT_BOUND,
            "search_bound": SEARCH_BOUND,
            "modulus": MODULUS,
            "relation_count": self._relation_count,
            "record_width": 10,
            "chunk_count": (self._relation_count + 999) // 1_000,
            "noise_probability": 0,
        }

    def relations(self, argument):
        self._check()
        if argument is not None:
            self._fail("call relations(None)")
        self._relation_calls += 1
        if self._relation_calls > 1:
            self._fail("relations may be called once")
        return tuple(bytes(chunk) for chunk in pack_relations(self._relations))

    def finish(self, answer):
        self._check()
        if type(answer) is not bytes:
            self._fail("recover(oracle) must return bytes")
        if len(answer) != DIMENSION:
            self._fail(f"recover(oracle) must return exactly {DIMENSION} bytes")
        candidate = tuple(value if value < 128 else value - 256 for value in answer)
        if any(value < -COEFFICIENT_BOUND or value > COEFFICIENT_BOUND for value in candidate):
            self._fail(f"every recovered coefficient must be in [-{COEFFICIENT_BOUND}, {COEFFICIENT_BOUND}]")
        if not any(candidate):
            self._fail("the recovered vector must be nonzero")
        self._closed = True
        return candidate == self._secret


def create_game(instance_seed=None, relation_seed=None, relation_count=RELATION_COUNT):
    return RecoverGame(instance_seed, relation_seed, relation_count)
