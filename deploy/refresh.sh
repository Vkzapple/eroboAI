#!/bin/sh
set -eu
umask 077
cd "$HOME/erobo"
exec 9>refresh.lock
flock -n 9 || exit 0
if [ -f .env ]; then
    set -a
    . ./.env
    set +a
fi
if [ "${1:-}" != "--export-only" ]; then
    if [ -f refresh.log ]; then mv refresh.log refresh.previous.log; fi
    exec >refresh.log 2>&1
    date -u
    venv/bin/python -m backend.worker --once
fi
venv/bin/python -c 'from backend.export import export; import sys; sys.stdout.buffer.write(export())' >catalog.json.tmp
mv catalog.json.tmp catalog.json
if [ -n "${EROBO_CATALOG_URL:-}" ]; then
    venv/bin/python -m backend.publish
fi
date -u
