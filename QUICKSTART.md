## Quickstart (Docker)

### 1) Prerequisites
- Docker + Docker Compose plugin installed
- For stack mode: Docker Swarm available on host
- `docker/srcs/.env` present and configured (see `docker/srcs/.env.example`)

### 2) Bootstrap OpenEO tokens (required once per environment)
From `docker/`:

```bash
make stack-bootstrap-eo4eu 
make stack-bootstrap-cdse
```

Notes:

- EO4EU uses interactive OIDC auth-code callback on port 1410.
- Tokens are written to:
    - `docker/srcs/.secrets/openeo_eo4eu_refresh_token`
    - `docker/srcs/.secrets/openeo_cdse_refresh_token`

### 3) Deploy stack

```bash
make deploy
```

### 4) Verify

```bash
make health
make logs SERVICE=openeo-worker
```

Expected:

- stack services show healthy replicas
- worker logs process jobs without redis/name-resolution errors

———

## Compose (single-host dev)

From `docker/`:

```bash
make compose-up
make compose-ps
make compose-logs SERVICE=openeo-worker
```

Bootstrap with compose profile if needed:

```bash
make compose-bootstrap-eo4eu
make compose-bootstrap-cdse
```

———

## Common Ops

- Restart one stack service:

```bash
make stack-restart SERVICE=openeo-worker
```

- Remove stack:

```bash
make stack-down
```

- Full cleanup:

```bash
make nuke
```


