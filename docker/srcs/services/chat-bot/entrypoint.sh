#!/usr/bin/env sh
set -eu

cd /app/app
python3 -m prisma db push
cd /app

exec "$@"

