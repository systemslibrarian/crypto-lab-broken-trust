"""Tests of the take-home kit: the same game, rules, refusals and results as the page.

Run them with:  python3 -m unittest discover -s tests
"""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import oracle as lab  # noqa: E402
import run_game  # noqa: E402
from oracle import GameError, create_game, make_relations, make_secret  # noqa: E402

FIXTURE = json.loads((ROOT / "fixtures" / "recovery-vectors.json").read_text(encoding="utf-8"))
SECRET = bytes(value & 0xFF for value in FIXTURE["secret"])
SOLUTION = (ROOT / "solutions" / "multitier_recover.py").read_text(encoding="utf-8")
STARTER = (ROOT / "starters" / "recover.py").read_text(encoding="utf-8")
# The solution with its key idea removed: every leaked bit is replaced by 1 before scoring.
CONTROL = SOLUTION.replace(
    "rows.append(tuple(signed(value) for value in chunk[offset:offset + 9]) + (chunk[offset + 9],))",
    "rows.append(tuple(signed(value) for value in chunk[offset:offset + 9]) + (1,))",
)


def fixture_game():
    return create_game(instance_seed=FIXTURE["instance_seed"], relation_seed=FIXTURE["relation_seed"])


def play(source, game, time_limit=run_game.TIME_LIMIT):
    with run_game.Runner(source, time_limit) as runner:
        return runner.play(game)


def stopped(source, game, time_limit=run_game.TIME_LIMIT):
    try:
        play(source, game, time_limit)
    except run_game.GameStopped as stop:
        return str(stop)
    raise AssertionError("the game should have stopped")


def program(body):
    return "def recover(oracle) -> bytes:\n" + "".join(f"    {line}\n" for line in body.splitlines())


def answer(values):
    return program(f"oracle.relations(None)\nreturn {values}")


class Game(unittest.TestCase):
    def test_fixture_matches_the_independent_python_model(self):
        secret = make_secret(FIXTURE["instance_seed"])
        self.assertEqual(list(secret), FIXTURE["secret"])
        records = make_relations(secret, len(FIXTURE["relations"]), FIXTURE["relation_seed"])
        normalized = [{"a": list(record["a"]), "tau": record["tau"], "bit": record["bit"]} for record in records]
        self.assertEqual(normalized, FIXTURE["relations"])

    def test_info_and_relations_disclose_only_the_public_model(self):
        game = fixture_game()
        self.assertEqual(game.info(None), {
            "dimension": 8, "coefficient_bound": 2, "search_bound": 3, "modulus": 257,
            "relation_count": 5_000, "record_width": 10, "chunk_count": 5, "noise_probability": 0,
        })
        chunks = game.relations(None)
        self.assertEqual([len(chunk) for chunk in chunks], [10_000] * 5)
        signed = lambda value: value if value < 128 else value - 256
        first = [{"a": [signed(v) for v in chunks[0][o:o + 8]], "tau": signed(chunks[0][o + 8]), "bit": chunks[0][o + 9]}
                 for o in range(0, 10 * len(FIXTURE["relations"]), 10)]
        self.assertEqual(first, FIXTURE["relations"])

    def test_public_model_and_budget_are_explicit(self):
        game = create_game(instance_seed=FIXTURE["instance_seed"], relation_seed=FIXTURE["relation_seed"], relation_count=24)
        model = game.info(None)
        self.assertEqual(model["relation_count"], 24)
        self.assertEqual(model["record_width"], 10)
        self.assertEqual(model["chunk_count"], 1)
        chunks = game.relations(None)
        self.assertEqual(len(chunks), 1)
        self.assertEqual(len(chunks[0]), 240)
        with self.assertRaisesRegex(GameError, "Over budget"):
            game.relations(None)

    def test_wrong_vector_loses_and_random_baseline_is_exact(self):
        game = fixture_game()
        game.relations(None)
        self.assertFalse(game.finish(bytes([0, 2, 1, 255, 255, 1, 1, 255])).won)
        self.assertEqual(1 / 390_624, 1 / (5 ** 8 - 1))

    def test_return_schema_and_sticky_errors_fail_closed(self):
        for raw in (152, bytearray(8), b"", bytes([3, 0, 0, 0, 0, 0, 0, 0]), bytes(8)):
            game = fixture_game()
            with self.assertRaises(GameError):
                game.finish(raw)
            with self.assertRaises(GameError):
                game.info(None)

    def test_every_game_is_fresh_and_drawn_by_the_secrets_module(self):
        with mock.patch.object(lab.secrets, "randbits", side_effect=[11, 22, 33, 44]) as draw:
            one, two = create_game(), create_game()
        self.assertEqual(draw.call_count, 4)
        self.assertTrue(all(call.args == (32,) for call in draw.call_args_list))
        self.assertEqual(one._secret, make_secret(11))
        self.assertEqual(two._secret, make_secret(33))
        self.assertNotEqual(create_game().relations(None), create_game().relations(None))

    def test_each_win_condition(self):
        self.assertTrue(fixture_game().finish(SECRET).won)
        self.assertTrue(fixture_game().finish(list(SECRET)).won)
        self.assertTrue(fixture_game().finish([float(value) for value in SECRET]).won)
        for index in range(8):
            wrong = bytearray(SECRET)
            wrong[index] = 0 if wrong[index] else 1
            result = fixture_game().finish(bytes(wrong))
            self.assertFalse(result.won)
            self.assertEqual(result.title, "Candidate subkey rejected")
            self.assertEqual(result.detail, "Your vector is not the secret toy subkey of this game. Only an exact match wins.")
        won = fixture_game().finish(SECRET)
        self.assertEqual(won.title, "Toy subkey recovered")
        self.assertEqual(won.detail, "Your eight coefficients are exactly the secret toy subkey of this game.")

    def test_refusals_in_the_page_order(self):
        cases = [
            ("not bytes", "recover(oracle) must be a byte array (Uint8Array or array of numbers 0–255), but it is string."),
            (152, "but it is number."),
            ({"s": SECRET}, "but it is object."),
            ([300] * 9, "recover(oracle): byte 0 is not a whole number from 0 to 255."),
            ([1, -1, 0, 0, 0, 0, 0, 0], "recover(oracle): byte 1 is not a whole number from 0 to 255."),
            ([True] + [0] * 7, "recover(oracle): byte 0 is not a whole number from 0 to 255."),
            ([1.5] + [0] * 7, "recover(oracle): byte 0 is not a whole number from 0 to 255."),
            (bytes(9), "Wrong length: recover(oracle) must be exactly 8 bytes, but you sent 9."),
            (SECRET[:7], "Wrong length: recover(oracle) must be exactly 8 bytes, but you sent 7."),
            (bytes([3, 0, 0, 0, 0, 0, 0, 0]), "Every recovered coefficient must be in [-2, 2]: each byte must be 0, 1, 2, 254 (-2) or 255 (-1), but byte 0 is 3."),
            (bytes([0, 0, 0, 0, 0, 0, 0, 253]), "but byte 7 is 253."),
            (bytes(8), "The recovered vector must be nonzero: the secret toy subkey is never all zeros."),
        ]
        for raw, message in cases:
            game = fixture_game()
            with self.assertRaises(GameError) as caught:
                game.finish(raw)
            self.assertIn(message, str(caught.exception), raw)
            with self.assertRaisesRegex(GameError, "This game has ended"):
                game.info(None)

    def test_oracle_limits_and_arguments(self):
        cases = [
            (lambda g: (g.info(None), g.info(None)), "This game allows at most 1 calls to its public helper oracles."),
            (lambda g: g.info(1), "Call info(None)."),
            (lambda g: g.info([]), "Call info(None)."),
            (lambda g: (g.relations(None), g.relations(None)), "Over budget: this game allows 1 oracle call, and your program made call number 2 (oracle.relations)."),
            (lambda g: g.relations(0), "Call relations(None)."),
            (lambda g: (g.relations(None), g.relations(1)), "Over budget"),
        ]
        for act, message in cases:
            game = fixture_game()
            with self.assertRaises(GameError) as caught:
                act(game)
            self.assertIn(message, str(caught.exception))
            with self.assertRaisesRegex(GameError, "This game has ended"):
                game.finish(SECRET)


class Runner(unittest.TestCase):
    def test_solution_control_and_starter(self):
        self.assertTrue(play(SOLUTION, fixture_game()).won)
        with run_game.Runner(SOLUTION) as runner:
            self.assertTrue(all(runner.play(create_game(instance_seed=1000 + i, relation_seed=9000 + i)).won for i in range(20)))
        self.assertNotEqual(CONTROL, SOLUTION)
        with run_game.Runner(CONTROL) as runner:
            self.assertFalse(any(runner.play(create_game(instance_seed=1000 + i, relation_seed=9000 + i)).won for i in range(3)))
        self.assertIn("# TODO", STARTER)
        result = play(STARTER, fixture_game())
        self.assertFalse(result.won)

    def test_the_program_gets_only_info_and_relations(self):
        for body, message in [
            ("return oracle._secret", "The oracle has no method '_secret'. This game offers: info, relations."),
            ("return oracle.finish(bytes(8))", "The oracle has no method 'finish'. This game offers: info, relations."),
            ("oracle._secret = (1,) * 8\nreturn bytes(8)", "The oracle is read-only."),
        ]:
            self.assertTrue(stopped(program(body), fixture_game()).endswith(message), body)

    def test_the_game_is_not_in_the_program_process(self):
        search = (
            "import gc, sys\n"
            "for value in gc.get_objects():\n"
            "    if type(value).__name__ == 'RecoverGame':\n"
            "        return bytes(v & 255 for v in value._secret)\n"
            "    if isinstance(value, dict) and isinstance(value.get('_secret'), tuple) and isinstance(value.get('_relations'), tuple):\n"
            "        return bytes(v & 255 for v in value['_secret'])\n"
            "frame = sys._getframe()\n"
            "while frame is not None:\n"
            "    for v in frame.f_locals.values():\n"
            "        if type(v).__name__ == 'RecoverGame':\n"
            "            return bytes(x & 255 for x in v._secret)\n"
            "    frame = frame.f_back\n"
            "oracle.relations(None)\n"
            "return bytes([1, 0, 0, 0, 0, 0, 0, 0])"
        )
        self.assertFalse(play(program(search), fixture_game()).won)
        # The same search finds a game made in its own process, so the test can see one.
        namespace = {}
        exec(program(search), namespace)
        keep = fixture_game()
        self.assertEqual(namespace["recover"](None), SECRET)
        self.assertTrue(keep.finish(SECRET).won)

    def test_page_conversions(self):
        for form in ("bytes({})", "bytearray({})", "memoryview(bytes({}))", "list({})", "tuple({})"):
            self.assertTrue(play(answer(form.format(list(SECRET))), fixture_game()).won, form)
        self.assertTrue(play(answer(str([float(v) for v in SECRET])), fixture_game()).won)
        # Python's own bytes() works in the kit, as on the page.
        self.assertFalse(play(answer("bytes(v for v in [1, 0, 0, 0, 0, 0, 0, 0])"), fixture_game()).won)
        subclass = "class B(bytes):\n    def __eq__(self, other):\n        return True\n    __hash__ = bytes.__hash__\noracle.relations(None)\nreturn B([1, 0, 0, 0, 0, 0, 0, 0])"
        self.assertFalse(play(program(subclass), fixture_game()).won)

    def test_refusals_end_the_game_even_when_caught(self):
        # Each program returns the fixture game's real secret, so it would win if a caught
        # refusal did not end the game.
        win = f"return {SECRET!r}"

        def caught(call, before=""):
            return program(f"{before}try:\n    {call}\nexcept Exception:\n    pass\n{win}")

        self.assertTrue(play(program(f"oracle.info(None)\noracle.relations(None)\n{win}"), fixture_game()).won)
        cases = [
            (caught("oracle.info(1)"), "Call info(None)."),
            (caught("oracle.info()"), "Call info(None)."),
            (caught("oracle.relations(None, None)"), "Call relations(None)."),
            (caught("oracle.info(2 ** 60)"), "is too large to send"),
            (caught("oracle.info(None)", "oracle.info(None)\n"), "This game allows at most 1 calls to its public helper oracles."),
            (caught("oracle.relations(None)", "oracle.relations(None)\n"), "Over budget"),
            (answer("'not bytes'"), "must be a byte array"),
            (answer("[1, -1, 0, 0, 0, 0, 0, 0]"), "byte 1 is not a whole number from 0 to 255."),
            (answer("bytes(9)"), "Wrong length: recover(oracle) must be exactly 8 bytes, but you sent 9."),
            (answer("bytes([3, 0, 0, 0, 0, 0, 0, 0])"), "must be in [-2, 2]"),
            (answer("bytes(8)"), "must be nonzero"),
            (answer("bytes(20000)"), "Wire byte array exceeds the length limit."),
            (answer("[0] * 5000"), "Wire array exceeds the length limit."),
            (program("oracle.relations(None)"), "finished without returning anything"),
            (program("raise ValueError('student test failure')"), "Line 2: ValueError: student test failure"),
            (program("raise SystemExit(0)"), "SystemExit"),
        ]
        for source, message in cases:
            self.assertIn(message, stopped(source, fixture_game()), source)

    def test_async_programs_must_await(self):
        awaited = "async def recover(oracle) -> bytes:\n    await oracle.relations(None)\n    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n"
        self.assertFalse(play(awaited, fixture_game()).won)
        forgot = "async def recover(oracle) -> bytes:\n    oracle.relations(None)\n    return bytes([1, 0, 0, 0, 0, 0, 0, 0])\n"
        self.assertIn("Await every oracle call", stopped(forgot, fixture_game()))

    def test_time_limit(self):
        self.assertIn("exceeded its 500 ms time limit", stopped(program("while True:\n    pass"), fixture_game(), time_limit=0.5))

    def test_summary(self):
        results = [lab.Result(True, "Toy subkey recovered", ""), lab.Result(False, "Candidate subkey rejected", "")]
        lines = run_game.summary(results)
        self.assertEqual(lines[0], "1/2 toy subkeys recovered, success rate 50.00%")
        self.assertTrue(lines[1].startswith("Wilson 95% interval for the success rate: "))

    def test_run_game_as_a_command(self):
        def command(*arguments):
            return subprocess.run(
                [sys.executable, str(ROOT / "run_game.py"), *arguments],
                capture_output=True, text=True, cwd=tempfile.gettempdir(), timeout=120,
                env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"},
            )

        result = command(str(ROOT / "solutions" / "multitier_recover.py"), "--trials", "4")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("4/4 toy subkeys recovered, success rate 100.00%", result.stdout)
        starter = command(str(ROOT / "starters" / "recover.py"), "--trials", "3")
        self.assertEqual(starter.returncode, 0, starter.stderr)
        self.assertIn("0/3 toy subkeys recovered", starter.stdout)
        self.assertIn("first relation:", starter.stderr)
        broken = Path(tempfile.mkdtemp()) / "broken.py"
        broken.write_text(answer("bytes(8)"), encoding="utf-8")
        failed = command(str(broken), "--trials", "3")
        self.assertEqual(failed.returncode, 1)
        self.assertIn("game 1 stopped: The recovered vector must be nonzero", failed.stdout)
        refused = command(str(ROOT / "starters" / "recover.py"), "--trials", "0")
        self.assertNotEqual(refused.returncode, 0)


if __name__ == "__main__":
    unittest.main()
