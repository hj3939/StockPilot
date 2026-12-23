output "artifact_registry_repository" {
  description = "Docker repository for Cloud Build output."
  value       = google_artifact_registry_repository.images.name
}

output "database_connection_name" {
  description = "Cloud SQL instance connection name."
  value       = google_sql_database_instance.stockpilot.connection_name
}

output "backend_url" {
  description = "Backend service URL. Set this as backend_url for the follow-up Terraform apply."
  value       = try(google_cloud_run_v2_service.backend[0].uri, null)
}

output "frontend_url" {
  description = "Frontend service URL. Set this as frontend_origin for the follow-up Terraform apply."
  value       = try(google_cloud_run_v2_service.web[0].uri, null)
}

output "import_job_name" {
  description = "Cloud Run job to migrate the database and import the supplied CSV data."
  value       = try(google_cloud_run_v2_job.import[0].name, null)
}

output "openrouter_secret_name" {
  description = "Secret Manager secret to populate if enabling the assistant."
  value       = google_secret_manager_secret.openrouter_api_key.secret_id
}

output "admin_password_secret_name" {
  description = "Secret Manager secret to populate before creating the first user."
  value       = google_secret_manager_secret.admin_password.secret_id
}

output "runtime_service_account" {
  description = "Service account used by the backend and authorized for the app database."
  value       = google_service_account.runtime.email
}

output "jobs_service_account" {
  description = "Service account used by migration/import and one-off user creation jobs."
  value       = google_service_account.jobs.email
}

output "jobs_image" {
  description = "Jobs image used for migration, import, and user creation."
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/stockpilot/jobs:${var.image_tag}"
}

output "database_url_secret_name" {
  description = "Application database URL secret name."
  value       = google_secret_manager_secret.database_url.secret_id
}
