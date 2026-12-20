variable "environment" {
  type = string
}

variable "domain_name" {
  type    = string
  default = "jobnet-platform.com"
}

variable "lambda_zip_path" {
  type        = string
  description = "Path to the lambda zip file"
}

variable "auth_secret" {
  type        = string
  sensitive   = true
  description = "NextAuth/Auth.js session encryption secret"
}

variable "vapid_public_key" {
  type        = string
  default     = ""
  description = "VAPID public key exposed to the browser for Web Push"
}

variable "app_origin" {
  type        = string
  default     = "https://dsty3j5u0b31g.cloudfront.net"
  description = "Public frontend origin used by NextAuth"
}
