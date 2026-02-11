#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

set -a
source ./.env
set +a

mkdir -p ./.secrets

docker run --rm -it \
  --user "$(id -u):$(id -g)" \
  --network host \
  -v "$PWD/.secrets:/run/bootstrap-secrets" \
  -e OPENEO_EO4EU_URL="${OPENEO_EO4EU_URL}" \
  -e OPENEO_EO4EU_PROVIDER_ID="${OPENEO_EO4EU_PROVIDER_ID}" \
  -e OPENEO_EO4EU_CLIENT_ID="${OPENEO_EO4EU_CLIENT_ID}" \
  -e OPENEO_EO4EU_REFRESH_TOKEN_FILE="/run/bootstrap-secrets/openeo_eo4eu_refresh_token" \
  openeo-data-service:latest \
  /opt/conda/envs/app/bin/python -m openeo_worker.bootstrap_auth --backend eo4eu --force

echo "EO4EU token written to srcs/.secrets/openeo_eo4eu_refresh_token"
