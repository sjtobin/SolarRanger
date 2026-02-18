# Deployment Runbook

This runbook reflects the current Makefile-driven workflow from `docker/`.

## Scope

Services:
- `nginx`, `frontend`, `backend`, `redis`, `openeo-worker`, `control`, `squid`
- one-shot bootstrap helpers for EO4EU and CDSE token setup

Modes:
- Swarm/stack (primary ops path)
- Compose (single-host dev path)

## Prerequisites

- Docker Engine 
- `srcs/.env` exists
- TLS cert files under `srcs/certs/...` (generated automatically by `make certs-if-missing`)
- EO4EU + CDSE accounts for bootstrap auth

## Canonical Stack Flow (for live deployment)

Run from:

```bash
cd /your/path/to/SolarScout/docker
```

### 1) Bootstrap EO4EU token

```bash
make stack-bootstrap-eo4eu
```

Notes:
- Requires interactive browser auth callback on port `1410`.
- Writes `srcs/.secrets/openeo_eo4eu_refresh_token`.
- Upserts (updates/inserts) only EO4EU swarm secret.

### 2) Bootstrap CDSE token

```bash
make stack-bootstrap-cdse
```

Notes:
- Uses device flow URL + user code.
- Writes `srcs/.secrets/openeo_cdse_refresh_token`.
- Upserts only CDSE swarm secret.

### 3) Deploy stack

```bash
make deploy
```

Equivalent operational path after tokens exist:

```bash
make stack-up
```

## Compose Dev Flow

```bash
make compose-up
make compose-ps
make compose-logs SERVICE=openeo-worker
```

Bootstrap via compose profile if needed:

```bash
make compose-bootstrap-eo4eu
make compose-bootstrap-cdse
```

## Health and Verification

```bash
make health
make stack-ps
make logs SERVICE=openeo-worker
```

Success indicators:
- `solarscout_openeo-worker` reaches `1/1`
- worker logs show job processing/success lines

## Troubleshooting

### Worker fails to resolve Redis (`redis:6379` name not known)

- Ensure `openeo-worker` is attached to `skynet` in `srcs/docker-stack.yaml`.
- Redis alias `redis` is on `skynet`.

### EO4EU callback issues

- Use callback URL `http://localhost:1410/callback`.
- If accessing SolarScout on a VM from its host via SSH tunnel, ensure the following tunnel sessions open during auth:
```bash
ssh -p 2222 -N -L 8443:127.0.0.1:443 yourusername@127.0.0.1
ssh -p 2222 -N -L 127.0.0.1:1410:127.0.0.1:1410 -L '[::1]:1410:127.0.0.1:1410' yourusername@127.0.0.1
```
- Stack bootstrap keeps temporary squid up/down around token flow.

### Missing secrets during deploy

- Verify files exist and are non-empty:
  - `srcs/.secrets/openeo_eo4eu_refresh_token`
  - `srcs/.secrets/openeo_cdse_refresh_token`
- Re-run bootstrap targets if missing.

## Rotation

Rotate tokens when needed by re-running bootstrap targets; secrets are upserted by the Makefile targets.

## Reset / Cleanup

```bash
make stack-down
make reset
# or full cleanup (be careful)
make nuke
```
