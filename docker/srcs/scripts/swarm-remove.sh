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

