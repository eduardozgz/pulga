#!/bin/sh
# The NGINX image runs this file before it starts NGINX.
set -eu

: "${BACKEND_BASE_URL:?BACKEND_BASE_URL is not set. Set it to the public address of the backend, for example https://pulga.example.com/api}"

html=/usr/share/nginx/html

printf 'window.__APP_CONFIG__ = { backendBaseUrl: "%s" };\n' "$BACKEND_BASE_URL" \
  > "$html/config.js"

# The path of FRONTEND_BASE_URL, with a slash at the end: "/" or "/pulga/".
base_path=$(printf '%s\n' "${FRONTEND_BASE_URL:-}" | sed -E 's|^https?://[^/?#]+||; s|/*$|/|')
if ! printf '%s\n' "$base_path" | grep -Eq '^(/[A-Za-z0-9._~-]+)*/$'; then
  printf '%s\n' "FRONTEND_BASE_URL is not valid: $FRONTEND_BASE_URL. Set it to the public address of the application, for example https://pulga.example.com or https://example.com/pulga, with only letters, digits and . _ ~ - in the path." >&2
  exit 1
fi

# The application loads its files relative to this tag.
sed -i "s|<base href=\"[^\"]*\"|<base href=\"$base_path\"|" "$html/index.html"

# A proxy that does not remove the path asks for /pulga/assets/... A link to
# the web root serves the same files under the path.
if [ "$base_path" != / ]; then
  link=$html${base_path%/}
  # After a restart, the link of the previous start is there
  if [ -e "$link" ] && [ ! -L "$link" ]; then
    printf '%s\n' "FRONTEND_BASE_URL: the path $base_path is a file or a folder of the application. Use another path." >&2
    exit 1
  fi
  mkdir -p "${link%/*}"
  ln -sfn "$html" "$link"
fi
