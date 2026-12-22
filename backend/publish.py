"""Publish the latest complete catalog to a dedicated Supabase Storage object."""

import os
from urllib.parse import urlparse

import httpx

from .export import export


def publish():
    endpoint = os.environ["EROBO_CATALOG_URL"]
    url = urlparse(endpoint)
    prefix = "/storage/v1/object/public/"
    if (
        url.scheme != "https"
        or not (url.hostname or "").endswith(".supabase.co")
        or not url.path.startswith(prefix)
        or url.query
        or url.fragment
    ):
        raise ValueError("Expected a public Supabase Storage URL")
    session = httpx.post(
        f"https://{url.hostname}/auth/v1/token?grant_type=password",
        headers={"apikey": os.environ["EROBO_PUBLISHABLE_KEY"]},
        json={
            "email": os.environ["EROBO_WRITER_EMAIL"],
            "password": os.environ["EROBO_WRITER_PASSWORD"],
        },
        timeout=30,
    )
    session.raise_for_status()
    token = session.json()["access_token"]
    headers = {
        "apikey": os.environ["EROBO_PUBLISHABLE_KEY"],
        "Authorization": "Bearer " + token,
        "x-upsert": "true",
        "Content-Type": "application/json",
        "Cache-Control": "300",
    }
    response = httpx.post(
        endpoint.replace(prefix, "/storage/v1/object/", 1),
        content=export(),
        headers=headers,
        timeout=60,
    )
    response.raise_for_status()


if __name__ == "__main__":
    publish()
