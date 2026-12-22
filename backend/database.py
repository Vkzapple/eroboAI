import os
from zoneinfo import ZoneInfo

from sqlalchemy import JSON, Column, MetaData, String, Table, create_engine, func, select, text
from sqlalchemy.dialects import postgresql, sqlite

WIB = ZoneInfo("Asia/Jakarta")


def connect(url=None):
    url = url or os.getenv("DATABASE_URL", "sqlite:///erobo.db")
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    return create_engine(url, pool_pre_ping=True)


meta = MetaData()
snapshots = Table(
    "erobo_snapshots",
    meta,
    Column("name", String, primary_key=True),
    Column("stamp", String),
    Column("payload", JSON),
)
papers = Table(
    "erobo_papers",
    meta,
    Column("doi", String, primary_key=True),
    *(Column(k, String, nullable=False) for k in ("title", "authors", "journal", "published")),
)
feeds = Table(
    "erobo_feeds",
    meta,
    Column("source", String, primary_key=True),
    Column("doi", String, primary_key=True),
)
runs = Table(
    "erobo_runs",
    meta,
    Column("source", String, primary_key=True),
    Column("success", String),
    Column("attempt", String),
    Column("error", String),
)


versions = Table("erobo_schema_versions", meta, Column("version", String, primary_key=True))


def add_catalog_indexes(db):
    db.execute(text("CREATE INDEX IF NOT EXISTS erobo_feed_doi ON erobo_feeds (doi,source)"))
    db.execute(
        text(
            "CREATE INDEX IF NOT EXISTS erobo_publication_date ON erobo_papers (published DESC,doi)"
        )
    )


MIGRATIONS = {"001": lambda db: meta.create_all(db), "002": add_catalog_indexes}


def init(engine):
    with engine.begin() as db:
        if db.dialect.name == "postgresql":
            db.execute(text("SELECT pg_advisory_xact_lock(188210)"))
        versions.create(db, checkfirst=True)
        applied = set(db.scalars(select(versions.c.version)))
        if applied - MIGRATIONS.keys():
            raise RuntimeError("Unknown schema version")
        for version, migrate in MIGRATIONS.items():
            if version not in applied:
                migrate(db)
                db.execute(versions.insert().values(version=version))


def save(db, table, **values):
    dialect = postgresql if db.dialect.name == "postgresql" else sqlite
    stmt = dialect.insert(table).values(**values)
    updates = {k: v for k, v in values.items() if not table.c[k].primary_key}
    if updates:
        stmt = stmt.on_conflict_do_update(index_elements=list(table.primary_key), set_=updates)
    else:
        stmt = stmt.on_conflict_do_nothing()
    db.execute(stmt)


def store_papers(db, source, items, update=True):
    unique = {item["doi"]: item for item in items if item}
    if not unique:
        return
    dialect = postgresql if db.dialect.name == "postgresql" else sqlite
    insert = dialect.insert(papers)
    if update:
        stmt = insert.on_conflict_do_update(
            index_elements=[papers.c.doi],
            set_={col.name: insert.excluded[col.name] for col in papers.c if not col.primary_key},
            where=func.length(insert.excluded.published) >= func.length(papers.c.published),
        )
    else:
        stmt = insert.on_conflict_do_nothing()
    db.execute(stmt, list(unique.values()))
    db.execute(
        dialect.insert(feeds).on_conflict_do_nothing(),
        [dict(source=source, doi=doi) for doi in unique],
    )
