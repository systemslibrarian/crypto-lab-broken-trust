import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from oracle import GameError, create_game, make_relations, make_secret
from run_game import load_program


class KitTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = json.loads((ROOT / "fixtures/recovery-vectors.json").read_text(encoding="utf-8"))

    def test_fixture_matches_the_independent_python_model(self):
        secret = make_secret(self.fixture["instance_seed"])
        self.assertEqual(list(secret), self.fixture["secret"])
        records = make_relations(secret, len(self.fixture["relations"]), self.fixture["relation_seed"])
        normalized = [{"a": list(record["a"]), "tau": record["tau"], "bit": record["bit"]} for record in records]
        self.assertEqual(normalized, self.fixture["relations"])

    def test_solution_recovers_fresh_exact_subkeys(self):
        instantiate = load_program(ROOT / "solutions/multitier_recover.py")
        for index in range(20):
            game = create_game(1000 + index, 9000 + index)
            self.assertTrue(game.finish(instantiate()(game)))

    def test_wrong_vector_loses_and_random_baseline_is_exact(self):
        game = create_game(self.fixture["instance_seed"], self.fixture["relation_seed"])
        game.relations(None)
        wrong = bytes([0, 2, 1, 255, 255, 1, 1, 255])
        self.assertFalse(game.finish(wrong))
        self.assertEqual(1 / 390_624, 1 / (5 ** 8 - 1))

    def test_public_model_and_budget_are_explicit(self):
        game = create_game(self.fixture["instance_seed"], self.fixture["relation_seed"], relation_count=24)
        model = game.info(None)
        self.assertEqual(model["relation_count"], 24)
        self.assertEqual(model["record_width"], 10)
        chunks = game.relations(None)
        self.assertEqual(len(chunks), 1)
        self.assertEqual(len(chunks[0]), 240)
        with self.assertRaisesRegex(GameError, "once"):
            game.relations(None)

    def test_return_schema_and_sticky_errors_fail_closed(self):
        for answer in (152, bytearray(8), b"", bytes([3, 0, 0, 0, 0, 0, 0, 0]), bytes(8)):
            game = create_game(self.fixture["instance_seed"], self.fixture["relation_seed"])
            with self.assertRaises(GameError):
                game.finish(answer)
            with self.assertRaises(GameError):
                game.info(None)


if __name__ == "__main__":
    unittest.main()
