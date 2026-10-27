
COMPOSE = docker compose

all: up

up:
	$(COMPOSE) up -d

down:
	$(COMPOSE) down

start:
	$(COMPOSE) start

stop:
	$(COMPOSE) stop

restart:
	$(COMPOSE) restart

logs:
	$(COMPOSE) logs -f postgres

status:
	$(COMPOSE) ps

build:
	$(COMPOSE) build

clean:
	$(COMPOSE) down

fclean:
	$(COMPOSE) down --volumes --rmi all

re: down up

.PHONY: all up down start stop restart logs status build clean fclean re

