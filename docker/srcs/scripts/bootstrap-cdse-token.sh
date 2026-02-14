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
  --network solarscout_skynet \
  -v "$PWD/.secrets:/run/bootstrap-secrets" \
  -e OPENEO_CDSE_URL="${OPENEO_CDSE_URL}" \
  -e OPENEO_CDSE_REFRESH_TOKEN_FILE="/run/bootstrap-secrets/openeo_cdse_refresh_token" \
  -e HTTP_PROXY="http://squid:3128" \
  -e HTTPS_PROXY="http://squid:3128" \
  -e NO_PROXY="localhost,127.0.0.1,nginx,backend,frontend,redis,job_queue,squid" \
  openeo-data-service:latest \
  /opt/conda/envs/app/bin/python -m openeo_worker.bootstrap_auth --backend cdse --force

echo "CDSE token written to srcs/.secrets/openeo_cdse_refresh_token"
