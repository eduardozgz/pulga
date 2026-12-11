#!/bin/sh
# The NGINX image runs this file before it starts NGINX.
set -eu

: "${BACKEND_BASE_URL:?BACKEND_BASE_URL is not set. Set it to the public address of the backend, for example https://pulga.example.com/api}"

printf 'window.__PULGA_CONFIG__ = { backendBaseUrl: "%s" };\n' "$BACKEND_BASE_URL" \
  > /usr/share/nginx/html/config.js
