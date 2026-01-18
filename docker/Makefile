COMPOSE=./srcs/docker-compose.yaml

all: up

up:
	docker compose -f $(COMPOSE) up -d

down:
	docker compose -f $(COMPOSE) down

clean: down
	docker system prune -af

logs:
	docker compose -f $(COMPOSE) logs -f

.PHONY: all up down clean logs
