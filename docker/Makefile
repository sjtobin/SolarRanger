SHELL := /bin/bash

STACK_NAME ?= solarscout
SERVICE ?= nginx
BASE_URL ?= http://127.0.0.1
JOB_ID ?=

SCRIPTS_DIR := srcs/scripts
ENV_FILE := srcs/.env
SECRETS_DIR := srcs/.secrets
EO4EU_SECRET := $(SECRETS_DIR)/openeo_eo4eu_refresh_token
CDSE_SECRET := $(SECRETS_DIR)/openeo_cdse_refresh_token

.DEFAULT_GOAL := help

.PHONY: help
help:
	@echo "SolarScout Swarm Operations"
	@echo ""
	@echo "Setup:"
	@echo "  make build              Build all images from Dockerfiles --no-cache"
	@echo "  make build-fast         Build all images from Dockerfiles (using cache)"
	@echo "  make deploy             Full deploy (build + bootstrap-if-missing + secrets + stack)"
	@echo "  make bootstrap          Run both bootstraps"
	@echo "  make bootstrap-eo4eu    Interactive EO4EU token bootstrap"
	@echo "  make bootstrap-cdse     Interactive CDSE token bootstrap"
	@echo ""
	@echo "Workflow:"
	@echo "  make up                 Init swarm, upsert secrets, deploy stack"
	@echo "  make down               Remove stack"
	@echo "  make ps                 Show stack services"
	@echo "  make logs SERVICE=name  Follow service logs (default: nginx)"
	@echo "  make restart SERVICE=x  Force restart a service (default: nginx)"
	@echo ""
	@echo "Diagnostics:"
	@echo "  make health             Stack, container, and endpoint checks"
	@echo "  make health JOB_ID=id   Also check a specific job + results endpoint"


# SETUP COMMANDS
.PHONY: deploy
deploy: check-env init build bootstrap-if-missing check-secrets build secrets
	@$(MAKE) swarm-deploy
	@echo "Deploy complete: $(STACK_NAME)" 

.PHONY: build
build:
	@docker compose -f srcs/docker-compose.yaml build --no-cache

.PHONY: build-fast
build-fast:
	@docker compose -f srcs/docker-compose.yaml build
	
.PHONY: bootstrap
bootstrap: bootstrap-eo4eu bootstrap-cdse

.PHONY: bootstrap-eo4eu
bootstrap-eo4eu:
	@bash $(SCRIPTS_DIR)/bootstrap-eo4eu-token.sh

.PHONY: bootstrap-cdse
bootstrap-cdse:
	@bash $(SCRIPTS_DIR)/bootstrap-cdse-token.sh

.PHONY: bootstrap-if-missing
bootstrap-if-missing:
	@if [ ! -s "$(EO4EU_SECRET)" ]; then \
		echo "EO4EU token missing -> running bootstrap-eo4eu"; \
		bash $(SCRIPTS_DIR)/bootstrap-eo4eu-token.sh; \
	fi
	@if [ ! -s "$(CDSE_SECRET)" ]; then \
		echo "CDSE token missing -> running bootstrap-cdse"; \
		bash $(SCRIPTS_DIR)/bootstrap-cdse-token.sh; \
	fi


# WORKFLOW COMMANDS
.PHONY: up
up: check-env init check-secrets secrets swarm-deploy
	@echo "Stack is up: $(STACK_NAME)"

.PHONY: down
down:
	@bash $(SCRIPTS_DIR)/swarm-remove.sh

.PHONY: ps
ps:
	@docker stack services $(STACK_NAME)

.PHONY: restart
restart:
	@docker service update --force $(STACK_NAME)_$(SERVICE)


# DIAGNOSTIC COMMANDS
.PHONY: logs
logs:
	@docker service logs -f $(STACK_NAME)_$(SERVICE)

.PHONY: health
health:
	@echo "== Stack Services =="
	@docker stack services $(STACK_NAME)
	@echo ""
	@echo "== Worker Task History =="
	@docker service ps $(STACK_NAME)_openeo-worker --no-trunc || true
	@echo ""
	@echo "== Container Health/Status =="
	@docker ps --filter label=com.docker.stack.namespace=$(STACK_NAME) --format '{{.Names}}\t{{.Status}}'
	@echo ""
	@echo "== Endpoint Checks (IPv4) =="
	@curl -4 -sS -o /dev/null -w "GET / -> HTTP %{http_code}\n" $(BASE_URL)/
	@curl -4 -sS -o /dev/null -w "GET /api -> HTTP %{http_code}\n" $(BASE_URL)/api
	@if [ -n "$(JOB_ID)" ]; then \
	        curl -4 -sS -o /dev/null -w "GET /api/jobs/$(JOB_ID) -> HTTP %{http_code}\n" $(BASE_URL)/api/jobs/$(JOB_ID); \
	        curl -4 -sS -o /dev/null -w "GET /api/jobs/$(JOB_ID)/results -> HTTP %{http_code}\n" $(BASE_URL)/api/jobs/$(JOB_ID)/results; \
	else \
	        echo "Set JOB_ID=<id> to include job endpoint checks."; \
	fi

# ADVANCED COMMANDS
.PHONY: init
init:
	@bash $(SCRIPTS_DIR)/swarm-init.sh

.PHONY: swarm-deploy
swarm-deploy:
	@bash $(SCRIPTS_DIR)/swarm-deploy.sh

.PHONY: secrets
secrets:
	@bash $(SCRIPTS_DIR)/swarm-secrets-upsert.sh

.PHONY: check-env
check-env:
	@if [ ! -f "$(ENV_FILE)" ]; then \
		echo "Missing $(ENV_FILE). Create it first."; \
		exit 1; \
	fi

.PHONY: check-secrets
check-secrets:
	@if [ ! -s "$(EO4EU_SECRET)" ]; then \
		echo "Missing or empty $(EO4EU_SECRET)"; \
		echo "Run: make bootstrap-eo4eu"; \
		exit 1; \
	fi
	@if [ ! -s "$(CDSE_SECRET)" ]; then \
		echo "Missing or empty $(CDSE_SECRET)"; \
		echo "Run: make bootstrap-cdse"; \
		exit 1; \
	fi


# RESET COMMANDS
.PHONY: reset
reset:
	@echo "RESET: removing stack and local token files..."
	@bash $(SCRIPTS_DIR)/swarm-remove.sh || true
	@rm -f $(EO4EU_SECRET) $(CDSE_SECRET)
	@docker secret rm openeo_eo4eu_refresh_token openeo_cdse_refresh_token >/dev/null 2>&1 || true

.PHONY: nuke
nuke:
	@echo "NUKE: removing stack, local secrets, dangling resources"
	@bash $(SCRIPTS_DIR)/swarm-remove.sh || true
	@rm -f $(SECRETS_DIR)/openeo_eo4eu_refresh_token $(SECRETS_DIR)/openeo_cdse_refresh_token
	@docker secret rm openeo_eo4eu_refresh_token openeo_cdse_refresh_token >/dev/null 2>&1 || true
	@docker system prune -af --volumes
