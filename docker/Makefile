DCOMPOSE = docker compose
COMPOSE = ./srcs/docker-compose.yaml
WORKER_SERVICES = redis openeo-worker
REDIS_TOOLS = srcs/services/redis/tools

bootstrap: bootstrap-eo4eu bootstrap-cdse
	@echo "✔ OpenEO authentication bootstrapped for EO4EU and CDSE"

bootstrap-force: bootstrap-eo4eu-force bootstrap-cdse-force
	@echo "✔ OpenEO authentication force-bootstrapped for EO4EU and CDSE"

bootstrap-eo4eu:
	@echo "▶ Bootstrapping EO4EU refresh token..."
	$(DCOMPOSE) -f $(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-eo4eu

bootstrap-eo4eu-force:
	@echo "▶ Force-bootstrapping EO4EU refresh token..."
	$(DCOMPOSE) -f $(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-eo4eu \
		/opt/conda/envs/app/bin/python -m openeo_worker.bootstrap_auth --backend eo4eu --force

bootstrap-cdse:
	@echo "▶ Bootstrapping CDSE refresh token..."
	$(DCOMPOSE) -f $(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-cdse

bootstrap-cdse-force:
	@echo "▶ Force-bootstrapping CDSE refresh token..."
	$(DCOMPOSE) -f $(COMPOSE) --profile bootstrap run --rm --service-ports openeo-bootstrap-cdse \
		/opt/conda/envs/app/bin/python -m openeo_worker.bootstrap_auth --backend cdse --force

# TODO: update .gitignore certs/
ca-cert:
	@mkdir -p certs
	openssl genrsa -out certs/ca.key 4096
	openssl req -x509 -new -nodes -key certs/ca.key -sha256 -days 3650 \
		-out certs/ca.crt \
		-subj "/C=XX/ST=Internal/L=Internal/O=SolarScout/CN=InternalCA"
	chmod 600 certs/ca.key
	@echo "CA cert created..."

redis-certs: ca-cert
	@mkdir -p $(REDIS_TOOLS)
	openssl genrsa -out $(REDIS_TOOLS)/redis.key 4096
	openssl req -new -key $(REDIS_TOOLS)/redis.key -out $(REDIS_TOOLS)/redis.csr \
		-subj "/C=XX/ST=Internal/L=Internal/O=SolarScout/CN=redis"
	openssl x509 -req -in $(REDIS_TOOLS)/redis.csr \
		-CA certs/ca.crt -CAkey certs/ca.key \
		-CAcreateserial -out $(REDIS_TOOLS)/redis.crt -days 3650 -sha256
	cp certs/ca.crt $(REDIS_TOOLS)/ca.crt
	chmod 600 $(REDIS_TOOLS)/redis.key
	rm $(REDIS_TOOLS)/redis.csr
	@echo "redis tls certificates created $(REDIS_TOOLS)..."

all: up

up:
	$(DCOMPOSE) -f $(COMPOSE) up -d

down:
	$(DCOMPOSE) -f $(COMPOSE) down --timeout 5

clean: down
	docker system prune -af

logs:
	$(DCOMPOSE) -f $(COMPOSE) logs -f

.PHONY: all up down clean logs bootstrap bootstrap-eo4eu bootstrap-eo4eu-force \
	bootstrap-cdse bootstrap-cdse-force bootstrap-force redis-certs
