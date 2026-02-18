#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

set -a
source ./.env
set +a

mkdir -p ./.secrets

DOCKER_TTY_ARGS=()
if [ -t 0 ] && [ -t 1 ]; then
  DOCKER_TTY_ARGS=("-it")
fi

docker run --rm "${DOCKER_TTY_ARGS[@]}" \
  --user "$(id -u):$(id -g)" \
  --network host \
  -p "${BOOTSTRAP_PORT_BIND_ADDR:-127.0.0.1}:1410:1410" \
  -v "$PWD/.secrets:/run/bootstrap-secrets" \
  -e OPENEO_EO4EU_URL="${OPENEO_EO4EU_URL}" \
  -e OPENEO_EO4EU_PROVIDER_ID="${OPENEO_EO4EU_PROVIDER_ID}" \
  -e OPENEO_EO4EU_CLIENT_ID="${OPENEO_EO4EU_CLIENT_ID}" \
  -e OPENEO_EO4EU_REFRESH_TOKEN_FILE="/run/bootstrap-secrets/openeo_eo4eu_refresh_token" \
  -e OPENEO_BOOTSTRAP_BIND_HOST="0.0.0.0" \
  -e OPENEO_BOOTSTRAP_BIND_PORT="1410" \
  -e OPENEO_BOOTSTRAP_PUBLIC_CALLBACK="${OPENEO_BOOTSTRAP_PUBLIC_CALLBACK:-http://localhost:1410/callback}" \
  -e HTTP_PROXY="${BOOTSTRAP_PROXY_URL:-http://127.0.0.1:3128}" \
  -e HTTPS_PROXY="${BOOTSTRAP_PROXY_URL:-http://127.0.0.1:3128}" \
  -e NO_PROXY="localhost,127.0.0.1,nginx,backend,frontend,redis,job_queue,squid" \
  openeo-data-service:latest \
  /opt/conda/envs/app/bin/python -m openeo_worker.bootstrap_auth --backend eo4eu --force
echo "EO4EU token written to srcs/.secrets/openeo_eo4eu_refresh_token"
