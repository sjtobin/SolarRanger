# ----------------- Config ----------------
COMPOSE = docker compose
WORKER_SERVICES = redis openeo-worker

# -------- Bootstrap (interactive) --------
.PHONY: bootstrap
bootstrap: bootstrap-eo4eu bootstrap-cdse
	@echo "✔ OpenEO authentication bootstrapped for EO4EU and CDSE"

.PHONY: bootstrap-eo4eu
bootstrap-eo4eu:
	@echo "▶ Bootstrapping EO4EU refresh token..."
	$(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-eo4eu

.PHONY: bootstrap-eo4eu-force
bootstrap-eo4eu-force:
	@echo "▶ Force-bootstrapping EO4EU refresh token..."
	$(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-eo4eu \
		/opt/conda/envs/app/bin/python -m openeo_worker.bootstrap_auth --backend eo4eu --force

.PHONY: bootstrap-cdse
bootstrap-cdse:
	@echo "▶ Bootstrapping CDSE refresh token..."
	$(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-cdse

.PHONY: bootstrap-cdse-force
bootstrap-cdse-force:
	@echo "▶ Force-bootstrapping CDSE refresh token..."
	$(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-cdse \
		/opt/conda/envs/app/bin/python -m openeo_worker.bootstrap_auth --backend cdse --force

# ---------------- Runtime ----------------
.PHONY: up
up:
	$(COMPOSE) up -d $(WORKER_SERVICES)
	@echo "✔ Worker + Redis started"

.PHONY: down
down:
	$(COMPOSE) down
	@echo "✔ Services stopped"

.PHONY: restart
restart: down up

# ----------- Debug / Inspection ----------
.PHONY: logs
logs:
	$(COMPOSE) logs -f openeo-worker

.PHONY: inspect-secrets
inspect-secrets:
	@echo "▶ Inspecting secret files (names only):"
	$(COMPOSE) run --rm openeo-bootstrap-eo4eu sh -lc "ls -l /run/secrets"


# ---------------- Cleanup ---------------
.PHONY: clean
clean:
	$(COMPOSE) down -v
	@echo "⚠ Volumes removed (including openeo_data, NOT openeo_secrets)"

.PHONY: nuke
nuke:
	$(COMPOSE) down -v
	docker volume rm -f openeo_secrets || true
	@echo "⚠ All volumes removed INCLUDING secrets"
