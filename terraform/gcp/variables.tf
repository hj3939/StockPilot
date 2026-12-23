variable "project_id" {
  description = "Google Cloud project ID with billing enabled."
  type        = string
}

variable "region" {
  description = "Region used for Cloud Run, Cloud SQL, Cloud Build, and Artifact Registry."
  type        = string
  default     = "us-central1"
}

variable "sql_tier" {
  description = "Cloud SQL machine tier. This is billable for as long as the instance exists."
  type        = string
  default     = "db-custom-1-3840"
}

variable "deploy_app" {
  description = "Create Cloud Run services and the import job after building the images."
  type        = bool
  default     = false
}

variable "image_tag" {
  description = "Image tag already pushed to Artifact Registry by Cloud Build."
  type        = string
  default     = "manual"
}

variable "backend_url" {
  description = "Cloud Run backend URL used by the web proxy; set from the backend_url output."
  type        = string
  default     = "https://backend-not-deployed.invalid"
}

variable "frontend_origin" {
  description = "Exact Cloud Run frontend origin allowed by the backend; set from the frontend_url output."
  type        = string
  default     = "https://frontend-not-deployed.invalid"
}
