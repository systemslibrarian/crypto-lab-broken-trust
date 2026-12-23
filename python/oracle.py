"""The Broken Trust Challenge game, for your own computer.

This is the page's game written again in plain Python: a new secret toy subkey and
5,000 new noiseless relations in every game, the same two oracle methods, the same
limits, the same order of checks and the same messages. It is for this classroom
game only: a dimension-eight toy, not ML-DSA.
"""

import secrets
from dataclasses import dataclass

EXERCISES = ("noiseless-toy-subkey",)

DIMENSION = 8
COEFFICIENT_BOUND = 2
SEARCH_BOUND = 3
MODULUS = 257
RELATION_COUNT = 5_000
RECORD_WIDTH = 10
RECORDS_PER_CHUNK = 1_000
TAU_RANGE = DIMENSION * SEARCH_BOUND
BUDGET = 1          # calls to relations in one game
PUBLIC_LIMIT = 1    # calls to info in one game
METHODS = ("info", "relations")
WHERE = "recover(oracle)"
_MASK32 = 0xFFFFFFFF


class GameError(Exception):
    """A broken rule. The game ends as an error, which is never a win or a loss."""


@dataclass(frozen=True)
class Result:
    won: bool
    title: str
    detail: str


class _Rng:
    """The lab's seeded generator (mulberry32), written again from its definition."""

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
    for start in range(0, len(relations), RECORDS_PER_CHUNK):
        encoded = bytearray()
        for record in relations[start:start + RECORDS_PER_CHUNK]:
            encoded.extend(value & 0xFF for value in record["a"])
            encoded.append(record["tau"] & 0xFF)
            encoded.append(record["bit"])
        chunks.append(bytes(encoded))
    return chunks


def _js_type(value):
    """The JavaScript name of what the page receives for this Python value."""
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, (int, float)):
        return "number"
    if isinstance(value, str):
        return "string"
    return "object"


def read_answer(raw):
    """The page's readBytes(raw, 'recover(oracle)', { exact: 8 }), in the same order."""
    if not isinstance(raw, (bytes, list)):
        raise GameError(f"{WHERE} must be a byte array (Uint8Array or array of numbers 0–255), but it is {_js_type(raw)}.")
    values = []
    for index, item in enumerate(raw):
        whole = isinstance(item, int) and not isinstance(item, bool)
        if isinstance(item, float) and item.is_integer():
            whole, item = True, int(item)
        if not whole or not 0 <= item <= 255:
            raise GameError(f"{WHERE}: byte {index} is not a whole number from 0 to 255.")
        values.append(item)
    if len(values) != DIMENSION:
        raise GameError(f"Wrong length: {WHERE} must be exactly {DIMENSION} bytes, but you sent {len(values)}.")
    return bytes(values)


def decode_candidate(answer):
    candidate = tuple(value if value < 128 else value - 256 for value in answer)
    outside = [index for index, value in enumerate(candidate) if not -COEFFICIENT_BOUND <= value <= COEFFICIENT_BOUND]
    if outside:
        raise GameError(
            f"Every recovered coefficient must be in [-{COEFFICIENT_BOUND}, {COEFFICIENT_BOUND}]: "
            f"each byte must be 0, 1, 2, 254 (-2) or 255 (-1), but byte {outside[0]} is {answer[outside[0]]}."
        )
    if not any(candidate):
        raise GameError("The recovered vector must be nonzero: the secret toy subkey is never all zeros.")
    return candidate


class RecoverGame:
    """One game. Your program never holds this object: run_game.py keeps it in its own process."""

    methods = METHODS

    def __init__(self, instance_seed=None, relation_seed=None, relation_count=RELATION_COUNT):
        if instance_seed is None:
            instance_seed = secrets.randbits(32)
        if relation_seed is None:
            relation_seed = secrets.randbits(32)
        if type(instance_seed) is not int or type(relation_seed) is not int:
            raise TypeError("seeds must be integers")
        if type(relation_count) is not int or relation_count < 1:
            raise TypeError("relation_count must be a positive integer")
        self._secret = make_secret(instance_seed)
        self._relations = make_relations(self._secret, relation_count, relation_seed)
        self._relation_count = relation_count
        self._counted = 0
        self._public = 0
        self._ended = False

    def _open(self):
        if self._ended:
            raise GameError("This game has ended. Start a fresh game.")

    def _fail(self, message):
        self._ended = True
        raise GameError(message)

    def info(self, argument):
        """The public numbers of the toy model. Call info(None), at most once."""
        self._open()
        self._public += 1
        if self._public > PUBLIC_LIMIT:
            self._fail(f"This game allows at most {PUBLIC_LIMIT} calls to its public helper oracles.")
        if argument is not None:
            self._fail("Call info(None).")
        return {
            "dimension": DIMENSION,
            "coefficient_bound": COEFFICIENT_BOUND,
            "search_bound": SEARCH_BOUND,
            "modulus": MODULUS,
            "relation_count": self._relation_count,
            "record_width": RECORD_WIDTH,
            "chunk_count": (self._relation_count + RECORDS_PER_CHUNK - 1) // RECORDS_PER_CHUNK,
            "noise_probability": 0,
        }

    def relations(self, argument):
        """The relations as byte strings of 10-byte records. Call relations(None), at most once."""
        self._open()
        self._counted += 1
        if self._counted > BUDGET:
            self._fail(
                f"Over budget: this game allows {BUDGET} oracle call, and your program made call number "
                f"{self._counted} (oracle.relations). The game ends as an error, never a win."
            )
        if argument is not None:
            self._fail("Call relations(None).")
        return pack_relations(self._relations)

    def finish(self, raw):
        """Check the answer as the page does: format first, then range, then the exact secret."""
        self._open()
        try:
            candidate = decode_candidate(read_answer(raw))
        except GameError:
            self._ended = True
            raise
        self._ended = True
        if candidate == self._secret:
            return Result(True, "Toy subkey recovered",
                          "Your eight coefficients are exactly the secret toy subkey of this game.")
        return Result(False, "Candidate subkey rejected",
                      "Your vector is not the secret toy subkey of this game. Only an exact match wins.")


def create_game(exercise=EXERCISES[0], instance_seed=None, relation_seed=None, relation_count=RELATION_COUNT):
    if exercise not in EXERCISES:
        raise ValueError(f"unknown exercise {exercise!r}; choose one of {', '.join(EXERCISES)}")
    return RecoverGame(instance_seed, relation_seed, relation_count)
