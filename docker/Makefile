SHELL := /bin/bash

STACK_NAME ?= solarscout
COMPOSE_PROJECT ?= $(notdir $(CURDIR))
SERVICE ?= nginx
BASE_URL ?= http://127.0.0.1
JOB_ID ?=
COMPOSE_FILE ?= srcs/docker-compose.yaml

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
LOCAL_BUILD_SERVICES := nginx redis account-service frontend backend openeo-worker chat-bot

.DEFAULT_GOAL := help

.PHONY: help
help:
	@echo ""
	@echo "SOLARSCOUT MAKE COMMANDS"
	@echo ""
	@echo "Parameters:"
	@echo "  SERVICE=name           Target service for logs/restart (default: $(SERVICE))"
	@echo "  COMPOSE_WORKERS=n      Number of compose openeo-worker replicas (default: $(COMPOSE_WORKERS))"
	@echo "  JOB_ID=id              Include job endpoint checks in health"
	@echo "  BASE_URL=url           Base URL for health checks (default: $(BASE_URL))"
	@echo "  FORCE=1                Skip interactive confirmation for nuke"
	@echo ""
	@echo "Build & Setup:"
	@echo "  make compose-deploy               Build local images, bootstrap secrets, start services"
	@echo "  make build                        Build local app images with --no-cache"
	@echo "  make build-fast                   Build local app images using cache"
	@echo "  make check-env                    Verify $(ENV_FILE) exists"
	@echo "  make certs-if-missing             Generate missing TLS certs"
	@echo "  make certs-all                    Regenerate all service certs"
	@echo "  make credentials-if-missing       Create fallback CDSE zipper credentials if missing"
	@echo ""
	@echo "Local Secrets & Bootstrap:"
	@echo "  make check-local-secrets          Verify required local token files"
	@echo "  make bootstrap-if-missing         Run token bootstraps only when absent"
	@echo "  make compose-bootstrap            Run all compose bootstrap services"
	@echo "  make compose-bootstrap-eo4eu      EO4EU bootstrap via compose profile"
	@echo "  make compose-bootstrap-cdse       CDSE bootstrap via compose profile"
	@echo "  make compose-bootstrap-cdse-zipper CDSE zipper bootstrap via compose profile"
	@echo ""
	@echo "Compose (single-host):"
	@echo "  make compose-up                   Start compose services with $(COMPOSE_WORKERS)openeo-worker replicas"
	@echo "  make compose-down                 Stop compose services and remove orphans (keep volumes)"
	@echo "  make compose-down-volumes         Stop compose services, remove orphans, and remove volumes"
	@echo "  make compose-ps                   Show compose services"
	@echo "  make compose-logs SERVICE=name    Follow compose logs for one service"
	@echo "  make compose-restart SERVICE=name Restart one compose service"
	@echo ""
	@echo "Cleanup & Reset:"
	@echo "  make reset                        Stop running services and remove local tokens/secrets"
	@echo "  make nuke                         Remove compose resources, secrets, and volumes"
	@echo ""


# SETUP COMMANDS
.PHONY: compose-deploy
compose-deploy: credentials-if-missing check-env set-base-url certs-if-missing build-fast bootstrap-if-missing check-local-secrets compose-up
	@echo "Compose-deploy complete."

.PHONY: set-base-url
set-base-url:
	@bash $(SCRIPTS_DIR)/update_base_url.sh

.PHONY: build
build:
	@docker compose -f $(COMPOSE_FILE) build --no-cache $(LOCAL_BUILD_SERVICES)

.PHONY: build-fast
build-fast:
	@docker compose -f $(COMPOSE_FILE) build $(LOCAL_BUILD_SERVICES)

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

.PHONY: credentials-if-missing
credentials-if-missing:
	@if [ ! -s "$(CDSE_ZIPPER_USER_SECRET)" ] || [ ! -s "$(CDSE_ZIPPER_PASS_SECRET)" ]; then \
		$(MAKE) credentials; \
	fi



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

.PHONY: bootstrap-eo4eu
bootstrap-eo4eu: compose-bootstrap-eo4eu

.PHONY: bootstrap-cdse
bootstrap-cdse: compose-bootstrap-cdse

.PHONY: bootstrap
bootstrap: bootstrap-eo4eu bootstrap-cdse bootstrap-cdse-zipper


# DIAGNOSTIC COMMANDS

.PHONY: health
health:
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
.PHONY: check-env
check-env:
	@if [ ! -f "$(ENV_FILE)" ]; then \
		echo "Missing $(ENV_FILE). Create it first."; \
		exit 1; \
	fi


# RESET COMMANDS
.PHONY: reset
reset:
	@echo "RESET: removing local token files..."
	@$(MAKE) compose-down || true
	@rm -f $(EO4EU_SECRET) $(CDSE_SECRET) $(CDSE_ZIPPER_SECRET) $(CDSE_ZIPPER_USER_SECRET) $(CDSE_ZIPPER_PASS_SECRET)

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
	@echo "NUKE: removing compose, local secrets, volumes, and dangling resources"
	@$(MAKE) compose-down-volumes || true
	@rm -f $(EO4EU_SECRET) $(CDSE_SECRET) $(CDSE_ZIPPER_SECRET) $(CDSE_ZIPPER_USER_SECRET) $(CDSE_ZIPPER_PASS_SECRET)
	@for p in "$(COMPOSE_PROJECT)"; do \
		for v in openeo_data chatbot_data postgres_data media_data; do \
			docker volume rm "$${p}_$${v}" >/dev/null 2>&1 || true; \
		done; \
	done
	@docker system prune -af --volumes
