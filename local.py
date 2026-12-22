import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen


def available_port(preferred: int) -> int:
    with socket.socket() as sock:
        if os.name == "nt":
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        try:
            sock.bind(("127.0.0.1", preferred))
        except OSError:
            sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def main() -> None:
    # Keep the lock open until all three services have stopped.
    lock = open(".erobo-local.lock", "a+b")
    lock.seek(0)
    try:
        if os.name == "nt":
            import msvcrt

            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        lock.seek(1)
        print("EROBO is already running.", lock.read().decode().strip())
        sys.exit(0)

    api_port = available_port(18181)
    web_port = available_port(13131)
    api_url = f"http://127.0.0.1:{api_port}"
    web_url = f"http://127.0.0.1:{web_port}"
    lock.truncate(0)
    lock.write((" " + web_url).encode())
    lock.flush()

    if Path(".deps").is_dir() and sys.prefix == sys.base_prefix:
        os.environ["PYTHONPATH"] = str(Path(".deps").resolve())
    python = [sys.executable, "-m"]
    subprocess.run(python + ["backend.catalog"], check=True)
    shutil.copytree("public", ".next/standalone/public", dirs_exist_ok=True)
    shutil.copytree(".next/static", ".next/standalone/.next/static", dirs_exist_ok=True)
    children = []
    try:
        children.append(
            subprocess.Popen(python + ["uvicorn", "backend.catalog:app", "--port", str(api_port)])
        )
        for _ in range(40):
            if children[0].poll() is not None:
                raise RuntimeError("API exited during startup")
            try:
                with urlopen(api_url + "/health", timeout=2):
                    break
            except OSError:
                time.sleep(0.5)
        else:
            raise RuntimeError("API health check timed out")
        children.append(subprocess.Popen(python + ["backend.worker"]))
        children.append(
            subprocess.Popen(
                ["node", ".next/standalone/server.js"],
                env=dict(os.environ, HOSTNAME="127.0.0.1", PORT=str(web_port), API_URL=api_url),
            )
        )
        print(f"Open EROBO at {web_url} (Ctrl+C to stop)", flush=True)
        while all(child.poll() is None for child in children):
            time.sleep(1)
        sys.exit("A service stopped unexpectedly. See the preceding logs.")
    except KeyboardInterrupt:
        pass
    finally:
        for child in children:
            if child.poll() is None:
                child.terminate()
            child.wait()
        lock.close()


if __name__ == "__main__":
    main()
