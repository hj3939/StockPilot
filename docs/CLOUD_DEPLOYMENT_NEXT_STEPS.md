# GCP cloud test deployment: next steps

The repository now includes Terraform for Google Cloud, a Cloud Build configuration, and a Cloud Run import job. This allows remote image builds without installing Docker locally.

**No cloud resources have been created by this change.** Terraform creates billable resources only when you run `terraform apply`. The Cloud SQL instance continues to incur charges while it exists, even when the application is idle. Check the [Google Cloud Pricing Calculator](https://cloud.google.com/products/calculator) before proceeding.

## What this setup provisions

- Cloud SQL for PostgreSQL 16, with the pgvector extension enabled by the migration
- Artifact Registry for application images
- Cloud Run backend and web services
- A Cloud Run job for migrations, CSV import, and granting least-privilege app table access
- Secret Manager entries for database URLs, an initial user password, and an optional OpenRouter key
- Separate service accounts for app runtime, jobs, and the web proxy

The backend runs as `stockpilot_app`, not the database administrator. Migration/import jobs use the PostgreSQL admin URL because the migration enables pgvector and creates schema objects.

## Before provisioning

1. Create or select a Google Cloud project and link a billing account.
2. Install the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) and [Terraform](https://developer.hashicorp.com/terraform/install).
3. Sign in and configure Application Default Credentials in PowerShell:

   ```powershell
   gcloud auth login
   gcloud auth application-default login
   gcloud config set project YOUR_PROJECT_ID
   ```

4. Ensure your Google identity can enable APIs, create Cloud SQL/Cloud Run/Artifact Registry resources, and grant IAM roles. Organization policies may prohibit public Cloud Run services or `allUsers` invoker bindings.
5. From the repository root, copy the example variables file and edit it with the project ID:

   ```powershell
   Copy-Item terraform\gcp\terraform.tfvars.example terraform\gcp\terraform.tfvars
   notepad terraform\gcp\terraform.tfvars
   ```

   Keep `terraform.tfvars` private; it is ignored by Git.

## Provision base infrastructure

Run Terraform from its configuration directory:

```powershell
Set-Location 'D:\AASPIRE\project\StockPilot\terraform\gcp'
terraform init
terraform fmt -check
terraform validate
terraform plan -out=infra.tfplan
terraform apply infra.tfplan
```

The initial apply creates the database, secret entries, service accounts, and image repository. It does not create Cloud Run services yet. Terraform state contains generated database passwords and database connection strings; do not commit or share the state file or plan file. For team use, configure a secured remote Terraform state backend before applying.

## Build images remotely

Return to the repository root and ask Cloud Build to build and push the images. Docker does not need to be installed locally.

```powershell
Set-Location 'D:\AASPIRE\project\StockPilot'
$region = 'us-central1'
gcloud builds submit --config cloudbuild.yaml --substitutions="_REGION=$region,_REPOSITORY=stockpilot,_TAG=manual" .
```

Use the same region as `terraform.tfvars`. If the build cannot push to Artifact Registry, grant the Cloud Build service account Artifact Registry Writer access to the project repository, then rerun the build.

## Deploy the services

From `terraform\gcp`, create the Cloud Run services and import job:

```powershell
Set-Location 'D:\AASPIRE\project\StockPilot\terraform\gcp'
terraform apply -var="deploy_app=true" -var="image_tag=manual"
```

The first apply uses placeholder URLs so it can create both services. Read the resulting service URLs and apply again with the real values:

```powershell
$backendUrl = terraform output -raw backend_url
$frontendUrl = terraform output -raw frontend_url
terraform apply -var="deploy_app=true" -var="image_tag=manual" -var="backend_url=$backendUrl" -var="frontend_origin=$frontendUrl"
```

This second apply configures the web proxy to reach the backend and configures the backend's origin check and CORS policy for the browser URL.

## Migrate and load data

The import job runs migrations, imports the three supplied CSVs, and grants the runtime database role access to the created tables:

```powershell
gcloud run jobs execute stockpilot-import --region us-central1 --wait
```

Review the job logs and ensure the import reports 2,800 inventory records, 20 suppliers, and 20 stores.

## Create the first login account securely

1. In Google Cloud Console, open **Secret Manager** and add a version to `stockpilot-admin-password`. Use a unique password of at least 12 characters.
2. Create a one-off user-creation job from the already-built jobs image. Replace the project ID, region, tag, and email as needed:

   ```powershell
   $projectId = 'YOUR_PROJECT_ID'
   $region = 'us-central1'
   gcloud run jobs create stockpilot-create-user `
     --image "$region-docker.pkg.dev/$projectId/stockpilot/jobs:manual" `
     --region $region `
     --service-account "stockpilot-jobs@$projectId.iam.gserviceaccount.com" `
     --set-cloudsql-instances "${projectId}:${region}:stockpilot-db" `
     --set-secrets "DATABASE_URL=stockpilot-database-url:latest,STOCKPILOT_ADMIN_PASSWORD=stockpilot-admin-password:latest" `
     --command uv `
     --args run,--no-sync,python,-m,app.cli,create-user,--email,admin@example.com
   ```

3. Execute it:

   ```powershell
   gcloud run jobs execute stockpilot-create-user --region $region --wait
   ```

The password is read from Secret Manager by the job and is not placed in shell history or the job command arguments. Delete the one-off job after it succeeds if you do not need it again.

## Configure the optional assistant

The monitoring app works without an OpenRouter key. To enable chat:

1. Add an OpenRouter API key version to `stockpilot-openrouter-api-key` in Secret Manager.
2. Update the backend service to read it:

   ```powershell
   gcloud run services update stockpilot-backend `
     --region us-central1 `
     --update-secrets OPENROUTER_API_KEY=stockpilot-openrouter-api-key:latest
   ```

`openrouter/free` is the configured model route. Availability and rate limits depend on OpenRouter and its current free-tier providers. Use only demo data unless the provider's data-handling terms have been reviewed.

The standalone MCP service and embedding job are not deployed by this Terraform configuration; the current UI assistant endpoint calls the shared backend services directly.

## Verify the cloud application

1. Open the `frontend_url` output in a browser.
2. Sign in using the created user.
3. Check Dashboard, Inventory, Stores, and Suppliers.
4. Check health through the web origin:

   ```powershell
   $frontendUrl = terraform output -raw frontend_url
   Invoke-RestMethod "$frontendUrl/health/live"
   Invoke-RestMethod "$frontendUrl/health/ready"
   ```

5. Confirm an anonymous API call is rejected with HTTP 401:

   ```powershell
   try {
     Invoke-RestMethod "$frontendUrl/api/v1/auth/me"
   } catch {
     $_.Exception.Response.StatusCode
   }
   ```

6. Run code-level checks locally (these do not require local PostgreSQL):

   ```powershell
   Set-Location 'D:\AASPIRE\project\StockPilot\backend'
   python -m uv sync --group dev
   python -m uv run pytest -q
   Set-Location 'D:\AASPIRE\project\StockPilot\frontend'
   npm ci
   npm run build
   ```

## Important limitations and follow-up hardening

- This is a temporary test environment, not a production deployment. Both Cloud Run services are publicly invokable; application authentication protects data endpoints, but login rate limiting and production abuse controls are not yet implemented.
- The database administrator URL is available only to the jobs service account. The backend uses a separate database user with table-level privileges.
- Backups are disabled and the Cloud SQL instance is zonal. Do not store important or real business data here.
- Configure budget alerts, review billing, and destroy the resources when testing is finished.
- For production, add HTTPS custom-domain/load-balancer configuration if needed, rate limits, secure remote Terraform state, backups/restore tests, monitoring/alerts, secret rotation, and a restricted MCP deployment if MCP becomes part of the serving path.
- The frontend currently has no automated test files; the production build/type-check is its automated check.

## Tear down

From `terraform\gcp`, remove Terraform-managed resources when done:

```powershell
terraform destroy
```

Review the plan carefully before confirming. This deletes the Cloud SQL instance and its data, Cloud Run services/jobs, Artifact Registry repository, and Secret Manager secrets. Keep the Terraform state if you may need it to manage or destroy the deployment later.
