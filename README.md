# StockPilot

StockPilot is an inventory monitoring and operations application. It combines imported inventory snapshots with operational product and store balances, stock transfers, store risk summaries, and an inventory assistant.

## Features

- Dashboard with live operational stock metrics and separately labeled snapshot risk metrics.
- Inventory search, filters, record details, and snapshot history.
- Product catalog with product creation, store selection, opening quantity, and optional reorder point.
- Store-to-store stock transfers with current balances and transfer history.
- Store and supplier summaries.
- Floating assistant on signed-in pages, with a full assistant view and links to cited inventory records.
- User sign-in with server-side sessions, CSRF protection, and browser-session cookies.

## Architecture

| Area | Technology and responsibility |
| --- | --- |
| Web client | React 19, TypeScript, Vite, and React Router in `frontend/`. |
| API | FastAPI, SQLAlchemy, and Pydantic in `backend/app/`. |
| Database | PostgreSQL. Alembic manages schema changes. |
| Vector support | The PostgreSQL `vector` extension and pgvector column/index are prepared for optional assistant embedding workflows. |
| Ingestion | `backend/app/ingestion/load.py` validates CSV files and imports stores, suppliers, inventory snapshots, products, and initial operational balances. |
| Authentication | Password hashes and hashed session tokens are stored in PostgreSQL. State-changing requests use a CSRF cookie/header pair. |
| Assistant | The UI calls the authenticated assistant API. With `GROQ_API_KEY` configured, the backend uses bounded SQL tools over inventory data. Without a key, it returns a setup message. |
| Optional MCP | `backend/mcp_server/` exposes read-only inventory tools using the same database and query services. It is not needed to run the web application. |

The database keeps two kinds of stock data. `inventory_records` are dated imported snapshots used for historical context and risk estimates. `inventory_balances` are current product/store quantities used for operational totals and transfers. A transfer updates balances and writes to `stock_transfers`; it does not rewrite snapshot history.

The built-in assistant calls the MCP service for inventory tools. `search_inventory` uses pgvector semantic search after embeddings have been generated; until then it falls back to bounded SQL text search. Refresh embeddings after each data import using the command below.

Run embeddings after ingestion:
`docker compose --profile chat run --rm mcp uv run --no-sync python -m app.ingestion.embed`

## Run locally without Docker

This workflow runs PostgreSQL, the FastAPI backend, and the Vite frontend directly on your machine. It is written for PowerShell, but the commands can be adapted for other shells.

### Prerequisites

- Python 3.11 or 3.12
- Node.js 22 and npm
- PostgreSQL 15 or later with pgvector 0.8 or later installed (the Compose setup uses PostgreSQL 17)
- [uv](https://docs.astral.sh/uv/)
- Git

Check the installed tools:

```powershell
python --version
node --version
npm --version
psql --version
uv --version
```

The `vector` extension must be available to the local PostgreSQL server. The pgvector project documents [Windows installation](https://github.com/pgvector/pgvector#windows); see the [Windows local setup guide](./docs/local_setup.md) for installation details and troubleshooting.

### 1. Create a local database

Connect to PostgreSQL as an administrator and create a dedicated development role and database. Replace the example password with a local development password; use a different password for the StockPilot application account.

```powershell
psql -U postgres -h localhost -p 5432 -d postgres
```

At the `psql` prompt:

```sql
CREATE ROLE stockpilot LOGIN PASSWORD 'change-this-db-password';
CREATE DATABASE stockpilot OWNER stockpilot;
\connect stockpilot
CREATE EXTENSION vector;
\q
```

If the role or database already exists, keep it and confirm the login credentials and database ownership instead of creating duplicates.

### 2. Configure backend settings

From the repository root, create the ignored local environment file from the backend template if you do not already have one:

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
```

Edit `backend/.env` and set the local PostgreSQL URL and frontend origin:

```dotenv
DATABASE_URL=postgresql+psycopg://stockpilot:change-this-db-password@localhost:5432/stockpilot
FRONTEND_ORIGIN=http://localhost:5173
COOKIE_SECURE=false
GROQ_API_KEY=
```

Keep real credentials in ignored `.env` files; do not commit them. Leave `GROQ_API_KEY` blank to run without live assistant answers. Add a valid key locally to enable the Groq-backed assistant.

The backend reads `.env` from its current working directory, so run backend commands from `backend/` as shown below. The root `.env.example` is for Docker Compose and uses the Compose database hostname; `backend/.env.example` is for a direct local run.

### 3. Install backend dependencies, migrate, and import data

```powershell
Set-Location backend
uv sync --group dev
uv run alembic upgrade head
uv run python -m app.ingestion.load --data-dir ..\data_csv\inventory_assistant_dummy_data
```

The importer validates the files, upserts stores, suppliers, and inventory snapshots, and creates missing catalog and starting balance rows. It does not reset an existing operational balance during later imports. Inventory snapshot rows absent from the source file are only deleted when `--delete-missing` is explicitly passed.

Create the first application account:

```powershell
uv run python -m app.cli create-user --email admin@example.com --password 'change-this-app-password'
```

Passwords must contain at least 12 characters. The example application password is separate from the PostgreSQL password; replace both examples with local-only credentials.

### 4. Run the backend

In the `backend/` terminal:

```powershell
uv run uvicorn app.main:app --reload --reload-dir app --host 127.0.0.1 --port 8000
```

Check that the API is ready in another terminal:

```powershell
Invoke-RestMethod http://localhost:8000/health/live
Invoke-RestMethod http://localhost:8000/health/ready
```

Both endpoints should report `status: ok`; readiness also checks the database connection.

### 5. Run the frontend

In a separate terminal from the repository root:

```powershell
Set-Location frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open `http://localhost:5173`. Vite proxies `/api` and `/health` requests to the backend on port 8000. For a production-like frontend build, use `npm run build`.

### 6. Sign in and use the application

Sign in with the account created above. The application has a Products page for catalog entries and opening balances, and a Stock transfers page for moving available quantities between stores. The floating assistant is available after sign-in. The session cookie normally expires when the browser session ends, though browser session-restore settings may preserve it.

## Docker Compose

Docker is optional. For the container workflow, use the root `.env.example` as the template and change its development credentials before starting:

```powershell
Copy-Item .env.example .env
```

Then set a matching `POSTGRES_PASSWORD` and `DATABASE_URL` in `.env`, and start the database and application:

```powershell
docker compose up --build -d
docker compose --profile jobs run --build --rm jobs
```

The one-off `jobs` service runs Alembic migrations and the CSV import. Run it again after deploying a new migration or when intentionally reimporting the supplied data. Create a user with:

```powershell
docker compose --profile jobs run --rm jobs uv run --no-sync python -m app.cli create-user --email admin@example.com --password 'change-this-local-password'
```

Open `http://localhost:5173`. The optional MCP service can be started with `docker compose --profile chat up --build -d mcp` after configuring its environment.

## Common development commands

Run from the `backend/` directory unless stated otherwise:

```powershell
uv run alembic upgrade head
uv run python -m app.ingestion.load --data-dir ..\data_csv\inventory_assistant_dummy_data
uv run pytest -q
```

Frontend commands, from `frontend/`:

```powershell
npm run dev -- --host 127.0.0.1
npm run build
```

The frontend build runs the TypeScript project check before producing the production bundle. There are currently no frontend test files; backend regression tests are run with `uv run pytest -q`.

Do not use `--delete-missing` for routine ingestion; it intentionally removes inventory snapshot rows not present in the input files. Create a new Alembic revision for schema changes and apply it with `uv run alembic upgrade head` before deploying code that depends on it.

## Data and assistant notes

- The supplied CSV data is synthetic and should not be treated as live business inventory.
- Snapshot risk, priority, and stock-cover views describe imported records. Operational quantity cards describe mutable store/product balances.
- The assistant’s record sources refer to inventory snapshots. It does not change balances or perform transfers.
- The base assistant API does not require embeddings to answer its supported SQL queries. The separate embedding job is optional and requires the `chat` dependency group.
- There is no Redis service or separate vector database.

Optional embedding setup, from `backend/`, after migrations and ingestion:

```powershell
uv sync --group dev --group chat
uv run python -m app.ingestion.embed
```

This downloads the sentence-transformers model and PyTorch dependencies. The MCP server is also optional and is not needed by the browser application.
