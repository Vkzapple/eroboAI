"""Scheduled discovery jobs. Keep the last successful snapshot on remote errors."""

import logging
import time
from collections import Counter
from datetime import date, datetime, timedelta

import httpx
from sqlalchemy import select

from .database import save, snapshots, store_papers
from .robotics import GROUPS, matches
from .sources import crossref, fetch
from .subjects import SUBJECTS

STEM = [
    "artificial intelligence",
    "large language models",
    "applied mathematics",
    "quantum physics",
    "computational biology",
    "generative AI",
    "statistics",
    "chemistry",
    "AI agents",
    "linear algebra",
    "environmental science",
    "multimodal learning",
    "differential equations",
    "neuroscience",
    "mathematical optimization",
    "astrophysics",
]
FIELDS = [
    *STEM,
    *SUBJECTS.values(),
    "robotics",
    "robot soccer",
    "Mars rover",
    "mobile robotics",
    "RoboCup",
    "humanoid robot",
    "drone navigation",
    "computer vision",
    "agriculture",
    "public health",
    "astronomy",
    "climate change",
    "education",
    "economics",
    "psychology",
    "materials science",
    "sports science",
    "mathematics",
    "history",
    "sociology",
    "music technology",
]
log = logging.getLogger("erobo")


def rank(current, previous):
    before = {v["key"]: v["count"] for v in previous}
    matched = [
        dict(
            id=v["key"].split("/")[-1],
            name=v["key_display_name"],
            count=v["count"],
            prior=before[v["key"]],
        )
        for v in current
        if v["key"] in before and v["key_display_name"] and before[v["key"]]
    ]
    return sorted(matched, key=lambda v: v["count"] - v["prior"], reverse=True)


def trends(client, today):
    end = today - timedelta(days=7)
    start = end - timedelta(days=29)
    url = "https://api.openalex.org/works"

    def groups(shift):
        filters = (
            f"type:article,from_publication_date:{start - shift},to_publication_date:{end - shift}"
        )
        return fetch(
            client, url, {"filter": filters, "group_by": "primary_topic.id", "per_page": 100}
        )["group_by"]

    ranked = rank(groups(timedelta()), groups(timedelta(days=30)))
    if not ranked:
        raise ValueError("No comparable topics")
    items = sorted(ranked, key=lambda x: x["count"], reverse=True)[:4]
    for item in ranked:
        if item not in items and item["count"] > item["prior"]:
            items.append(item)
        if len(items) >= 10:
            break
    for item in items:
        time.sleep(1)
        params = {
            "filter": f"primary_topic.id:{item['id']},type:article,has_doi:true,from_publication_date:{start},to_publication_date:{end}",
            "per_page": 15,
            "select": "title,doi,publication_date,keywords",
            "sort": "cited_by_count:desc",
        }
        examples = fetch(client, url, params)["results"]
        examples = [
            e
            for e in examples
            if e.get("title") and (e.get("doi") or "").startswith("https://doi.org/")
        ]
        keywords = Counter(
            k["display_name"]
            for e in examples
            for k in e.get("keywords", [])
            if k.get("display_name") and k["display_name"].lower() not in item["name"].lower()
        )
        item["terms"] = [word for word, count in keywords.most_common() if count >= 2][:4]
        examples.sort(
            key=lambda e: sum(
                k.get("display_name") in item["terms"][:2] for k in e.get("keywords", [])
            ),
            reverse=True,
        )
        item["examples"] = [dict(title=e["title"], doi=e["doi"]) for e in examples[:2]]
    return dict(
        start=str(start),
        end=str(end),
        previous=str(start - timedelta(days=30)),
        previousEnd=str(start - timedelta(days=1)),
        items=items,
    )


def expand(client, today, engine, robotics=False):
    queries = (
        [g["query"] for g in GROUPS if g["query"] not in FIELDS] + ["sumobot"]
        if robotics
        else FIELDS
    )
    return collect_fields(client, today, engine, queries, robotics)


def collect_fields(client, today, engine, queries, robotics=False):
    counts = {}
    for field in queries:
        time.sleep(1)
        start = today - timedelta(days=1095)
        if field in ("sumobot", "sumo robot", "micromouse"):
            start = date(2021, 1, 1)
        try:
            items = list(crossref(client, field, start, today, broad=True))
        except httpx.HTTPError as exc:
            if not isinstance(exc, httpx.HTTPStatusError) or exc.response.status_code not in (
                400,
                404,
                422,
            ):
                raise
            log.warning(
                "Skipping rejected Crossref query %s: HTTP %d", field, exc.response.status_code
            )
            continue
        if robotics:
            query = "sumo robot" if field == "sumobot" else field
            items = [i for i in items if i and matches(query, i["title"])]
        with engine.begin() as db:
            store_papers(db, "Crossref", items, update=False)
        counts[field] = len(items)
        log.info("%s: %d", field, len(items))
    if not counts and queries:
        raise ValueError("No Crossref queries completed")
    return counts


def robots(client, today, engine):
    return expand(client, today, engine, robotics=True)


def discover(client, now, engine, force=False):
    ok = True
    for name, job in (("global", trends), ("robots", robots), ("fields", expand)):
        with engine.connect() as db:
            last = db.scalar(select(snapshots.c.stamp).where(snapshots.c.name == name))
        if (
            not force
            and last
            and datetime.fromisoformat(last)
            >= now.replace(hour=now.hour // 6 * 6, minute=0, second=0, microsecond=0)
        ):
            continue
        try:
            data = job(client, now.date()) if job is trends else job(client, now.date(), engine)
            with engine.begin() as db:
                save(db, snapshots, name=name, stamp=now.isoformat(), payload=data)
            log.info("%s updated", name)
        except Exception:
            log.exception("Could not update %s", name)
            ok = False
    return ok
