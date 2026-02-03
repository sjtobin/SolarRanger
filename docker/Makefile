# ----------------- Config ----------------
DCOMPOSE = docker compose
COMPOSE = ./srcs/docker-compose.yaml
WORKER_SERVICES = redis openeo-worker

# -------- Bootstrap (interactive) --------
.PHONY: bootstrap
bootstrap: bootstrap-eo4eu bootstrap-cdse
	@echo "✔ OpenEO authentication bootstrapped for EO4EU and CDSE"

.PHONY: bootstrap-force
bootstrap-force: bootstrap-eo4eu-force bootstrap-cdse-force
	@echo "✔ OpenEO authentication force-bootstrapped for EO4EU and CDSE"

.PHONY: bootstrap-eo4eu
bootstrap-eo4eu:
	@echo "▶ Bootstrapping EO4EU refresh token..."
	$(DCOMPOSE) -f $(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-eo4eu

.PHONY: bootstrap-eo4eu-force
bootstrap-eo4eu-force:
	@echo "▶ Force-bootstrapping EO4EU refresh token..."
	$(DCOMPOSE) -f $(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-eo4eu \
		/opt/conda/envs/app/bin/python -m openeo_worker.bootstrap_auth --backend eo4eu --force

.PHONY: bootstrap-cdse
bootstrap-cdse:
	@echo "▶ Bootstrapping CDSE refresh token..."
	$(DCOMPOSE) -f $(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-cdse

.PHONY: bootstrap-cdse-force
bootstrap-cdse-force:
	@echo "▶ Force-bootstrapping CDSE refresh token..."
	$(DCOMPOSE) -f $(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-cdse \
		/opt/conda/envs/app/bin/python -m openeo_worker.bootstrap_auth --backend cdse --force

all: up

up:
	$(DCOMPOSE) -f $(COMPOSE) up -d

down:
	$(DCOMPOSE) -f $(COMPOSE) down --timeout 5

clean: down
	docker system prune -af

logs:
	$(DCOMPOSE) -f $(COMPOSE) logs -f

.PHONY: all up down clean logs bootstrap bootstrap-eo4eu bootstrap-eo4eu-force bootstrap-cdse bootstrap-cdse-force
