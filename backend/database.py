import os
from zoneinfo import ZoneInfo

from sqlalchemy import JSON, Column, MetaData, String, Table, create_engine, text
from sqlalchemy.dialects import postgresql, sqlite

WIB = ZoneInfo("Asia/Jakarta")
url = os.getenv("DATABASE_URL", "sqlite:///erobo.db")
if url.startswith("postgresql://"):
    url = url.replace("postgresql://", "postgresql+psycopg://", 1)
engine = create_engine(url, pool_pre_ping=True)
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


def init():
    with engine.begin() as db:
        if db.dialect.name == "postgresql":
            db.execute(text("SELECT pg_advisory_xact_lock(188210)"))
        meta.create_all(db)


def save(db, table, **values):
    dialect = postgresql if db.dialect.name == "postgresql" else sqlite
    stmt = dialect.insert(table).values(**values)
    updates = {k: v for k, v in values.items() if not table.c[k].primary_key}
    if updates:
        stmt = stmt.on_conflict_do_update(index_elements=list(table.primary_key), set_=updates)
    else:
        stmt = stmt.on_conflict_do_nothing()
    db.execute(stmt)
