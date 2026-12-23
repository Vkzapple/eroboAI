"""Smoke test after npm run build and local ingestion."""

import json
import os
import shutil
import socket
import subprocess
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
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


def port():
    with socket.socket() as server:
        server.bind(("127.0.0.1", 0))
        return server.getsockname()[1]


class Snapshot(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(self.server.payload)


if __name__ == "__main__":
    processes = []
    server = ThreadingHTTPServer(("127.0.0.1", 0), Snapshot)
    server.payload = b'{"items":[]}'
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        shutil.copytree("public", ".next/standalone/public", dirs_exist_ok=True)
        shutil.copytree(".next/static", ".next/standalone/.next/static", dirs_exist_ok=True)

        def web(extra):
            number = port()
            env = dict(
                os.environ,
                HOSTNAME="127.0.0.1",
                PORT=str(number),
                API_URL="",
                EROBO_STANDALONE="1",
                **extra,
            )
            processes.append(subprocess.Popen(["node", ".next/standalone/server.js"], env=env))
            return f"http://127.0.0.1:{number}"

        empty = web({"EROBO_CATALOG_URL": f"http://127.0.0.1:{server.server_port}"})
        result = json.loads(read(empty + "/papers?ideas=true"))
        assert (
            result["total"] == result["size"] == 0
            and not result["items"]
            and result["trends"] is None
        )
        base = web({"EROBO_CATALOG_URL": ""})
        result = json.loads(read(base + "/papers"))
        assert result["total"] and result["items"][0]["doi"] in read(base)
        assert "https://doi.org/" in read(base + "/?source=Europe+PMC&q=water")
        assert not json.loads(read(base + "/papers?q=zzzzzzzzzzzz"))["items"]
        for local, english in (
            ("metalurgi", "metallurgy"),
            ("korosi", "corrosion"),
            ("geologi", "geology"),
        ):
            translated = json.loads(read(base + "/papers?q=" + local))
            original = json.loads(read(base + "/papers?q=" + english))
            assert translated["total"] > 0 and translated["items"] == original["items"]
        if "--ui" in sys.argv:
            subprocess.run(["node", "test-ui.mjs"], check=True, env=dict(os.environ, TEST_URL=base))
        print("OK", result["total"])
    finally:
        server.shutdown()
        server.server_close()
        for process in processes:
            process.terminate()
            process.wait()
