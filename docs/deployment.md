# Deploying EROBO

## Vercel and a private Debian worker

Next.js serves the bundled catalog until a public snapshot URL is configured. The Debian VM needs outbound HTTPS only. Keep SSH private. A working SQLite database stays in the worker directory and is never published.

1. Copy `backend/` and the two scripts from `deploy/` into `~/erobo`. Create a Python virtual environment at `~/erobo/venv` and install the backend requirements. Run `sh refresh.sh` there to verify the first collection.
2. On a UTC host with cron and flock, run `sh install-cron.sh` as the worker user. Collection starts every six hours at 05:00, 11:00, 17:00 and 23:00 UTC. Check `refresh.log` and `refresh.previous.log`. A failed run leaves the last published snapshot in place. Run manually after downtime.
3. In Supabase create a dedicated public bucket named `erobo-catalog` and a confirmed Auth user for the worker. Restrict Storage policies on `storage.objects` to authenticated SELECT, INSERT and UPDATE for that user and object. Use the expression below for USING on reads and updates and WITH CHECK on inserts and updates. Replace the UUID with the worker's Auth ID. Check for overlapping write policies.

   ```sql
   bucket_id = 'erobo-catalog' AND name = 'catalog.json'
     AND auth.uid() = '<worker-uuid>'::uuid
   ```
4. Store shell-quoted assignments for `EROBO_PUBLISHABLE_KEY`, `EROBO_WRITER_EMAIL`, `EROBO_WRITER_PASSWORD` and `EROBO_CATALOG_URL` in the worker's private `~/erobo/.env` (mode 600). The URL is `https://<project>.supabase.co/storage/v1/object/public/erobo-catalog/catalog.json`. Run `sh refresh.sh --export-only` to publish and verify the public JSON before setting only `EROBO_CATALOG_URL` in Vercel and redeploying.
5. Verify `/papers` after the five-minute application cache expires. An empty items array is authoritative. Connection failures fall back to the bundled data.

### Optional systemd timer

For hosts managed by an administrator, the example service and timer in `deploy/` can replace cron. Use only one scheduler. The units expect a dedicated `erobo` user, code under `/opt/erobo`, a virtual environment at `/opt/erobo/.venv`, and a root-owned `/etc/erobo.env` with the four publication settings. The service stores SQLite in `/var/lib/erobo`. Enable the timer only after testing the service manually.

## Docker Compose alternative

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
