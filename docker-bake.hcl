variable "TAG" {
  default = "latest"
}

group "default" {
  targets = ["frontend", "backend", "worker", "gc"]
}

# Base image
variable "BASE_IMAGE_NAME" {
  default = "base"
}

target "base" {
  dockerfile = "Dockerfile"
  target = "base"
  pull = true
  tags = ["${BASE_IMAGE_NAME}:${TAG}"]
  cache-from = ["${BASE_IMAGE_NAME}:cache"]
  cache-to = ["type=registry,mode=max,ref=${BASE_IMAGE_NAME}:cache"]
}

# Full image
variable "FULL_IMAGE_NAME" {
  default = "full"
}

target "full" {
  dockerfile = "Dockerfile"
  target = "full"
  pull = true
  tags = ["${FULL_IMAGE_NAME}:${TAG}"]
  cache-from = ["${FULL_IMAGE_NAME}:cache"]
  cache-to = ["type=registry,mode=max,ref=${FULL_IMAGE_NAME}:cache"]
}

# frontend
variable "FRONTEND_IMAGE_NAME" {
  default = "frontend"
}

# Public address of the backend. Vite puts it in the frontend bundle at build
# time. The frontend build stops if it is empty.
variable "VITE_BACKEND_BASE_URL" {
  default = ""
}

target "frontend" {
  context = "./apps/frontend"
  dockerfile = "Dockerfile"
  args = {
    BASE_IMAGE_NAME = "${BASE_IMAGE_NAME}"
    FULL_IMAGE_NAME = "${FULL_IMAGE_NAME}"
    TAG = "${TAG}"
    VITE_BACKEND_BASE_URL = "${VITE_BACKEND_BASE_URL}"
  }
  pull = true
  tags = ["${FRONTEND_IMAGE_NAME}:${TAG}"]
  cache-from = ["${FRONTEND_IMAGE_NAME}:cache"]
  cache-to = ["type=registry,mode=max,ref=${FRONTEND_IMAGE_NAME}:cache"]
}

# BACKEND
variable "BACKEND_IMAGE_NAME" {
  default = "backend"
}

target "backend" {
  context = "./apps/backend"
  dockerfile = "Dockerfile"
  args = {
    BASE_IMAGE_NAME = "${BASE_IMAGE_NAME}"
    FULL_IMAGE_NAME = "${FULL_IMAGE_NAME}"
    TAG = "${TAG}"
  }
  pull = true
  tags = ["${BACKEND_IMAGE_NAME}:${TAG}"]
  cache-from = ["${BACKEND_IMAGE_NAME}:cache"]
  cache-to = ["type=registry,mode=max,ref=${BACKEND_IMAGE_NAME}:cache"]
}

# WORKER
variable "WORKER_IMAGE_NAME" {
  default = "worker"
}

target "worker" {
  context = "./apps/worker"
  dockerfile = "Dockerfile"
  args = {
    BASE_IMAGE_NAME = "${BASE_IMAGE_NAME}"
    FULL_IMAGE_NAME = "${FULL_IMAGE_NAME}"
    TAG = "${TAG}"
  }
  pull = true
  tags = ["${WORKER_IMAGE_NAME}:${TAG}"]
  cache-from = ["${WORKER_IMAGE_NAME}:cache"]
  cache-to = ["type=registry,mode=max,ref=${WORKER_IMAGE_NAME}:cache"]
}

# GC
variable "GC_IMAGE_NAME" {
  default = "gc"
}

target "gc" {
  context = "./apps/gc"
  dockerfile = "Dockerfile"
  args = {
    BASE_IMAGE_NAME = "${BASE_IMAGE_NAME}"
    FULL_IMAGE_NAME = "${FULL_IMAGE_NAME}"
    TAG = "${TAG}"
  }
  pull = true
  tags = ["${GC_IMAGE_NAME}:${TAG}"]
  cache-from = ["${GC_IMAGE_NAME}:cache"]
  cache-to = ["type=registry,mode=max,ref=${GC_IMAGE_NAME}:cache"]
}