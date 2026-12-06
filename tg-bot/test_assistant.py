"""Testy logiki asystenta bez sieci: python -m unittest -v"""
import asyncio
import copy
import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from assistant import Assistant, ReservationStore, load_knowledge, validate_reservation

ROOT = Path(__file__).parent
NOW = dt.datetime(2026, 12, 5, 14, 0)  # sobota


def text(t):
    return SimpleNamespace(type="text", text=t)


def tool_use(data, id_="tu_1"):
    return SimpleNamespace(type="tool_use", id=id_, name="zapisz_rezerwacje", input=data)


class FakeClient:
    """Udaje client.beta.messages.create i zapamiętuje, co wysłano."""

    def __init__(self, responses):
        self.responses = list(responses)
        self.sent = []
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self.create))

    async def create(self, **kwargs):
        self.sent.append(copy.deepcopy(kwargs))
        content, stop = self.responses.pop(0)
        return SimpleNamespace(content=content, stop_reason=stop)


GOOD = {"imie": "Anna", "telefon": "+48 600 111 222", "data": "2026-12-11",
        "godzina": "19:00", "osoby": 4, "uwagi": ""}


class ValidationTests(unittest.TestCase):
    def test_accepts_valid_and_normalizes_phone(self):
        r, err = validate_reservation(GOOD, NOW)
        self.assertEqual(err, "")
        self.assertEqual(r.telefon, "600111222")

    def test_rejects_big_group(self):
        _, err = validate_reservation({**GOOD, "osoby": 12}, NOW)
        self.assertIn("telefonicznie", err)

    def test_rejects_past(self):
        _, err = validate_reservation({**GOOD, "data": "2026-12-05", "godzina": "12:30"}, NOW)
        self.assertIn("minął", err)

    def test_rejects_too_late_on_sunday(self):
        # niedziela do 20:00, ostatnia rezerwacja 18:30
        _, err = validate_reservation({**GOOD, "data": "2026-12-06", "godzina": "19:00"}, NOW)
        self.assertIn("18:30", err)

    def test_rejects_bad_formats(self):
        self.assertTrue(validate_reservation({**GOOD, "telefon": "12345"}, NOW)[1])
        self.assertTrue(validate_reservation({**GOOD, "data": "11.12.2026"}, NOW)[1])
        self.assertTrue(validate_reservation({**GOOD, "godzina": "25:00"}, NOW)[1])


class AssistantTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = ReservationStore(Path(self.tmp.name) / "r.jsonl")
        self.notified = []

    def tearDown(self):
        self.tmp.cleanup()

    def make(self, responses):
        async def notify(r):
            self.notified.append(r)
        client = FakeClient(responses)
        return client, Assistant(client, ROOT / "knowledge", self.store, notify, clock=lambda: NOW)

    def test_knowledge_is_in_system_prompt(self):
        kb = load_knowledge(ROOT / "knowledge")
        for fact in ("Sandacz z Narwi", "12:00–20:00", "powyżej 8 osób"):
            self.assertIn(fact, kb)

    def test_plain_answer(self):
        client, a = self.make([([text("Do 20:00.")], "end_turn")])
        self.assertEqual(asyncio.run(a.reply(1, "Do której w niedzielę?")), "Do 20:00.")
        msg = client.sent[0]["messages"][0]["content"]
        self.assertTrue(msg.startswith("[Teraz: sobota, 2026-12-05 14:00]"))

    def test_reservation_tool_round_trip(self):
        client, a = self.make([
            ([text("Zapisuję."), tool_use(GOOD)], "tool_use"),
            ([text("Gotowe, potwierdzimy SMS-em.")], "end_turn"),
        ])
        answer = asyncio.run(a.reply(7, "Tak, potwierdzam"))
        self.assertIn("SMS", answer)
        saved = [json.loads(l) for l in self.store.path.read_text(encoding="utf-8").splitlines()]
        self.assertEqual((saved[0]["imie"], saved[0]["chat_id"]), ("Anna", 7))
        self.assertEqual(len(self.notified), 1)
        result = client.sent[1]["messages"][-1]["content"][0]
        self.assertNotIn("is_error", result)

    def test_invalid_reservation_goes_back_as_error(self):
        client, a = self.make([
            ([tool_use({**GOOD, "osoby": 15})], "tool_use"),
            ([text("Dla 15 osób proszę zadzwonić.")], "end_turn"),
        ])
        asyncio.run(a.reply(1, "15 osób"))
        result = client.sent[1]["messages"][-1]["content"][0]
        self.assertTrue(result["is_error"])
        self.assertFalse(self.store.path.exists())

    def test_history_is_append_only(self):
        client, a = self.make([([text("A")], "end_turn"), ([text("B")], "end_turn")])
        asyncio.run(a.reply(1, "pierwsze"))
        asyncio.run(a.reply(1, "drugie"))
        first, second = client.sent[0]["messages"], client.sent[1]["messages"]
        self.assertEqual(len(second), len(first) + 2)
        self.assertEqual(second[0]["content"], first[0]["content"])
        self.assertEqual(client.sent[0]["system"], client.sent[1]["system"])

    def test_refusal_gives_phone(self):
        _, a = self.make([([], "refusal")])
        self.assertIn("600 100 200", asyncio.run(a.reply(1, "?")))


if __name__ == "__main__":
    unittest.main()
