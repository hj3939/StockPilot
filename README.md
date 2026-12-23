# StockPilot

StockPilot is a synthetic inventory decision-support application built from the supplied CSV data. It includes a monitoring dashboard and an optional MCP/OpenRouter chat assistant.

## Prerequisites

- Docker Desktop or Docker Engine
- Docker Compose
- An OpenRouter API key only for chat

## Quick start

1. Copy `.env.example` to `.env` and replace `POSTGRES_PASSWORD` and `MCP_SERVICE_TOKEN`.
2. Start PostgreSQL and the web application:
   `docker compose up --build`
3. Run migrations and import in the jobs profile:
   `docker compose --profile jobs run --rm jobs`
4. Open `http://localhost:5173`.
5. Create an administrator account:
   `docker compose run --rm jobs uv run --no-sync python -m app.cli create-user --email admin@example.com --password 'replace-with-12-char-password'`

Monitoring runs without the chat profile. Enable chat with:
`docker compose --profile chat up --build backend mcp web`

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
python -m uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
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

## Cloud test deployment

The GCP Terraform configuration provisions Cloud SQL, Artifact Registry, Cloud Run, and a one-off import job. Cloud Build builds the images remotely, so Docker is not required on the developer machine. See [docs/CLOUD_DEPLOYMENT_NEXT_STEPS.md](./docs/CLOUD_DEPLOYMENT_NEXT_STEPS.md) before provisioning: Cloud SQL is billable and remains billable until destroyed.
