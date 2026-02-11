#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

EO4EU_FILE="./.secrets/openeo_eo4eu_refresh_token"
CDSE_FILE="./.secrets/openeo_cdse_refresh_token"

if [ ! -s "$EO4EU_FILE" ]; then
  echo "Missing or empty: $EO4EU_FILE"
  exit 1
fi

if [ ! -s "$CDSE_FILE" ]; then
  echo "Missing or empty: $CDSE_FILE"
  exit 1
fi

docker secret rm openeo_eo4eu_refresh_token >/dev/null 2>&1 || true
docker secret create openeo_eo4eu_refresh_token "$EO4EU_FILE"

docker secret rm openeo_cdse_refresh_token >/dev/null 2>&1 || true
docker secret create openeo_cdse_refresh_token "$CDSE_FILE"

echo "Swarm secrets upserted."

