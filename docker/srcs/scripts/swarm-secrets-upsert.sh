#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

EO4EU_FILE="./.secrets/openeo_eo4eu_refresh_token"
CDSE_FILE="./.secrets/openeo_cdse_refresh_token"
CDSE_ZIPPER_FILE="./.secrets/openeo_cdse_refresh_token_zipper"
CDSE_ZIPPER_USER_FILE="./.secrets/openeo_cdse_zipper_username"
CDSE_ZIPPER_PASS_FILE="./.secrets/openeo_cdse_zipper_password"

if [ ! -s "$EO4EU_FILE" ]; then
  echo "Missing or empty: $EO4EU_FILE"
  exit 1
fi

if [ ! -s "$CDSE_FILE" ]; then
  echo "Missing or empty: $CDSE_FILE"
  exit 1
fi

if [ ! -s "$CDSE_ZIPPER_FILE" ]; then
  echo "Missing or empty: $CDSE_ZIPPER_FILE"
  exit 1
fi

docker secret rm openeo_eo4eu_refresh_token >/dev/null 2>&1 || true
docker secret create openeo_eo4eu_refresh_token "$EO4EU_FILE"

docker secret rm openeo_cdse_refresh_token >/dev/null 2>&1 || true
docker secret create openeo_cdse_refresh_token "$CDSE_FILE"

docker secret rm openeo_cdse_refresh_token_zipper >/dev/null 2>&1 || true
docker secret create openeo_cdse_refresh_token_zipper "$CDSE_ZIPPER_FILE"

# Optional: zipper password-grant fallback secrets.
# If both files exist and are non-empty, upsert them as swarm secrets.
if [ -s "$CDSE_ZIPPER_USER_FILE" ] && [ -s "$CDSE_ZIPPER_PASS_FILE" ]; then
  docker secret rm openeo_cdse_zipper_username >/dev/null 2>&1 || true
  docker secret create openeo_cdse_zipper_username "$CDSE_ZIPPER_USER_FILE"

  docker secret rm openeo_cdse_zipper_password >/dev/null 2>&1 || true
  docker secret create openeo_cdse_zipper_password "$CDSE_ZIPPER_PASS_FILE"
fi

echo "Swarm secrets upserted."
