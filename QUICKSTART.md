## Quickstart (Docker)

### 1) Prerequisites (see README.md for further details)
- Docker installed (`docker` + `docker compose` commands available)
- `docker/srcs/.env` created and configured (see `docker/srcs/.env.example`)

### 2) Compose First (single-host dev)
Run from `docker/`.

First-time setup (or after major code edits/dependency changes):

```bash
make compose-deploy
```
Then follow the prompts to enter your Copernicus (cdse) username and password, and to log in to the corresponding services at the links provided.

Daily/dev loop (rebuilding only image changes):

```bash
make build-fast
make compose-up
make compose-ps
make compose-logs SERVICE=openeo-worker
make compose-down
```

Docker swarm/stack is under development but not yet ready for beta testing.

## Common Ops

Compose:

```bash
make compose-restart SERVICE=openeo-worker
make compose-down
```

Cleanup:

```bash
make reset
```

Destroy everything:
```bash
make nuke
```

### EO4EU callback issues
- EO4EU and Zipper APIs Use callback URL `http://localhost:1410/callback`.
- If accessing SolarScout on a VM from its host via SSH tunnel, ensure the following tunnel sessions are open. The first is for access to the server, the second is for authentication callback:
```bash
ssh -p 2222 -N -L 8443:127.0.0.1:8443 yourusername@127.0.0.1
ssh -p 2222 -N -L 127.0.0.1:1410:127.0.0.1:1410 -L '[::1]:1410:127.0.0.1:1410' yourusername@127.0.0.1
```

