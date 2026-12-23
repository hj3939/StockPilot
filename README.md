# StockPilot

StockPilot is a synthetic inventory decision-support application built from the supplied CSV data. It includes a monitoring dashboard and an optional MCP/Groq chat assistant.

## Prerequisites

- Docker Desktop or Docker Engine
- Docker Compose
- A Groq API key only for chat

## Quick start

1. Copy `.env.example` to `.env` and replace `POSTGRES_PASSWORD` and `MCP_SERVICE_TOKEN`.
2. Start PostgreSQL and the web application:
   `docker compose up --build`
3. Run migrations and import in the jobs profile:
   `docker compose --profile jobs run --rm jobs`
4. Open `http://localhost:5173`.
5. Create an administrator account:
   `docker compose run --rm jobs uv run --no-sync python -m app.cli create-user --email admin@example.com --password 'replace-with-12-char-password'`

Monitoring runs without the chat profile. Set `GROQ_API_KEY` in `.env` for live assistant responses, then enable chat with:
`docker compose --profile chat up --build backend mcp web`

The built-in assistant calls the MCP service for inventory tools. `search_inventory` uses pgvector semantic search after embeddings have been generated; until then it falls back to bounded SQL text search. Refresh embeddings after each data import using the command below.

Run embeddings after ingestion:
`docker compose --profile chat run --rm mcp uv run --no-sync python -m app.ingestion.embed`

## Data basis

The supplied inventory file has 2,800 rows and one record per product/store pair. Dashboard and inventory counts use the latest record per product and store. In this file, each record is a snapshot. History is unavailable for pairs that do not repeat.

Synthetic fields and estimates are labelled in the UI. `stockout_risk` is the supplied label and is not converted to a probability.

## Local development

For a complete Docker-free Windows setup, see [docs/local_setup.md](./docs/local_setup.md).

Backend:

```bash
cd backend
python -m uv sync --group dev --group chat
python -m uv run uvicorn app.main:app --reload --reload-dir app --host 0.0.0.0 --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

## Operations

- Import explicitly: `python -m app.ingestion.load`
- Delete database rows missing from a new file only with `python -m app.ingestion.load --delete-missing`
- Migration: `alembic upgrade head`
- Health: `/health/live` and `/health/ready`
- No Redis or separate vector database is used.
