# Local setup without Docker (Windows)

This guide runs the application directly on Windows. PostgreSQL and the pgvector extension must be installed as local Windows services; the application and database run outside containers.

## 1. Install prerequisites

Install:

- Python 3.11 or 3.12
- Node.js 22 and npm
- Git
- PostgreSQL 15 or later (PostgreSQL 17 is a good match for the Compose configuration)
- pgvector 0.8 or later, built for the same PostgreSQL installation
- UV, the Python project manager

Check the command-line tools from PowerShell:

```powershell
python --version
node --version
npm --version
git --version
psql --version
```

Install UV if it is not already available:

```powershell
python -m pip install --user uv
python -m uv --version
```

If `uv` is not recognized in a new terminal, use `python -m uv` in the commands below or add its installation directory to `PATH`.

### Install pgvector on Windows

The PostgreSQL installer does not necessarily include pgvector. Use the pgvector Windows build instructions for your PostgreSQL version:

1. Install Visual Studio C++ Build Tools, including C++ support.
2. Open **x64 Native Tools Command Prompt for Visual Studio** as Administrator.
3. Set `PGROOT` to the actual PostgreSQL installation directory, then build and install pgvector. Example for PostgreSQL 17:

```cmd
set "PGROOT=C:\Program Files\PostgreSQL\17"
cd %TEMP%
git clone --branch v1.0.0 https://github.com/pgvector/pgvector.git
cd pgvector
nmake /F Makefile.win
nmake /F Makefile.win install
```

See the [official pgvector Windows instructions](https://github.com/pgvector/pgvector#windows) if the build fails or your PostgreSQL version uses a different path.

Confirm PostgreSQL can see the extension:

```powershell
psql -U postgres -h localhost -p 5432 -d postgres -c "SELECT name, default_version FROM pg_available_extensions WHERE name = 'vector';"
```

The query should return one `vector` row. If it returns no rows, pgvector was not installed into the PostgreSQL instance that is running.

## 2. Create a local database

Connect as the PostgreSQL administrator:

```powershell
psql -U postgres -h localhost -p 5432 -d postgres
```

At the `psql` prompt, create a local development user and database, then enable pgvector in that database:

```sql
CREATE ROLE stockpilot LOGIN PASSWORD 'local-dev-password';
CREATE DATABASE stockpilot OWNER stockpilot;
\connect stockpilot
CREATE EXTENSION vector;
\q
```

Use a throwaway password for local development. `CREATE EXTENSION` may require the PostgreSQL administrator, so run it while connected as `postgres`.

## 3. Configure the backend

From the repository root, copy the example environment file:

```powershell
Set-Location 'D:\AASPIRE\project\StockPilot'
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` and set at least:

```dotenv
DATABASE_URL=postgresql+psycopg://stockpilot:local-dev-password@localhost:5432/stockpilot
FRONTEND_ORIGIN=http://localhost:5173
COOKIE_SECURE=false
GROQ_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile
```

Leave `GROQ_API_KEY` blank if you only want to test the monitoring pages. For live assistant answers, create a key at [Groq Console](https://console.groq.com/keys) and add it locally; do not commit the `.env` file.

## 4. Install backend dependencies and initialize the database

Run these commands from the `backend` directory. The working directory matters because backend settings load `.env` from the current directory.

```powershell
Set-Location 'D:\AASPIRE\project\StockPilot\backend'
python -m uv sync --group dev
python -m uv run alembic upgrade head
python -m uv run python -m app.ingestion.load --data-dir ..\data_csv\inventory_assistant_dummy_data
```

The import command validates the CSVs and reports any missing database records. It does not delete database rows absent from the source files. To explicitly delete those rows on a later import, add `--delete-missing`.

Create the first sign-in account:

```powershell
python -m uv run python -m app.cli create-user --email admin@example.com --password 'change-this-local-password'
```

The password must be at least 12 characters.

## 5. Build and run the backend

In the backend terminal:

```powershell
python -m uv run uvicorn app.main:app --reload --reload-dir app --host 127.0.0.1 --port 8000
```

Check the health endpoints in another PowerShell terminal:

```powershell
Invoke-RestMethod http://localhost:8000/health/live
Invoke-RestMethod http://localhost:8000/health/ready
```

Both should report `"status": "ok"`. The readiness response also checks the PostgreSQL connection.

## 6. Install, build, and run the frontend

Open another PowerShell terminal:

```powershell
Set-Location 'D:\AASPIRE\project\StockPilot\frontend'
npm ci
npm run build
npm run dev
```

Open the Vite URL printed in the terminal, normally `http://localhost:5173`. Vite proxies `/api` and `/health` calls to the backend on port 8000.

## 7. Run tests

Backend tests:

```powershell
Set-Location 'D:\AASPIRE\project\StockPilot\backend'
python -m uv run pytest -q
```

Compile check:

```powershell
python -m uv run python -m compileall -q app mcp_server
```

Frontend verification:

```powershell
Set-Location 'D:\AASPIRE\project\StockPilot\frontend'
npm run build
```

There are currently no frontend test files, so the build/type-check is the frontend automated check. The backend test suite includes ingestion validation cases.

## 8. Manual smoke test

1. Visit `http://localhost:5173` and choose **Sign in**.
2. Sign in with the account created above.
3. Open Dashboard, Products, Inventory, Stock transfers, Stores, and Suppliers; confirm data loads.
4. Add a demo product with an opening balance and optional reorder point, then verify it appears in Products and current balances.
5. Transfer available stock between two stores and confirm both balances and the transfer history update.
6. Open an inventory record and confirm the synthetic-data notice and snapshot/history information.
7. Use the floating assistant after sign-in. With `GROQ_API_KEY` blank, it reports that live assistant answers are not configured.
8. Sign out from the account menu and confirm that opening Dashboard sends you to sign-in. After signing in again, close and reopen the browser; the browser-session cookie should require another sign-in.
9. Confirm anonymous access is rejected:

```powershell
try {
  Invoke-RestMethod http://localhost:8000/api/v1/auth/me
} catch {
  $_.Exception.Response.StatusCode
}
```

The expected response status is `401`.

## Optional: embeddings and MCP

The monitoring app and the assistant API do not require the separate MCP process. The assistant API uses the backend's shared query services directly and returns a configuration message if no Groq key is set.

If you want to exercise the embedding job, install the optional chat dependencies from `backend` and run the job after the database migration and CSV import:

```powershell
Set-Location 'D:\AASPIRE\project\StockPilot\backend'
python -m uv sync --group dev --group chat
python -m uv run python -m app.ingestion.embed
```

This downloads the embedding model and PyTorch dependencies and may take several minutes. The migration requires pgvector to be installed and enabled. The separate MCP server is optional for the local UI workflow.

## Common issues

- **`vector` extension not available:** install pgvector into the PostgreSQL instance used by `psql`, then restart PostgreSQL and recheck `pg_available_extensions`.
- **Database connection refused:** confirm the PostgreSQL Windows service is running, the port is correct, and `DATABASE_URL` uses `localhost` rather than the Compose hostname `db`.
- **Settings appear unchanged:** run backend commands from `backend` so `backend\.env` is loaded.
- **Frontend reports API errors:** confirm the backend is listening on port 8000 and the frontend is on port 5173.
- **Login rejects the account:** create it after migrations and database import, and verify that the email and password are correct.

## References

- [Official pgvector project and platform installation instructions](https://github.com/pgvector/pgvector)
- [PostgreSQL downloads](https://www.postgresql.org/download/windows/)
- [UV installation guide](https://docs.astral.sh/uv/getting-started/installation/)
