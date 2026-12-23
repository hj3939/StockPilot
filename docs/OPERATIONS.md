# Operations

## Environment

Copy `.env.example` to `.env`. Never commit secrets.

Required:

- `POSTGRES_PASSWORD`
- `DATABASE_URL`
- `FRONTEND_ORIGIN`
- `MCP_SERVICE_TOKEN`
- `GROQ_API_KEY` for chat
- `GROQ_MODEL=llama-3.3-70b-versatile`

## Deployment sequence

1. Start PostgreSQL and wait for its health check.
2. Run Alembic migrations.
3. Run ingestion explicitly.
4. Start the backend and web containers.
5. Add the `chat` profile only when needed.
6. Run the embedding job after ingestion.

## Assistant prompt

The assistant's system prompt is maintained in [assistant.yml](../backend/app/prompts/assistant.yml). It controls response style and tool-use guidance; tool definitions and response data remain in the backend code. Rebuild or restart the backend after editing the prompt.

## Authentication

Users are created by the CLI only. Passwords use Argon2id. Sessions use hashed tokens in HttpOnly cookies. State-changing requests require the CSRF cookie/header pair.

## Data safety

Ingestion validates the supplied files and reports referential and formula problems. Missing database inventory rows are reported and deleted only with the explicit `--delete-missing` flag.
