SHELL := /bin/bash

STACK_NAME ?= solarscout
COMPOSE_PROJECT ?= $(notdir $(CURDIR))
SERVICE ?= nginx
BASE_URL ?= http://127.0.0.1
JOB_ID ?=
COMPOSE_FILE ?= srcs/docker-compose.yaml
STACK_FILE ?= srcs/docker-stack.yaml

SCRIPTS_DIR := srcs/scripts
ENV_FILE := srcs/.env
SECRETS_DIR := srcs/.secrets
EO4EU_SECRET := $(SECRETS_DIR)/openeo_eo4eu_refresh_token
CDSE_SECRET := $(SECRETS_DIR)/openeo_cdse_refresh_token
CDSE_ZIPPER_SECRET := $(SECRETS_DIR)/openeo_cdse_refresh_token_zipper
CDSE_ZIPPER_USER_SECRET := $(SECRETS_DIR)/openeo_cdse_zipper_username
CDSE_ZIPPER_PASS_SECRET := $(SECRETS_DIR)/openeo_cdse_zipper_password
BOOTSTRAP_CALLBACK_URL ?= http://localhost:1410/callback
BOOTSTRAP_PROXY_URL ?= http://127.0.0.1:3128
BOOTSTRAP_EO4EU_TARGET ?= compose-bootstrap-eo4eu
BOOTSTRAP_CDSE_TARGET ?= compose-bootstrap-cdse
BOOTSTRAP_CDSE_ZIPPER_TARGET ?= compose-bootstrap-cdse-zipper
COMPOSE_WORKERS ?= 10 

CERTS_ROOT := srcs/certs
CA_DIR := $(CERTS_ROOT)/ca
TLS_SERVICES := nginx backend openeo-bootstrap-eo4eu redis frontend squid account-service chat-bot

.DEFAULT_GOAL := help

.PHONY: help
help:
	@echo "SolarScout Operations"
	@echo ""
	@echo "Parameters:"
	@echo "  SERVICE=name           Target service for logs/restart (default: $(SERVICE))"
	@echo "  COMPOSE_WORKERS=n      Number of compose openeo-worker replicas (default: $(COMPOSE_WORKERS))"
	@echo "  JOB_ID=id              Include job endpoint checks in health"
	@echo "  BASE_URL=url           Base URL for health checks (default: $(BASE_URL))"
	@echo "  FORCE=1                Skip interactive confirmation for nuke"
	@echo ""
	@echo "Build & Setup:"
	@echo "  make build                        Build all images with --no-cache"
	@echo "  make build-fast                   Build all images using cache"
	@echo "  make check-env                    Verify $(ENV_FILE) exists"
	@echo "  make certs-if-missing             Generate missing TLS certs"
	@echo "  make certs-all                    Regenerate all service certs"
	@echo "  make init                         Initialize Docker swarm if needed"
	@echo "  make ensure-stack-networks        Create required overlay networks"
	@echo "  make credentials                  Create credentials for cdse token refresh"
	@echo ""
	@echo "Local Secrets & Bootstrap:"
	@echo "  make check-local-secrets          Verify required local token files"
	@echo "  make bootstrap-if-missing         Run token bootstraps only when absent"
	@echo "  make bootstrap                    Run all bootstrap services"
	@echo "  make bootstrap-eo4eu              Interactive EO4EU bootstrap"
	@echo "  make bootstrap-cdse               Interactive CDSE bootstrap"
	@echo "  make bootstrap-cdse-zipper        Interactive CDSE zipper bootstrap"
	@echo "  make compose-bootstrap            Run all compose bootstrap services"
	@echo "  make compose-bootstrap-eo4eu      EO4EU bootstrap via compose profile"
	@echo "  make compose-bootstrap-cdse       CDSE bootstrap via compose profile"
	@echo "  make compose-bootstrap-cdse-zipper CDSE zipper bootstrap via compose profile"
	@echo "  make secrets                      Upsert all swarm secrets from local files"
	@echo "  make secrets-eo4eu                Upsert EO4EU swarm secret only"
	@echo "  make secrets-cdse                 Upsert CDSE swarm secret only"
	@echo "  make secrets-cdse-zipper          Upsert CDSE zipper refresh-token secret only"
	@echo ""
	@echo "Compose (single-host):"
	@echo "  make compose-up                   Start compose services with $(COMPOSE_WORKERS) openeo-worker replicas"
	@echo "  make compose-down                 Stop compose services and remove orphans (keep volumes)"
	@echo "  make compose-down-volumes         Stop compose services, remove orphans, and remove volumes"
	@echo "  make compose-ps                   Show compose services"
	@echo "  make compose-logs SERVICE=name    Follow compose logs for one service"
	@echo "  make compose-restart SERVICE=name Restart one compose service"
	@echo "  make compose-to-stack-switch      Stop compose and deploy stack (no rebuild)"
	@echo ""
	@echo "Swarm / Stack:"
	@echo "  make deploy                       Full deploy (checks env, builds, bootstraps missing tokens, upserts secrets, deploys stack)"
	@echo "  make swarm-deploy                 Deploy the stack using $(STACK_FILE)"
	@echo "  make stack-up                     Check env, init swarm, ensure networks, build-fast, upsert secrets, deploy"
	@echo "  make stack-down                   Remove stack and stack-owned networks"
	@echo "  make stack-ps                     Show stack services"
	@echo "  make stack-logs SERVICE=name      Follow stack service logs"
	@echo "  make stack-restart SERVICE=name   Force restart one stack service"
	@echo "  make stack-to-compose-switch      Remove stack and start compose (no rebuild)"
	@echo ""
	@echo "Diagnostics & Audit:"
	@echo "  make health                       Stack, container, and endpoint checks"
	@echo "  make health JOB_ID=id             Include /api/jobs/<id> checks"
	@echo "  make audit                        Compose vs stack parity audit"
	@echo ""
	@echo "Cleanup & Reset:"
	@echo "  make reset                        Stop running services and remove local tokens/secrets"
	@echo "  make nuke                         Remove compose+stack resources, secrets, and volumes"
	@echo ""
	@echo "Compatibility aliases:"
	@echo "  make up|down|ps|logs|restart      Alias to stack-up|stack-down|stack-ps|stack-logs|stack-restart"


# SETUP COMMANDS
.PHONY: deploy
deploy: check-env init ensure-stack-networks certs-if-missing build bootstrap-if-missing check-local-secrets secrets swarm-deploy
	@echo "Deploy complete: $(STACK_NAME)"

.PHONY: compose-deploy
compose-deploy: credentials check-env certs-if-missing build bootstrap-if-missing check-local-secrets compose-up
	@echo "Deploy complete: $(STACK_NAME)"

.PHONY: build
build:
	@docker compose -f $(COMPOSE_FILE) build --no-cache

.PHONY: build-fast
build-fast:
	@docker compose -f $(COMPOSE_FILE) build

.PHONY: credentials
credentials:
	@echo "openeo_cdse_zipper_username: "
	@mkdir -p ./srcs/.secrets && touch ./srcs/.secrets/openeo_cdse_zipper_username
	@read -r USERINPUT; \
        echo "$$USERINPUT" > ./srcs/.secrets/openeo_cdse_zipper_username
	@chmod 600 ./srcs/.secrets/openeo_cdse_zipper_username
	@echo "openeo_cdse_zipper_password: "
	@touch ./srcs/.secrets/openeo_cdse_zipper_password
	@read -r -s USERINPUT; \
        echo "$$USERINPUT" > ./srcs/.secrets/openeo_cdse_zipper_password
	@chmod 600 ./srcs/.secrets/openeo_cdse_zipper_password
	@echo "init-mock-zipper-token" > ./srcs/.secrets/openeo_cdse_zipper_refresh_token
	@chmod 600 ./srcs/.secrets/openeo_cdse_zipper_refresh_token


# Shared auth/token primitives
.PHONY: check-local-secrets
check-local-secrets:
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
	@if [ ! -s "$(CDSE_ZIPPER_SECRET)" ]; then \
		echo "Missing or empty $(CDSE_ZIPPER_SECRET)"; \
		echo "Run: make bootstrap-cdse-zipper"; \
		exit 1; \
	fi

.PHONY: check-secrets
check-secrets: check-local-secrets

.PHONY: bootstrap-eo4eu-token
bootstrap-eo4eu-token:
	@OPENEO_BOOTSTRAP_PUBLIC_CALLBACK="$(BOOTSTRAP_CALLBACK_URL)" \
	  BOOTSTRAP_PROXY_URL="$(BOOTSTRAP_PROXY_URL)" \
	  bash $(SCRIPTS_DIR)/bootstrap-eo4eu-token.sh

.PHONY: bootstrap-cdse-token
bootstrap-cdse-token:
	@bash $(SCRIPTS_DIR)/bootstrap-cdse-token.sh

.PHONY: bootstrap-cdse-zipper
bootstrap-cdse-zipper: compose-bootstrap-cdse-zipper

.PHONY: bootstrap-if-missing
bootstrap-if-missing:
	@if [ ! -s "$(EO4EU_SECRET)" ]; then \
		echo "EO4EU token missing -> running $(BOOTSTRAP_EO4EU_TARGET)"; \
		$(MAKE) $(BOOTSTRAP_EO4EU_TARGET); \
	fi
	@if [ ! -s "$(CDSE_SECRET)" ]; then \
		echo "CDSE token missing -> running $(BOOTSTRAP_CDSE_TARGET)"; \
		$(MAKE) $(BOOTSTRAP_CDSE_TARGET); \
	fi
	@if [ ! -s "$(CDSE_ZIPPER_SECRET)" ]; then \
		echo "CDSE zipper token missing -> running $(BOOTSTRAP_CDSE_ZIPPER_TARGET)"; \
		$(MAKE) $(BOOTSTRAP_CDSE_ZIPPER_TARGET); \
	fi

.PHONY: ca-cert
ca-cert:
	@mkdir -p $(CA_DIR)
	openssl genrsa -out $(CA_DIR)/ca.key 4096
	openssl req -x509 -new -nodes -key $(CA_DIR)/ca.key -sha256 -days 3650 \
		-out $(CA_DIR)/ca.crt \
		-subj "/C=XX/ST=Internal/L=Internal/O=SolarScout/CN=InternalCA"
	chmod 600 $(CA_DIR)/ca.key
	@echo "CA cert created at $(CA_DIR)..."

define GEN_SERVICE_CERT
.PHONY: cert-$(1)
cert-$(1): ca-cert
	@mkdir -p $(CERTS_ROOT)/$(1)
	openssl genrsa -out $(CERTS_ROOT)/$(1)/tls.key 4096
	openssl req -new -key $(CERTS_ROOT)/$(1)/tls.key -out $(CERTS_ROOT)/$(1)/tls.csr \
		-subj "/C=XX/ST=Internal/L=Internal/O=SolarScout/CN=$(1)" \
		-addext "subjectAltName=DNS:$(1),DNS:localhost,IP:127.0.0.1"
	openssl x509 -req -in $(CERTS_ROOT)/$(1)/tls.csr \
		-CA $(CA_DIR)/ca.crt -CAkey $(CA_DIR)/ca.key \
		-CAcreateserial -out $(CERTS_ROOT)/$(1)/tls.crt -days 3650 -sha256 \
		-copy_extensions copy
	cp $(CA_DIR)/ca.crt $(CERTS_ROOT)/$(1)/ca.crt
	chmod 600 $(CERTS_ROOT)/$(1)/tls.key
	rm -f $(CERTS_ROOT)/$(1)/tls.csr
	@echo "cert generated for $(1)"
endef

$(foreach s,$(TLS_SERVICES),$(eval $(call GEN_SERVICE_CERT,$(s))))

.PHONY: certs-all
certs-all: $(addprefix cert-,$(TLS_SERVICES))
	@echo "all service certs generated"

.PHONY: certs-if-missing
certs-if-missing:
	@missing=0; \
	for svc in $(TLS_SERVICES); do \
		if [ ! -s "$(CERTS_ROOT)/$$svc/tls.crt" ] || [ ! -s "$(CERTS_ROOT)/$$svc/tls.key" ] || [ ! -s "$(CERTS_ROOT)/$$svc/ca.crt" ]; then \
			echo "Missing certs for $$svc"; \
			missing=1; \
		fi; \
	done; \
	if [ $$missing -eq 1 ]; then \
		echo "Generating missing certs..."; \
		$(MAKE) certs-all; \
	else \
		echo "All service certs present."; \
	fi


# WORKFLOW COMMANDS
# Compose workflow
.PHONY: compose-up
compose-up: check-env certs-if-missing
	@docker compose -f $(COMPOSE_FILE) up -d --scale openeo-worker=$(COMPOSE_WORKERS)

.PHONY: compose-down
compose-down:
	@docker compose -f $(COMPOSE_FILE) down --remove-orphans -t 0

.PHONY: compose-down-volumes
compose-down-volumes:
	@docker compose -f $(COMPOSE_FILE) down --remove-orphans --volumes -t 0

.PHONY: compose-ps
compose-ps:
	@docker compose -f $(COMPOSE_FILE) ps

.PHONY: compose-logs
compose-logs:
	@docker compose -f $(COMPOSE_FILE) logs -f $(SERVICE)

.PHONY: compose-restart
compose-restart:
	@docker compose -f $(COMPOSE_FILE) restart $(SERVICE)

.PHONY: compose-bootstrap-eo4eu
compose-bootstrap-eo4eu: check-env
	@docker compose -f $(COMPOSE_FILE) up -d squid
	@BOOTSTRAP_UID="$$(id -u)" BOOTSTRAP_GID="$$(id -g)" docker compose -f $(COMPOSE_FILE) --profile bootstrap rm -f -s openeo-bootstrap-eo4eu >/dev/null 2>&1 || true
	@BOOTSTRAP_UID="$$(id -u)" BOOTSTRAP_GID="$$(id -g)" OPENEO_BOOTSTRAP_PUBLIC_CALLBACK="$(BOOTSTRAP_CALLBACK_URL)" \
	  docker compose -f $(COMPOSE_FILE) --profile bootstrap up --no-deps --abort-on-container-exit --exit-code-from openeo-bootstrap-eo4eu openeo-bootstrap-eo4eu

.PHONY: compose-bootstrap-cdse
compose-bootstrap-cdse: check-env
	@docker compose -f $(COMPOSE_FILE) up -d squid
	@BOOTSTRAP_UID="$$(id -u)" BOOTSTRAP_GID="$$(id -g)" docker compose -f $(COMPOSE_FILE) --profile bootstrap rm -f -s openeo-bootstrap-cdse >/dev/null 2>&1 || true
	@BOOTSTRAP_UID="$$(id -u)" BOOTSTRAP_GID="$$(id -g)" docker compose -f $(COMPOSE_FILE) --profile bootstrap up --no-deps --abort-on-container-exit --exit-code-from openeo-bootstrap-cdse openeo-bootstrap-cdse

.PHONY: compose-bootstrap-cdse-zipper
compose-bootstrap-cdse-zipper: check-env
	@docker compose -f $(COMPOSE_FILE) up -d squid
	@BOOTSTRAP_UID="$$(id -u)" BOOTSTRAP_GID="$$(id -g)" docker compose -f $(COMPOSE_FILE) --profile bootstrap rm -f -s openeo-bootstrap-cdse-zipper >/dev/null 2>&1 || true
	@BOOTSTRAP_UID="$$(id -u)" BOOTSTRAP_GID="$$(id -g)" docker compose -f $(COMPOSE_FILE) --profile bootstrap up --no-deps --abort-on-container-exit --exit-code-from openeo-bootstrap-cdse-zipper openeo-bootstrap-cdse-zipper

.PHONY: compose-bootstrap
compose-bootstrap: compose-bootstrap-eo4eu compose-bootstrap-cdse compose-bootstrap-cdse-zipper

.PHONY: compose-to-stack-switch
compose-to-stack-switch:
	@echo "Switching from compose to stack (no rebuild)..."
	@$(MAKE) compose-down
	@$(MAKE) init
	@$(MAKE) ensure-stack-networks
	@$(MAKE) check-local-secrets
	@$(MAKE) secrets
	@$(MAKE) swarm-deploy
	@$(MAKE) stack-ps

# Stack workflow
.PHONY: ensure-stack-networks
ensure-stack-networks:
	@if ! docker network inspect $(STACK_NAME)_pubnet >/dev/null 2>&1; then \
		docker network create --driver overlay --attachable $(STACK_NAME)_pubnet >/dev/null; \
	fi
	@if ! docker network inspect $(STACK_NAME)_skynet >/dev/null 2>&1; then \
		docker network create --driver overlay --attachable --internal $(STACK_NAME)_skynet >/dev/null; \
	fi
	@if ! docker network inspect $(STACK_NAME)_squidnet >/dev/null 2>&1; then \
		docker network create --driver overlay --attachable --internal $(STACK_NAME)_squidnet >/dev/null; \
	fi

.PHONY: stack-bootstrap-eo4eu
stack-bootstrap-eo4eu: check-env init ensure-stack-networks build-fast
	@set -e; \
	$(MAKE) swarm-deploy; \
	docker service scale $(STACK_NAME)_openeo-bootstrap-eo4eu=1 >/dev/null; \
	echo "EO4EU stack bootstrap started."; \
	echo "Follow logs with: make stack-logs SERVICE=openeo-bootstrap-eo4eu"; \
	for i in $$(seq 1 300); do \
		if [ -s "$(EO4EU_SECRET)" ]; then \
			break; \
		fi; \
		sleep 2; \
	done; \
	docker service scale $(STACK_NAME)_openeo-bootstrap-eo4eu=0 >/dev/null || true; \
	if [ ! -s "$(EO4EU_SECRET)" ]; then \
		echo "EO4EU bootstrap did not produce $(EO4EU_SECRET)"; \
		exit 1; \
	fi; \
	$(MAKE) secrets-eo4eu

.PHONY: stack-bootstrap-cdse
stack-bootstrap-cdse: check-env init ensure-stack-networks build-fast
	@set -e; \
	$(MAKE) swarm-deploy; \
	docker service scale $(STACK_NAME)_openeo-bootstrap-cdse=1 >/dev/null; \
	echo "CDSE stack bootstrap started."; \
	echo "Follow logs with: make stack-logs SERVICE=openeo-bootstrap-cdse"; \
	for i in $$(seq 1 300); do \
		if [ -s "$(CDSE_SECRET)" ]; then \
			break; \
		fi; \
		sleep 2; \
	done; \
	docker service scale $(STACK_NAME)_openeo-bootstrap-cdse=0 >/dev/null || true; \
	if [ ! -s "$(CDSE_SECRET)" ]; then \
		echo "CDSE bootstrap did not produce $(CDSE_SECRET)"; \
		exit 1; \
	fi; \
	$(MAKE) secrets-cdse

.PHONY: bootstrap-eo4eu
bootstrap-eo4eu: compose-bootstrap-eo4eu

.PHONY: bootstrap-cdse
bootstrap-cdse: compose-bootstrap-cdse

.PHONY: bootstrap
bootstrap: bootstrap-eo4eu bootstrap-cdse bootstrap-cdse-zipper

.PHONY: stack-up
stack-up: check-env init ensure-stack-networks build-fast check-local-secrets secrets swarm-deploy
	@echo "Stack is up: $(STACK_NAME)"

.PHONY: stack-down
stack-down:
	@bash $(SCRIPTS_DIR)/swarm-remove.sh

.PHONY: stack-to-compose-switch
stack-to-compose-switch:
	@echo "Switching from stack to compose (no rebuild)..."
	@$(MAKE) stack-down || true
	@$(MAKE) compose-up
	@$(MAKE) compose-ps

.PHONY: stack-ps
stack-ps:
	@docker stack services $(STACK_NAME)

.PHONY: stack-restart
stack-restart:
	@docker service update --force $(STACK_NAME)_$(SERVICE)

# Backward-compatible aliases (default to stack mode)
.PHONY: up down ps restart
up: stack-up
down: stack-down
ps: stack-ps
restart: stack-restart


# DIAGNOSTIC COMMANDS
.PHONY: stack-logs
stack-logs:
	@docker service logs -f $(STACK_NAME)_$(SERVICE)

.PHONY: logs
logs: stack-logs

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

.PHONY: audit
audit:
	@python3 $(SCRIPTS_DIR)/audit-compose-stack.py --compose "$(COMPOSE_FILE)" --stack "$(STACK_FILE)"


# ADVANCED COMMANDS
.PHONY: init
init:
	@bash $(SCRIPTS_DIR)/swarm-init.sh

.PHONY: swarm-deploy
swarm-deploy: ensure-stack-networks
	@bash $(SCRIPTS_DIR)/swarm-deploy.sh

.PHONY: secrets
secrets:
	@bash $(SCRIPTS_DIR)/swarm-secrets-upsert.sh

.PHONY: secrets-eo4eu
secrets-eo4eu:
	@if [ ! -s "$(EO4EU_SECRET)" ]; then \
		echo "Missing or empty: $(EO4EU_SECRET)"; \
		exit 1; \
	fi
	@docker secret rm openeo_eo4eu_refresh_token >/dev/null 2>&1 || true
	@docker secret create openeo_eo4eu_refresh_token "$(EO4EU_SECRET)" >/dev/null
	@echo "Swarm secret upserted: openeo_eo4eu_refresh_token"

.PHONY: secrets-cdse
secrets-cdse:
	@if [ ! -s "$(CDSE_SECRET)" ]; then \
		echo "Missing or empty: $(CDSE_SECRET)"; \
		exit 1; \
	fi
	@docker secret rm openeo_cdse_refresh_token >/dev/null 2>&1 || true
	@docker secret create openeo_cdse_refresh_token "$(CDSE_SECRET)" >/dev/null
	@echo "Swarm secret upserted: openeo_cdse_refresh_token"

.PHONY: secrets-cdse-zipper
secrets-cdse-zipper:
	@if [ ! -s "$(CDSE_ZIPPER_SECRET)" ]; then \
		echo "Missing or empty: $(CDSE_ZIPPER_SECRET)"; \
		exit 1; \
	fi
	@docker secret rm openeo_cdse_refresh_token_zipper >/dev/null 2>&1 || true
	@docker secret create openeo_cdse_refresh_token_zipper "$(CDSE_ZIPPER_SECRET)" >/dev/null
	@echo "Swarm secret upserted: openeo_cdse_refresh_token_zipper"

.PHONY: check-env
check-env:
	@if [ ! -f "$(ENV_FILE)" ]; then \
		echo "Missing $(ENV_FILE). Create it first."; \
		exit 1; \
	fi


# RESET COMMANDS
.PHONY: reset
reset:
	@echo "RESET: removing stack and local token files..."
	@$(MAKE) compose-down || true
	@bash $(SCRIPTS_DIR)/swarm-remove.sh || true
	@rm -f $(EO4EU_SECRET) $(CDSE_SECRET) $(CDSE_ZIPPER_SECRET) $(CDSE_ZIPPER_USER_SECRET) $(CDSE_ZIPPER_PASS_SECRET)
	@docker secret rm openeo_eo4eu_refresh_token openeo_cdse_refresh_token openeo_cdse_refresh_token_zipper openeo_cdse_zipper_username openeo_cdse_zipper_password >/dev/null 2>&1 || true

.PHONY: nuke
nuke:
	@if [ "$(FORCE)" != "1" ]; then \
		if [ ! -t 0 ]; then \
			echo "Refusing to run nuke without confirmation in non-interactive mode."; \
			echo "Re-run with FORCE=1 to bypass confirmation."; \
			exit 1; \
		fi; \
		read -r -p "Type NUKE to confirm destructive cleanup: " confirm; \
		if [ "$$confirm" != "NUKE" ]; then \
			echo "Aborted."; \
			exit 1; \
		fi; \
	fi
	@echo "NUKE: removing compose+stack, local secrets, volumes, and dangling resources"
	@$(MAKE) compose-down-volumes || true
	@bash $(SCRIPTS_DIR)/swarm-remove.sh || true
	@rm -f $(EO4EU_SECRET) $(CDSE_SECRET) $(CDSE_ZIPPER_SECRET) $(CDSE_ZIPPER_USER_SECRET) $(CDSE_ZIPPER_PASS_SECRET)
	@docker secret rm openeo_eo4eu_refresh_token openeo_cdse_refresh_token openeo_cdse_refresh_token_zipper openeo_cdse_zipper_username openeo_cdse_zipper_password >/dev/null 2>&1 || true
	@for p in "$(STACK_NAME)" "$(COMPOSE_PROJECT)"; do \
		for v in openeo_data chatbot_data postgres_data media_data; do \
			docker volume rm "$${p}_$${v}" >/dev/null 2>&1 || true; \
		done; \
	done
	@docker system prune -af --volumes
