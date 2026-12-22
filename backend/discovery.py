"""Daily discovery jobs. Keep the last successful snapshot on remote errors."""

import logging
import time
from collections import Counter
from datetime import datetime, timedelta

from sqlalchemy import select

from .database import engine, feeds, papers, save, snapshots
from .robotics import GROUPS, matches
from .sources import crossref, fetch

FIELDS = [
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


def expand(client, today, robotics=False):
    counts = {}
    queries = (
        [g["query"] for g in GROUPS if g["query"] not in FIELDS] + ["sumobot"]
        if robotics
        else FIELDS
    )
    for field in queries:
        time.sleep(1)
        span = 7305 if field in ("sumobot", "sumo robot", "micromouse") else 1095
        items = list(crossref(client, field, today - timedelta(days=span), today, broad=True))
        with engine.begin() as db:
            for item in items:
                if not item:
                    continue
                if robotics and not matches(
                    "sumo robot" if field == "sumobot" else field, item["title"]
                ):
                    continue
                if not db.scalar(select(papers.c.doi).where(papers.c.doi == item["doi"])):
                    save(db, papers, **item)
                save(db, feeds, source="Crossref", doi=item["doi"])
        counts[field] = len(items)
        log.info("%s: %d", field, len(items))
    return counts


def robots(client, today):
    return expand(client, today, robotics=True)


def discover(client, now, force=False):
    ok = True
    for name, job in (("global", trends), ("robots", robots), ("fields", expand)):
        with engine.connect() as db:
            last = db.scalar(select(snapshots.c.stamp).where(snapshots.c.name == name))
        if (
            not force
            and last
            and datetime.fromisoformat(last)
            >= now.replace(hour=6, minute=0, second=0, microsecond=0)
        ):
            continue
        try:
            data = job(client, now.date())
            with engine.begin() as db:
                save(db, snapshots, name=name, stamp=now.isoformat(), payload=data)
            log.info("%s updated", name)
        except Exception:
            log.exception("Could not update %s", name)
            ok = False
    return ok
