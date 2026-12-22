import unittest
from datetime import datetime, timedelta
from unittest.mock import patch

import httpx
from sqlalchemy import create_engine

from backend import sources, worker
from backend.database import WIB, init
from backend.export import snapshot


class SyncTest(unittest.TestCase):
    def test_publication_floor(self):
        from backend.sources import normalize

        args = ("10.1234/example", "Example", "Journal", "A")
        self.assertIsNone(normalize(*args, "2020-12-31"))
        self.assertIsNotNone(normalize(*args, "2021-01-01"))

    def setUp(self):
        database = create_engine("sqlite://")
        self.addCleanup(database.dispose)
        self.db = database
        init(database)

    def test_repeatable_migrations_and_empty_snapshot(self):
        from sqlalchemy import select

        from backend.database import versions

        init(self.db)
        with self.db.connect() as db:
            self.assertEqual(sorted(db.scalars(select(versions.c.version))), ["001", "002"])
        self.assertEqual(snapshot(self.db)["items"], [])

    def test_robotics_aliases(self):
        from backend.robotics import NAMES, matches

        for term in ("robot sumo", "sumobot", "sumo", "sumo robot"):
            self.assertTrue(matches(NAMES[term], "An autonomous Mini-Sumo Robot"))
            self.assertTrue(matches(NAMES[term], "SumoBot for Classroom Teaching"))
            self.assertFalse(matches(NAMES[term], "Sumo wrestling"))
        self.assertTrue(matches("robotics", "Vision for RoboCup"))
        self.assertFalse(matches("robotics", "Controversy in sports"))

    def test_rank(self):
        from backend.discovery import rank

        current = [
            dict(key="T1", key_display_name="first", count=101),
            dict(key="T2", key_display_name="second", count=95),
        ]
        results = rank(current, [dict(key="T1", count=100), dict(key="T2", count=80)])
        self.assertEqual([v["id"] for v in results], ["T2", "T1"])

    def test_doaj_partial_dates(self):
        def entry(month):
            return {
                "created_date": "2026-03-04T00:00:00Z",
                "bibjson": {
                    "title": "Energy",
                    "journal": {"title": "Journal"},
                    "year": 2025,
                    "month": month,
                    "identifier": [{"type": "doi", "id": "10.1234/ENERGY"}],
                },
            }

        def response(request):
            return httpx.Response(200, json={"results": [entry("invalid"), entry("3")]})

        with httpx.Client(transport=httpx.MockTransport(response)) as client:
            day = datetime(2026, 3, 4).date()
            items = list(sources.doaj(client, "energy", day, day))
            self.assertEqual([r["published"] for r in items], ["2025-03"])

    @patch.dict(
        worker.SOURCES, {"Crossref": sources.crossref, "Europe PMC": sources.europe}, clear=True
    )
    @patch("backend.worker.TOPICS", ["air"])
    @patch("backend.worker.time.sleep")
    def test_daily(self, sleep):
        now = datetime(2026, 3, 4, 6, tzinfo=WIB)
        calls = []
        from sqlalchemy import event

        active = []
        event.listen(self.db, "checkout", lambda *args: active.append(1))
        event.listen(self.db, "checkin", lambda *args: active.pop())

        def respond(request):
            self.assertEqual(active, [])
            calls.append(request.url.host)
            if request.url.host == "api.crossref.org":
                return httpx.Response(
                    200,
                    json={
                        "message": {
                            "items": [
                                {
                                    "DOI": "10.1234/ABC",
                                    "title": ["Air quality"],
                                    "published": {"date-parts": [[2026, 3, 3]]},
                                }
                            ]
                        }
                    },
                )
            if len(calls) == 2:
                return httpx.Response(403)
            return httpx.Response(
                200,
                json={
                    "hitCount": 1,
                    "resultList": {
                        "result": [
                            {
                                "doi": "10.1234/abc",
                                "title": "Air quality",
                                "firstPublicationDate": "2026-03-03",
                            }
                        ]
                    },
                },
            )

        with httpx.Client(transport=httpx.MockTransport(respond)) as client:
            with self.assertLogs("erobo", level="WARNING") as log:
                self.assertFalse(worker.tick(client, now, self.db))
            self.assertIn("Europe PMC failed: HTTP 403", log.output[0])
            self.assertEqual(snapshot(self.db)["total"], 1)
            worker.tick(client, now + timedelta(minutes=15), self.db)
            self.assertEqual(len(calls), 2)
            worker.tick(client, now + timedelta(hours=1), self.db)
            worker.tick(client, now + timedelta(hours=2), self.db)
            self.assertEqual(len(calls), 3)
            for source in ("", "Crossref", "Europe PMC"):
                self.assertTrue(not source or source in snapshot(self.db)["items"][0]["portals"])
            worker.tick(client, now + timedelta(days=1, hours=3), self.db)
            self.assertEqual(len(calls), 5)
            self.assertEqual(snapshot(self.db)["total"], 1)
