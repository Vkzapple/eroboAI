import time
from datetime import datetime, timedelta
from functools import lru_cache

import httpx
from fastapi import FastAPI, Query
from sqlalchemy import func, or_, select

from .database import WIB, engine, feeds, init, papers, runs, snapshots
from .robotics import GROUPS, NAMES, PATTERNS, matches
from .sources import crossref

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health():
    with engine.connect() as db:
        db.execute(select(runs).limit(1))
    return {"ok": True}


ALIASES = {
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


@lru_cache(maxsize=128)
def online_search(term, slot):
    today = datetime.now(WIB).date()
    with httpx.Client(timeout=6) as client:
        return [
            dict(v, portals=["Crossref"])
            for v in crossref(client, term, today - timedelta(days=7305), today, broad=True)
            if v and (term not in PATTERNS or matches(term, v["title"]))
        ]


@app.get("/papers")
def catalog(
    q: str = Query("", max_length=150),
    source: str = Query("", max_length=40),
    page: int = Query(1, ge=1, le=100000),
    sort: str = "new",
    online: bool = False,
    ideas: bool = False,
):
    query = select(papers)
    if source:
        query = query.where(papers.c.doi.in_(select(feeds.c.doi).where(feeds.c.source == source)))
    term = q.strip().lower()
    robot = NAMES.get(term)
    terms = ALIASES.get(term, (term,))
    if robot:
        query = query.where(func.lower(papers.c.title).regexp_match(PATTERNS[robot]))
    elif terms[0] in ("sport", "sports"):
        query = query.where(func.lower(papers.c.title).regexp_match(r"(^|[^a-z])sports?([^a-z]|$)"))
    elif term:
        query = query.where(
            or_(
                *(
                    func.lower(c).contains(t, autoescape=True)
                    for t in terms
                    for c in papers.c
                    if c.name != "published"
                )
            )
        )
    remote, error = None, False
    if online and term:
        try:
            remote = online_search(robot or terms[0], int(time.time() // 3600))
        except (httpx.HTTPError, ValueError, KeyError, TypeError, IndexError):
            remote, error = [], True
    with engine.connect() as db:
        count = db.scalar(select(func.count()).select_from(query.subquery()))
        order = {"old": papers.c.published, "title": papers.c.title}.get(
            sort, papers.c.published.desc()
        )
        rows = (
            db.execute(query.order_by(order, papers.c.doi).limit(12).offset((page - 1) * 12))
            .mappings()
            .all()
        )
        links = {r["doi"]: [] for r in rows}
        for name, doi in db.execute(
            select(feeds).where(feeds.c.doi.in_(links.keys())).order_by(feeds.c.source)
        ):
            links[doi].append(name)
        counts = dict(
            db.execute(select(feeds.c.source, func.count()).group_by(feeds.c.source)).all()
        )
        items = [dict(r, portals=links[r["doi"]]) for r in rows]
        if remote is not None:
            count = len(remote)
            items = sorted(
                remote,
                key=lambda r: r["title" if sort == "title" else "published"],
                reverse=sort == "new",
            )[(page - 1) * 12 : page * 12]
        trends = (
            db.scalar(select(snapshots.c.payload).where(snapshots.c.name == "global"))
            if ideas
            else None
        )
        return {
            "total": count,
            "size": db.scalar(select(func.count()).select_from(papers)),
            "items": items,
            "trends": trends,
            "error": error,
            "robot": robot,
            "groups": GROUPS,
            "sources": [
                dict(r, count=counts.get(r["source"], 0))
                for r in db.execute(select(runs).order_by(runs.c.source)).mappings()
            ],
        }


if __name__ == "__main__":
    init()
