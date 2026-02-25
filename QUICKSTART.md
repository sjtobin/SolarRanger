## Quickstart (Docker)

### 1) Prerequisites
- Docker installed (`docker` + `docker compose` commands available)
- `docker/srcs/.env` created and configured (see `docker/srcs/.env.example`)

### 2) Compose First (single-host dev)
Run from `docker/`.

First-time setup (or after Dockerfile/dependency changes):

```bash
make build-fast
make compose-bootstrap-eo4eu
make compose-bootstrap-cdse
make compose-up
```

Daily/dev loop:

```bash
make compose-up
make compose-ps
make compose-logs SERVICE=openeo-worker
```

Notes:
- EO4EU bootstrap uses interactive OIDC callback on `http://localhost:1410/callback`.
- Tokens are written to:
  - `docker/srcs/.secrets/openeo_eo4eu_refresh_token`
  - `docker/srcs/.secrets/openeo_cdse_refresh_token`

### 3) Swarm/Stack (after compose is validated)
Run from `docker/`:

```bash
make deploy
```

`make deploy` performs: env check, swarm init, overlay network setup, cert generation if missing, build, bootstrap-if-missing, secret upsert, and stack deploy.

Verify:

```bash
make health
make stack-logs SERVICE=openeo-worker
```

Expected:
- stack services show healthy replicas
- worker logs process jobs without redis/name-resolution errors

## Common Ops

Compose:

```bash
make compose-restart SERVICE=openeo-worker
make compose-down
```

Stack:

```bash
make stack-ps
make stack-restart SERVICE=openeo-worker
make stack-down
```

Cleanup:

```bash
make nuke
```

