"""Smoke test after npm run build and local ingestion."""

import json
import os
import shutil
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen


def read(url):
    for _ in range(40):
        try:
            with urlopen(url, timeout=5) as response:
                return response.read().decode()
        except URLError:
            time.sleep(0.5)
    raise RuntimeError(url)


if __name__ == "__main__":
    processes = []
    try:
        shutil.copytree(".next/static", ".next/standalone/.next/static", dirs_exist_ok=True)
        api = "http://127.0.0.1:18182"
        processes.append(
            subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "backend.catalog:app", "--port", "18182"]
            )
        )
        result = json.loads(read(api + "/papers"))
        assert result["total"] and result["items"]
        processes.append(
            subprocess.Popen(
                ["node", ".next/standalone/server.js"],
                env=dict(os.environ, HOSTNAME="127.0.0.1", PORT="13132", API_URL=api),
            )
        )
        html = read("http://127.0.0.1:13132/")
        assert result["items"][0]["doi"] in html
        assert "https://doi.org/" in read("http://127.0.0.1:13132/?source=Europe+PMC&q=water")
        assert "Belum ada hasil" in read("http://127.0.0.1:13132/?q=zzzzzzzzzzzz")
        if "--ui" in sys.argv:
            subprocess.run(["node", "test-ui.mjs"], check=True)
        print("OK", result["total"])
    finally:
        for p in processes:
            p.terminate()
            p.wait()
