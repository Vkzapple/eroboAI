import json
from collections import Counter
from pathlib import Path

from sqlalchemy import select

from .database import connect, feeds, papers, runs, snapshots
from .robotics import GROUPS, NAMES, PATTERNS
from .subjects import SUBJECTS

ALIASES = {
    **{term: (query,) for term, query in SUBJECTS.items()},
    "ilmu material": ("materials science",),
    "metalurgi ekstraktif": ("extractive metallurgy",),
    "teknik metalurgi": ("metallurgy",),
    "metalurgi fisik": ("physical metallurgy",),
    "logam": ("metal",),
    "baja": ("steel",),
    "energi terbarukan": ("renewable energy",),
    "kualitas air": ("water quality",),
    "pertanian": ("agriculture",),
    "kesehatan": ("health",),
    "pendidikan": ("education",),
    "ekonomi": ("economics",),
    "iklim": ("climate",),
    "astronomi": ("astronomy",),
    "psikologi": ("psychology",),
    "matematika": ("mathematics",),
    "sejarah": ("history",),
    "olahraga": ("sport",),
    "musik": ("music",),
    "sosiologi": ("sociology",),
}


def snapshot(engine):
    with engine.connect() as db:
        counts = Counter()
        links = {}
        for source, doi in db.execute(
            select(feeds)
            .join(papers, feeds.c.doi == papers.c.doi)
            .where(papers.c.published >= "2021")
            .order_by(feeds.c.source)
        ):
            links.setdefault(doi, []).append(source)
            counts[source] += 1
        items = [
            dict(row, portals=links.get(row["doi"], []))
            for row in db.execute(
                select(papers).where(papers.c.published >= "2021").order_by(papers.c.doi)
            ).mappings()
        ]
        trends = db.scalar(select(snapshots.c.payload).where(snapshots.c.name == "global"))
        sources = [
            dict(row, count=counts[row["source"]])
            for row in db.execute(select(runs).order_by(runs.c.source)).mappings()
        ]
    return dict(
        items=items,
        size=len(items),
        total=len(items),
        groups=GROUPS,
        aliases=ALIASES,
        names=NAMES,
        patterns=PATTERNS,
        trends=trends,
        sources=sources,
        robot=None,
        error=False,
    )


def export():
    return json.dumps(snapshot(connect()), ensure_ascii=False, separators=(",", ":")).encode()


if __name__ == "__main__":
    Path("app/catalog-data.json").write_bytes(export())
