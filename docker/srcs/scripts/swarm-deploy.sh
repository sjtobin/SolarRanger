#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

set -a
source ./.env
set +a

: "${STACK_NAME:=solarscout}"

docker stack deploy \
  --with-registry-auth \
  -c ./docker-stack.yaml \
  "${STACK_NAME}"

echo "Deployed stack: ${STACK_NAME}"

