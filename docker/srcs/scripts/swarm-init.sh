#!/usr/bin/env bash
set -euo pipefail

LOCAL_STATE="$(docker info --format '{{.Swarm.LocalNodeState}}')"
CONTROL_AVAILABLE="$(docker info --format '{{.Swarm.ControlAvailable}}')"

if [ "$CONTROL_AVAILABLE" = "true" ]; then
  echo "Swarm manager already initialized."
elif [ "$LOCAL_STATE" = "active" ]; then
  echo "Node is in swarm but not a manager. Re-initialize as manager:"
  echo "  docker swarm leave --force && docker swarm init"
  exit 1
else
  docker swarm init
fi
