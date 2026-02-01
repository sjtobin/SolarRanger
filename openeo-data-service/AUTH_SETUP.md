# OpenEO refresh-token authentication (device flow) for containers

SolarScout uses **OpenID Connect (OIDC) refresh tokens** (no passwords on disk) for headless worker authentication. Password authentication needs to be repeated once weekly.

## Bootstrap tokens (one-time, interactive)
Log into your server using `ssh`. Then open a tunnel to forward authentication to the server:

```bash
ssh -p 2222 -L 1410:localhost:1410 username@hostipaddress
```

Run each command once (and again if tokens expire/revoked):
```bash
make bootstrap-eo4eu[-force]
make bootstrap-cdse[-force]
```

These run the OpenID Connect **device code flow** (no browser auto-launch). You will see a URL + code:
open it in any browser from your host device, authenticate, then the tool stores the refresh token in the Docker volume `openeo_secrets` under:

- `/run/secrets/openeo_eo4eu_refresh_token`
- `/run/secrets/openeo_cdse_refresh_token`

## Run the worker
```bash
make up
```

The worker mounts `/run/secrets` read-only and authenticates non-interactively with:
`authenticate_oidc_refresh_token(refresh_token=...)`.

## Quick verification (sanity check)
```bash
make inspect-secrets
docker compose run --rm openeo-worker python - <<'PY'
from openeo_worker.openeo_connect import connect_eo4eu, connect_cdse
print("EO4EU:", connect_eo4eu().capabilities())
print("CDSE:", connect_cdse().capabilities())
PY
```

## Rotate / re-bootstrap
If authentication fails due to expired/revoked refresh tokens:
```bash
make bootstrap
```

### Force refresh (overwrite existing token)
If you want to overwrite an existing refresh token without manual deletion:
```bash
make bootstrap-eo4eu-force
make bootstrap-cdse-force
```

## Notes
- Device flow + refresh token flow are documented in the openEO Python client docs:
  https://open-eo.github.io/openeo-python-client/auth.html
