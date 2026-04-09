#!/bin/bash

ENV_FILE="srcs/.env"

IP=$(hostname -I | awk '{print $1}')
NEW_URL="https://$IP:8443/"

# If BASE_URL exists → replace it
if grep -q "^BASE_URL=" "$ENV_FILE"; then
  sed -i "s|^BASE_URL=.*|BASE_URL=$NEW_URL|" "$ENV_FILE"
else
  printf '\n' >>"$ENV_FILE"
  # If not → append it
  echo "BASE_URL=$NEW_URL" >>"$ENV_FILE"
fi
