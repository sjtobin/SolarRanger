#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

set -a
source ./.env
set +a

: "${STACK_NAME:=solarscout}"

docker stack rm -d "${STACK_NAME}"
echo "Removed stack: ${STACK_NAME}"

# Clean up bootstrap helper container if it exists.
docker rm -f "${STACK_NAME}-bootstrap-squid" >/dev/null 2>&1 || true

# Wait briefly for stack services to disappear to reduce leftover resource races.
for _ in $(seq 1 30); do
  if ! docker stack services "${STACK_NAME}" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

docker network rm "${STACK_NAME}_pubnet" >/dev/null 2>&1 || true
docker network rm "${STACK_NAME}_skynet" >/dev/null 2>&1 || true
docker network rm "${STACK_NAME}_squidnet" >/dev/null 2>&1 || true

