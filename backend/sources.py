import os
import re
import time
from datetime import date, datetime
from html import unescape
from urllib.parse import quote

import httpx

LIMIT = 20


def fetch(client, url, params):
    for attempt in range(3):
        try:
            response = client.get(url, params=params)
            response.raise_for_status()
            return response.json()
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code not in (408, 429, 500, 502, 503, 504) or attempt == 2:
                raise
            wait = exc.response.headers.get("Retry-After", "")
            if wait and (not wait.isdigit() or int(wait) > 120):
                raise
            time.sleep(int(wait) if wait else 3 ** (attempt + 1))
        except httpx.TransportError:
            if attempt == 2:
                raise
            time.sleep(3 ** (attempt + 1))


def clean(value):
    return " ".join(unescape(re.sub(r"<[^>]*>", "", value or "")).split())


def normalize(doi, title, journal, authors, published):
    doi = (doi or "").strip().lower().removeprefix("https://doi.org/")
    title = clean(title)
    if not re.fullmatch(r"10\.\d{4,9}/[^\s]{1,500}", doi) or not title or not published:
        return None
    if date.fromisoformat(published).year < 2021:
        return None
    return dict(
        doi=doi,
        title=title,
        journal=clean(journal),
        authors=clean(authors),
        published=date.fromisoformat(published).isoformat(),
    )


def crossref(client, topic, start, end, broad=False):
    start = max(start, date(2021, 1, 1))
    params = {
        "query.title": topic,
        "rows": LIMIT,
        "filter": f"from-pub-date:{start},until-pub-date:{end}",
    }
    params["filter"] += (
        ",type:journal-article,type:proceedings-article" if broad else ",type:journal-article"
    )
    if os.getenv("CONTACT_EMAIL"):
        params["mailto"] = os.environ["CONTACT_EMAIL"]
    data = fetch(client, "https://api.crossref.org/works", params)
    for row in data["message"]["items"]:
        parts = row.get("published", {}).get("date-parts", [[]])[0]
        if not parts or (not broad and len(parts) != 3):
            continue
        try:
            day = date(*(parts + [1, 1])[:3])
        except (ValueError, TypeError):
            continue
        authors = ", ".join(
            a.get("name") or " ".join(filter(None, [a.get("given"), a.get("family")]))
            for a in row.get("author", [])
        )
        item = normalize(
            row.get("DOI"),
            (row.get("title") or [""])[0],
            (row.get("container-title") or [""])[0],
            authors,
            day.isoformat(),
        )
        if item:
            item["published"] = day.isoformat()[: {1: 4, 2: 7}.get(len(parts), 10)]
            yield item


def europe(client, topic, start, end):
    params = {
        "query": f'TITLE_ABS:"{topic}" AND FIRST_PDATE:[{start} TO {end}] AND SRC:MED AND HAS_DOI:Y',
        "format": "json",
        "pageSize": LIMIT,
    }
    data = fetch(client, "https://www.ebi.ac.uk/europepmc/webservices/rest/search", params)
    if int(data["hitCount"]) == 0:
        return
    for row in data["resultList"]["result"]:
        yield normalize(
            row.get("doi"),
            row.get("title"),
            row.get("journalTitle"),
            row.get("authorString"),
            row.get("firstPublicationDate"),
        )


def openalex(client, topic, start, end):
    params = {
        "search": topic,
        "per_page": LIMIT,
        "filter": f"type:article,has_doi:true,from_publication_date:{start},to_publication_date:{end}",
    }
    for row in fetch(client, "https://api.openalex.org/works", params)["results"]:
        journal = (row.get("primary_location") or {}).get("source") or {}
        authors = ", ".join(
            (a.get("author") or {}).get("display_name") or "" for a in row.get("authorships", [])
        )
        yield normalize(
            row.get("doi"),
            row.get("title"),
            journal.get("display_name"),
            authors,
            row.get("publication_date"),
        )


def pubmed(client, topic, start, end):
    base = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
    params = {"db": "pubmed", "retmode": "json", "tool": "erobo"}
    if os.getenv("CONTACT_EMAIL"):
        params["email"] = os.environ["CONTACT_EMAIL"]
    search = fetch(
        client,
        base + "esearch.fcgi",
        dict(
            params,
            retmax=LIMIT,
            term=f'"{topic}"[Title/Abstract] AND journal article[pt]',
            datetype="pdat",
            mindate=start.strftime("%Y/%m/%d"),
            maxdate=end.strftime("%Y/%m/%d"),
        ),
    )
    ids = search["esearchresult"]["idlist"]
    if not ids:
        return
    time.sleep(0.5)
    results = fetch(client, base + "esummary.fcgi", dict(params, id=",".join(ids)))["result"]
    for uid in results["uids"]:
        row = results[uid]
        doi = next((v["value"] for v in row["articleids"] if v["idtype"] == "doi"), "")
        authors = ", ".join(a["name"] for a in row.get("authors", []))
        for field in ("epubdate", "pubdate"):
            try:
                day = datetime.strptime(row.get(field, ""), "%Y %b %d").date()
            except ValueError:
                continue
            if start <= day <= end:
                yield normalize(
                    doi, row.get("title"), row.get("fulljournalname"), authors, str(day)
                )
                break


def doaj(client, topic, start, end):
    url = "https://doaj.org/api/search/articles/bibjson.title:" + quote(f'"{topic}"', safe="")
    data = fetch(client, url, {"pageSize": LIMIT, "sort": "created_date:desc"})
    for entry in data["results"]:
        if not str(start) <= entry["created_date"][:10] <= str(end):
            continue
        row = entry["bibjson"]
        if not row.get("year") or not row.get("month"):
            continue
        try:
            month = date(int(row["year"]), int(row["month"]), 1)
        except (ValueError, TypeError):
            continue
        if month > end:
            continue
        doi = next((v["id"] for v in row.get("identifier", []) if v["type"] == "doi"), "")
        authors = ", ".join(a["name"] for a in row.get("author", []))
        item = normalize(doi, row.get("title"), row["journal"].get("title"), authors, str(month))
        if item:
            item["published"] = str(month)[:7]
            yield item


SOURCES = {
    "Crossref": crossref,
    "Europe PMC": europe,
    "OpenAlex": openalex,
    "DOAJ": doaj,
    "PubMed": pubmed,
}
