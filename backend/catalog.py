from fastapi import FastAPI
from sqlalchemy import select

from .database import connect, init, runs
from .export import snapshot


def create_app(engine):
    api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @api.get("/health")
    def health():
        with engine.connect() as db:
            db.execute(select(runs).limit(1))
        return {"ok": True}

    @api.get("/snapshot")
    def catalog_snapshot():
        return snapshot(engine)

    return api


if __name__ == "__main__":
    init(connect())
else:
    app = create_app(connect())
