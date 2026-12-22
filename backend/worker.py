import logging
import os
import sys
import time
from datetime import datetime, timedelta

import httpx
from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError

from .database import WIB, connect, init, runs, save, store_papers
from .discovery import discover
from .sources import SOURCES

log = logging.getLogger("erobo")
TOPICS = [
    t.strip()
    for t in os.getenv("TOPICS", "machine learning,renewable energy,water quality").split(",")
    if t.strip()
]


def sync(client, now, engine, force=False):
    failed = False
    if not TOPICS:
        raise ValueError("TOPICS must include at least one search term")
    for source, collect in SOURCES.items():
        with engine.begin() as db:
            previous = db.execute(select(runs).where(runs.c.source == source)).mappings().first()
            stamp = now.isoformat(timespec="seconds")
            if previous and not force:
                last = datetime.fromisoformat(previous["attempt"])
                if previous["error"]:
                    if now - last < timedelta(hours=1):
                        continue
                elif last >= now.replace(hour=6, minute=0, second=0, microsecond=0):
                    continue
        end = now.date()
        start = end - timedelta(days=6)
        try:
            found = {}
            for topic in TOPICS:
                for item in collect(client, topic, start, end):
                    if item and (source == "DOAJ" or str(start) <= item["published"] <= str(end)):
                        found[item["doi"]] = item
                time.sleep(1)
        except (
            httpx.HTTPError,
            ValueError,
            KeyError,
            TypeError,
            IndexError,
            AttributeError,
        ) as exc:
            code = type(exc).__name__
            if isinstance(exc, httpx.HTTPStatusError):
                code = f"HTTP {exc.response.status_code}"
            log.warning("%s failed: %s", source, code)
            with engine.begin() as db:
                save(db, runs, source=source, attempt=stamp, error=code)
            failed = True
            continue
        with engine.begin() as db:
            if db.dialect.name == "postgresql":
                db.execute(text("SELECT pg_advisory_xact_lock(188211)"))
            store_papers(db, source, found.values())
            save(db, runs, source=source, attempt=stamp, success=stamp, error=None)
            log.info("%s: %d unique DOIs", source, len(found))
    return not failed


def tick(client, now, engine, once=False):
    if once or now.hour >= 6:
        return sync(client, now, engine, once)
    return True


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    engine = connect()
    init(engine)
    once = "--once" in sys.argv
    with httpx.Client(timeout=25, headers={"User-Agent": "EROBO/1.0"}) as client:
        next_check = 0
        checked_day = None
        while True:
            try:
                now = datetime.now(WIB)
                ok = tick(client, now, engine, once)
                if once or (
                    now.hour >= 6 and (now.date() != checked_day or time.monotonic() >= next_check)
                ):
                    ok = discover(client, now, engine, once) and ok
                    checked_day = now.date()
                    next_check = time.monotonic() + 3600
            except SQLAlchemyError:
                log.error("Database unavailable")
                ok = False
            if once:
                sys.exit(0 if ok else 1)
            time.sleep(30)
