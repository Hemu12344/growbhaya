#!/usr/bin/env bash
# Invoked only by the separate, manually deployed review service.
set -euo pipefail
[[ "$RENDER_SERVICE_NAME" == growbhaya-stage-v2 && "$RENDER_GIT_BRANCH" == feature/isolated-v2-stage ]]
[[ "$PILOT_APPROVED_REVISION" == "$RENDER_GIT_COMMIT" && "$RENDER_GIT_COMMIT" =~ ^[a-f0-9]{40}$ ]]
[[ "$RENDER_EXTERNAL_URL" =~ ^https://growbhaya-stage-v2(-[a-z0-9]+)?\.onrender\.com$ ]]
(
  cd client
  npm ci --include=dev --no-audit --no-fund
  AWS_COMMIT_ID="$RENDER_GIT_COMMIT" VITE_PREVIEW_API_URL="$RENDER_EXTERNAL_URL/api" \
    VITE_API_URL=/api VITE_GROWBHAYA_V2=true VITE_QUICK_SIGNUP=true VITE_GROWBHAYA_STUDIO=true npm run build
)
(
  cd server
  npm ci --omit=dev --ignore-scripts --no-audit --no-fund
  archive=mongodb-linux-x86_64-debian12-8.0.26
  folder=$(mktemp -d)
  curl --fail --silent --show-error --retry 3 --max-time 180 \
    "https://fastdl.mongodb.org/linux/$archive.tgz" -o "$folder/server.tgz"
  echo "984437f62f624616aeddeca74622ac39c7a236fd211cbe0dde3ff1d0a8fa0057  $folder/server.tgz" | sha256sum -c -
  tar -xzf "$folder/server.tgz" --strip-components=2 -C node_modules "$archive/bin/mongod"
  node_modules/mongod --version
)
