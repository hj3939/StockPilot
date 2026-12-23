locals {
  required_services = toset([
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "compute.googleapis.com",
    "iam.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "serviceusage.googleapis.com",
    "sqladmin.googleapis.com",
  ])
  image_root = "${var.region}-docker.pkg.dev/${var.project_id}/stockpilot"
}

resource "google_project_service" "apis" {
  for_each                   = local.required_services
  project                    = var.project_id
  service                    = each.value
  disable_on_destroy         = false
  disable_dependent_services = false
}

resource "google_artifact_registry_repository" "images" {
  project       = var.project_id
  location      = var.region
  repository_id = "stockpilot"
  description   = "StockPilot application images"
  format        = "DOCKER"

  depends_on = [google_project_service.apis]
}

resource "google_sql_database_instance" "stockpilot" {
  project             = var.project_id
  name                = "stockpilot-db"
  region              = var.region
  database_version    = "POSTGRES_16"
  deletion_protection = false

  settings {
    tier              = var.sql_tier
    availability_type = "ZONAL"
    disk_type         = "PD_SSD"
    disk_size         = 10
    disk_autoresize   = true

    backup_configuration {
      enabled = false
    }

    ip_configuration {
      ipv4_enabled = true
    }
  }

  depends_on = [google_project_service.apis]
}

resource "google_sql_database" "stockpilot" {
  project  = var.project_id
  name     = "stockpilot"
  instance = google_sql_database_instance.stockpilot.name
}

resource "random_password" "database_admin" {
  length  = 32
  special = false
}

resource "random_password" "database_app" {
  length  = 32
  special = false
}

resource "google_sql_user" "database_admin" {
  project  = var.project_id
  name     = "postgres"
  instance = google_sql_database_instance.stockpilot.name
  password = random_password.database_admin.result
}

resource "google_sql_user" "database_app" {
  project  = var.project_id
  name     = "stockpilot_app"
  instance = google_sql_database_instance.stockpilot.name
  password = random_password.database_app.result
}

resource "google_secret_manager_secret" "database_url" {
  project   = var.project_id
  secret_id = "stockpilot-database-url"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret" "migration_database_url" {
  project   = var.project_id
  secret_id = "stockpilot-migration-database-url"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret" "openrouter_api_key" {
  project   = var.project_id
  secret_id = "stockpilot-openrouter-api-key"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret" "admin_password" {
  project   = var.project_id
  secret_id = "stockpilot-admin-password"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "database_url" {
  secret      = google_secret_manager_secret.database_url.id
  secret_data = "postgresql+psycopg://stockpilot_app:${random_password.database_app.result}@/stockpilot?host=/cloudsql/${google_sql_database_instance.stockpilot.connection_name}"

  depends_on = [
    google_sql_database.stockpilot,
    google_sql_user.database_app,
  ]
}

resource "google_secret_manager_secret_version" "migration_database_url" {
  secret      = google_secret_manager_secret.migration_database_url.id
  secret_data = "postgresql+psycopg://postgres:${random_password.database_admin.result}@/stockpilot?host=/cloudsql/${google_sql_database_instance.stockpilot.connection_name}"

  depends_on = [
    google_sql_database.stockpilot,
    google_sql_user.database_admin,
  ]
}

resource "google_service_account" "runtime" {
  project      = var.project_id
  account_id   = "stockpilot-runtime"
  display_name = "StockPilot Cloud Run application"
}

resource "google_service_account" "jobs" {
  project      = var.project_id
  account_id   = "stockpilot-jobs"
  display_name = "StockPilot Cloud Run jobs"
}

resource "google_service_account" "web" {
  project      = var.project_id
  account_id   = "stockpilot-web"
  display_name = "StockPilot Cloud Run web proxy"
}

resource "google_project_iam_member" "runtime_cloudsql" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_project_iam_member" "jobs_cloudsql" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.jobs.email}"
}

resource "google_secret_manager_secret_iam_member" "runtime_database_url" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.database_url.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_secret_manager_secret_iam_member" "runtime_openrouter_key" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.openrouter_api_key.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_secret_manager_secret_iam_member" "jobs_database_url" {
  for_each = {
    application = "stockpilot-database-url"
    migration   = "stockpilot-migration-database-url"
    admin       = "stockpilot-admin-password"
  }
  project   = var.project_id
  secret_id = each.value
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.jobs.email}"
}

resource "google_cloud_run_v2_service" "backend" {
  count               = var.deploy_app ? 1 : 0
  project             = var.project_id
  name                = "stockpilot-backend"
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false

  template {
    service_account = google_service_account.runtime.email

    scaling {
      min_instance_count = 0
      max_instance_count = 3
    }

    containers {
      image = "${local.image_root}/backend:${var.image_tag}"

      ports {
        container_port = 8080
      }

      env {
        name  = "FRONTEND_ORIGIN"
        value = var.frontend_origin
      }

      env {
        name  = "COOKIE_SECURE"
        value = "true"
      }

      env {
        name  = "OPENROUTER_MODEL"
        value = "openrouter/free"
      }

      env {
        name  = "OPENROUTER_API_KEY"
        value = ""
      }

      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.database_url.secret_id
            version = "latest"
          }
        }
      }

      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }
    }

    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [google_sql_database_instance.stockpilot.connection_name]
      }
    }
  }

  depends_on = [
    google_project_iam_member.runtime_cloudsql,
    google_secret_manager_secret_iam_member.runtime_database_url,
    google_secret_manager_secret_iam_member.runtime_openrouter_key,
    google_project_service.apis,
  ]
}

resource "google_cloud_run_v2_service" "web" {
  count               = var.deploy_app ? 1 : 0
  project             = var.project_id
  name                = "stockpilot-web"
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false

  template {
    service_account = google_service_account.web.email

    scaling {
      min_instance_count = 0
      max_instance_count = 3
    }

    containers {
      image = "${local.image_root}/frontend:${var.image_tag}"

      ports {
        container_port = 80
      }

      env {
        name  = "BACKEND_URL"
        value = var.backend_url
      }

      env {
        name  = "NGINX_ENVSUBST_FILTER"
        value = "^BACKEND_URL$"
      }
    }
  }

  depends_on = [google_project_service.apis]
}

resource "google_cloud_run_v2_service_iam_member" "backend_public" {
  count    = var.deploy_app ? 1 : 0
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.backend[0].name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_service_iam_member" "web_public" {
  count    = var.deploy_app ? 1 : 0
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.web[0].name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_job" "import" {
  count               = var.deploy_app ? 1 : 0
  project             = var.project_id
  name                = "stockpilot-import"
  location            = var.region
  deletion_protection = false

  template {
    template {
      service_account = google_service_account.jobs.email

      containers {
        image   = "${local.image_root}/jobs:${var.image_tag}"
        command = ["sh", "-c"]
        args = [
          "uv run --no-sync alembic -c backend/alembic.ini upgrade head && uv run --no-sync python -m app.ingestion.load --data-dir /app/data_csv/inventory_assistant_dummy_data && uv run --no-sync python -m app.cli grant-runtime-role"
        ]

        env {
          name = "DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.migration_database_url.secret_id
              version = "latest"
            }
          }
        }

        volume_mounts {
          name       = "cloudsql"
          mount_path = "/cloudsql"
        }
      }

      volumes {
        name = "cloudsql"
        cloud_sql_instance {
          instances = [google_sql_database_instance.stockpilot.connection_name]
        }
      }
    }
  }

  depends_on = [
    google_project_iam_member.jobs_cloudsql,
    google_secret_manager_secret_iam_member.jobs_database_url,
  ]
}
