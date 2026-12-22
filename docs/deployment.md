# Deploying EROBO

The Compose stack runs Next.js, FastAPI, one scheduled worker, and PostgreSQL 17. For a Proxmox installation, run Docker Engine and Compose v2 in a dedicated Linux VM. Keep management interfaces on a private network.

## First deployment

Run these commands from the repository root in a Linux shell. Generate credentials only for a new deployment.

```sh
umask 077
if [ ! -e .env ]; then
  printf 'POSTGRES_PASSWORD=%s\nAPP_PASSWORD=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env
  grep -E '^(TOPICS|CONTACT_EMAIL)=' .env.example >> .env
fi
```

| Variable | Purpose |
| --- | --- |
| `POSTGRES_PASSWORD` | PostgreSQL administrator password |
| `APP_PASSWORD` | Password for the application role. Use a URL-safe random value. |
| `CONTACT_EMAIL` | Optional operational address for source API requests |
| `TOPICS` | Comma-separated query terms for the five regular feeds |

Compose reads these values from `.env`. For native development, set environment variables in your shell. The backend accepts a SQLAlchemy `DATABASE_URL`, and the frontend accepts the internal service address through `API_URL`.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail 50 worker
curl -fsS http://127.0.0.1:3000/
```

The worker initializes its schema and checks the current schedule. To populate an empty database before the scheduled run, execute `docker compose exec worker python -m backend.worker --once` while the worker is idle. Check source counts, a DOI link, and the reporting dates on the research ideas page.

## Network and access

Compose binds only the web port to `127.0.0.1:3000` on the VM. The API and database use private service names. To preview remotely, run `ssh -L 13000:127.0.0.1:3000 user@vm-host` and open [the forwarded port](http://127.0.0.1:13000).

For school access, route HTTPS through a reverse proxy on the VM. Apply the school's access policy, request limits, and log retention rules at the proxy. The application has no built-in user authentication. Allow outbound HTTPS for scholarly API requests. Keep the database, internal API, and Proxmox management ports off the public network.

## Updates and recovery

- Back up PostgreSQL before each release. Run `docker compose exec -T db pg_dump -U postgres -Fc erobo > erobo-$(date +%F).dump` and store encrypted copies separately. Test restoration on a separate instance.
- Run `docker compose up -d --build` after updating source files. Check service health, worker logs, and the latest successful source dates.
- The named volume persists across container replacements. Removing it deletes the catalog. The initialization script creates the application role only on first startup. To rotate credentials, update the database role and deployment secrets together.
- Browser bookmarks and drafts are outside the database backup. Users must export their own drafts.
- When replacing the previous hosted application, provision this stack and verify it before switching traffic. This release does not import legacy Supabase records or run the old Vercel cron routes.
