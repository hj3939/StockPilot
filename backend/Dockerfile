# syntax=docker/dockerfile:1
FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim AS base
WORKDIR /app
COPY backend/pyproject.toml backend/uv.lock* ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend ./backend
ENV PYTHONPATH=/app/backend

FROM base AS backend
EXPOSE 8000
CMD ["sh", "-c", "uv run --no-sync uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]

FROM base AS jobs
COPY data_csv /app/data_csv
CMD ["uv", "run", "--no-sync", "python", "-m", "app.cli"]

FROM base AS mcp
RUN uv sync --frozen --group chat --no-install-project
EXPOSE 8001
CMD ["uv", "run", "--no-sync", "python", "-m", "mcp_server.server"]
