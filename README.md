# EROBO · E-Research of Budi Utomo

EROBO helps students find scholarly publications, compare emerging topics, and turn reading notes into research proposals. English is the default. Students can switch between Indonesian and English while keeping publication titles and author names in their original form.

[Run locally](#run-locally) · [Deploy with Docker](docs/deployment.md) · [Understand the data](#how-the-catalog-works) · [Run checks](#verification)

![EROBO catalog showing the search interface, subject filters, and research articles](docs/catalog.png)

## From a question to a proposal

1. **Explore the catalog.** Search by title, author, journal, or DOI. Filter by source or sort by publication date. For a broader search, explicitly send a query to Crossref.
2. **Follow a subject.** Select Robotics to explore 25 categories, including Sumobot, humanoids, robot soccer, rovers, and underwater vehicles. Bilingual aliases bring related terms together.
3. **Compare publication trends.** Research Ideas shows two reporting periods, the change in article count, and readings behind each suggested question.
4. **Build a reading list.** Save papers, open publisher records through DOI links, copy references, and export a proposal draft as a text file.

Bookmarks and drafts stay in the current browser profile and origin. Export important drafts before clearing browser storage or changing devices. Verify the publisher record and required citation style before submitting a paper.

## Run locally

Use **Python 3.11** and **Node.js 22 or 24** with npm. SQLite is the default local database. The initial sync requires outbound HTTPS access to the publication indexes.

```sh
git clone https://github.com/Vkzapple/eroboAI.git
cd eroboAI
python -m venv .venv
```

Activate the virtual environment with `.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` in Bash. On systems where Python is installed as `python3`, use that command to create the environment.

```sh
python -m pip install -r backend/requirements.txt
npm ci
npm run build
python -m backend.worker --once
npm start
```

Open [the local catalog](http://127.0.0.1:13131). The launcher prints the actual address if the default port is busy. It runs the web server, API, and scheduler together. Stop them with Ctrl+C before rebuilding. The first sync can take several minutes. Successful imports remain available if another source fails.

### Web development

After the initial sync, run the following commands in separate terminals with the same Python environment and project root.

```sh
python -m uvicorn backend.catalog:app --reload --port 8000
```

```sh
npm run dev
```

The development frontend uses [localhost on port 3000](http://127.0.0.1:3000). Run `python -m backend.worker` separately if you need scheduled updates during development.

## How the catalog works

| Component | Responsibility |
| --- | --- |
| [Next.js and TypeScript](app/) | Indexed catalog search, optional Crossref queries, language preferences, article cards, and local drafts |
| [FastAPI](backend/catalog.py) | Internal catalog snapshots and health checks |
| [Ingestion worker](backend/worker.py) | Scheduled imports, per-source status, retry handling, and DOI deduplication |
| [Discovery](backend/discovery.py) | Subject collections, OpenAlex comparisons, and supporting papers |
| [SQLAlchemy](backend/database.py) | SQLite for local use and PostgreSQL for container deployments |

The worker checks for the next update every six hours starting at midnight in Jakarta. A late start runs outstanding jobs for the current day. The worker retries failed sources after an hour and keeps earlier successful data.

The default six-hour feed covers machine learning, renewable energy, water quality, metallurgy, geology and linguistics. Set `TOPICS` to override this list. [Additional subjects](backend/subjects.py) pair Indonesian search terms with English Crossref queries across engineering, natural sciences, humanities and public policy. For example, searching for *metalurgi* or *metallurgy* returns the same collection, including extractive and powder metallurgy.

The [source adapters](backend/sources.py) collect metadata from Crossref, Europe PMC, OpenAlex, DOAJ, and PubMed. Each regular query samples up to 20 results per topic and source over seven days. DOAJ uses indexing dates for this window. A separate Crossref pass includes journal articles and conference proceedings from the last three years, with additional STEM queries and a hard floor of January 2021 for all subjects. Results are a sample of the literature. A DOI appears once in the catalog and may count toward multiple sources.

### Research Ideas methodology

EROBO compares two consecutive 30-day publication windows ending seven days before collection to allow for indexing delays. It compares topics appearing in the OpenAlex top 100 in both windows. The selection includes four high-volume topics and up to six additional topics with the largest positive changes in article count.

For each topic, EROBO looks for recurring keywords among up to 15 DOI-linked papers. Bilingual templates turn these terms into questions, with up to two papers for further reading. Publication counts can change as indexes update. They measure publication activity and cannot establish research quality, novelty, or public interest.

## Verification

Run these checks from the project root with the Python environment active.

| Command | Coverage |
| --- | --- |
| `npm test` | Isolated ingestion tests, date handling, aliases, retries, and topic ranking |
| `npm run typecheck` | Strict TypeScript validation |
| `npm run format:check` | Prettier checks for the web app and browser tests |
| `python test_stack.py` | Empty remote catalogs and bundled search results on dynamic ports |
| `npm run test:ui` | Playwright Chromium tests at desktop and mobile widths, including language switching, drafts, and robotics filters |

The integration checks require a production build and allocate free ports automatically. Install Chromium with `npx playwright-core install chromium` or set `BROWSER_CHANNEL` to an installed browser channel. For Python style checks, install `ruff==0.17.8` and run `ruff check backend local.py test_*.py` and `ruff format --check backend local.py test_*.py`.

## Deployment

See the [deployment guide](docs/deployment.md) for PostgreSQL initialization, service networking, and backups. The Vercel deployment reads a public metadata snapshot produced by a private Debian worker. Without a remote URL it serves the bundled snapshot.
