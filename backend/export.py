"""Export only public bibliographic data for the serverless catalog."""
import json
from pathlib import Path
from sqlalchemy import select
from .catalog import ALIASES, catalog
from .database import engine, feeds, papers
from .robotics import NAMES, PATTERNS


def export():
    result = catalog("", "", 1, ideas=True)
    with engine.connect() as db:
        links = {}
        for name, doi in db.execute(select(feeds).order_by(feeds.c.source)):
            links.setdefault(doi, []).append(name)
        result["items"] = [
            dict(row, portals=links.get(row["doi"], []))
            for row in db.execute(select(papers).order_by(papers.c.doi)).mappings()
        ]
    if not result["items"] or not result["trends"]:
        raise ValueError("Incomplete catalog")
    result.update(names=NAMES, patterns=PATTERNS, aliases=ALIASES)
    return json.dumps(result, ensure_ascii=False, separators=(",", ":")).encode()


if __name__ == "__main__":
    Path("app/catalog-data.json").write_bytes(export())
