
# ============================================ #
#              FT_TRANSCENDENCE                #
# ============================================ #

.DEFAULT_GOAL := all

COMPOSE := docker compose
STARTUP_TIMEOUT ?= 180
PROD_COMPOSE := docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml

# Colors
GREEN  := \033[0;32m
RED    := \033[0;31m
BLUE   := \033[0;34m
YELLOW := \033[0;33m
CYAN   := \033[0;36m
RESET  := \033[0m

# ================= CORE ===================== #

all: up

build:
	@printf "$(BLUE)[BUILD] Building images...$(RESET)\n"
	@$(COMPOSE) build
	@printf "$(GREEN)[SUCCESS] Build completed.$(RESET)\n"

cert-local:
	@$(COMPOSE) run --rm --no-deps --build -T local-cert

cert-bootstrap:
	@set -eu; \
	trap '$(PROD_COMPOSE) stop acme-bootstrap' EXIT; \
	$(PROD_COMPOSE) up -d --build --wait --wait-timeout 45 acme-bootstrap; \
	$(PROD_COMPOSE) run --rm --no-deps -T certbot issue

cert-renew:
	@$(PROD_COMPOSE) run --rm --no-deps -T certbot renew
	@$(PROD_COMPOSE) exec -T nginx nginx -t
	@$(PROD_COMPOSE) exec -T nginx nginx -s reload

up: cert-local build
	@printf "$(BLUE)[START] Starting Transcendence...$(RESET)\n"
	@timeout -k 10s $(STARTUP_TIMEOUT)s $(COMPOSE) up --no-build --wait --wait-timeout $(STARTUP_TIMEOUT)
	@printf "$(GREEN)[SUCCESS] Backend and frontend are healthy.$(RESET)\n"
	@printf "$(CYAN)Application : https://localhost$(RESET)\n"
	@printf "$(CYAN)Grafana     : http://localhost:3001$(RESET)\n"

# Only command-line selectors can request deployment. Ignore ambient CI variables.
override export LS_MODE := $(if $(filter command line,$(origin MODE)),$(value MODE))
override export LS_TARGET := $(if $(filter command line,$(origin TARGET)),$(value TARGET))
override export LS_RELEASE := $(if $(filter command line,$(origin RELEASE)),$(value RELEASE))
override export LS_LAN_IP := $(if $(filter command line,$(origin LAN_IP)),$(or $(value LAN_IP),invalid))

.PHONY: public url
public url:
	@bash scripts/public.sh $@

.PHONY: lan lan-down
lan lan-down:
	@bash scripts/lan.sh $@

# Restore selectors must be supplied on this invocation, never inherited.
override export LS_RESTORE_PROJECT := $(if $(filter command line,$(origin RESTORE_PROJECT)),$(value RESTORE_PROJECT))
override export LS_BACKUP := $(if $(filter command line,$(origin BACKUP)),$(value BACKUP))
override export LS_BACKUP_DIR := $(if $(filter command line,$(origin BACKUP_DIR)),$(value BACKUP_DIR))
override export LS_RETENTION := $(if $(filter command line,$(origin RETENTION_DAYS)),$(value RETENTION_DAYS))

.PHONY: backup restore
backup restore:
	@bash scripts/$@.sh

dev prod deploy status:
	@bash scripts/deploy.sh $@

ifneq ($(filter command line,$(origin MODE) $(origin TARGET) $(origin RELEASE)),)
logs down:
	@bash scripts/deploy.sh $@
else
logs:
	@$(COMPOSE) logs -f

down:
	@bash scripts/public.sh down-or-local $(COMPOSE) down
	@printf "$(GREEN)[SUCCESS] Services removed.$(RESET)\n"
endif

stop:
	@$(COMPOSE) stop

restart:
	@printf "$(BLUE)[RESTART] Restarting services...$(RESET)\n"
	@services="$$( $(COMPOSE) config --services )" || exit 1; \
	active="$$(printf '%s\n' "$$services" | grep -vx migration)" || exit 1; \
	$(COMPOSE) restart --no-deps $$active

re:
	@$(MAKE) down
	@$(MAKE) up

# ================ INSPECTION ================ #

ps:
	@$(COMPOSE) ps -a

seed-demo:
	@$(COMPOSE) run --rm --no-deps --build -T \
		-e NODE_ENV -e SEED_ADMIN_PASSWORD -e SEED_PLAYER_PASSWORD \
		--entrypoint npx migration --no-install prisma db seed --config prisma7.config.ts

config:
	@$(COMPOSE) config -q
	@printf "$(GREEN)[SUCCESS] Configuration is valid.$(RESET)\n"

health:
	@printf "$(CYAN)[HEALTH] Container status$(RESET)\n"
	@$(COMPOSE) ps -a
	@printf "\n$(CYAN)[HEALTH] Prometheus targets$(RESET)\n"
	@$(COMPOSE) exec -T prometheus wget -qO- 'http://localhost:9090/api/v1/query?query=up'
	@printf "\n"

# ================= CLEANUP ================== #

clean:
	@printf "$(YELLOW)[CLEAN] Removing containers and images...$(RESET)\n"
	@$(COMPOSE) down --rmi all

fclean:
	@printf "$(RED)[WARNING] This will delete project volumes and data.$(RESET)\n"
	@printf "Continue? [y/N] "; \
	read answer; \
	if [ "$$answer" = "y" ]; then \
		$(COMPOSE) down -v --rmi all --remove-orphans; \
	else \
		printf "Cancelled.\n"; \
	fi

# ================== HELP ==================== #


help:
	@printf '%s\n' 'make dev                         Vite and Nest watch on localhost:5173' \
	  'make prod                        Compiled local HTTPS on localhost:443' \
	  'make lan [LAN_IP=<private IPv4>] Share HTTPS on one LAN address (port 8443)' \
	  'make public | make url           Start a temporary internet demo or show its ready URL' \
	  'make lan-down                    Stop LAN play and keep data (docs/deployment/LAN.md)' \
	  'make deploy MODE=dev|prod        Explicit local startup' \
	  'make deploy MODE=prod TARGET=vps RELEASE=<full SHA>  On the configured VPS only' \
	  'make deploy MODE=prod TARGET=home RELEASE=<full SHA> Named tunnel (docs/deployment/HOME.md)' \
	  'make status|logs|down MODE=dev|prod [TARGET=vps|home]     Inspect or stop, keeping data' \
	  'make backup MODE=prod BACKUP_DIR=/private/path [TARGET=vps]' \
	  'make restore MODE=prod BACKUP=/private/path/set RESTORE_PROJECT=leetspeed-recovery-<name>' \
	  'See docs/deployment/RECOVERY.md for downtime, retention and restore safeguards.' \
	  'See docs/deployment/VPS.md. Unqualified up, logs and down use the original project.'
	@printf "\n$(CYAN)========== FT_TRANSCENDENCE ==========$(RESET)\n\n"
	@printf "$(GREEN)make          $(RESET) Build and start services\n"
	@printf "$(GREEN)make build    $(RESET) Build Docker images\n"
	@printf "$(GREEN)make up       $(RESET) Start services\n"
	@printf "$(GREEN)make down     $(RESET) Remove containers\n"
	@printf "$(GREEN)make stop     $(RESET) Stop containers\n"
	@printf "$(GREEN)make restart  $(RESET) Restart services\n"
	@printf "$(GREEN)make re       $(RESET) Rebuild and recreate\n"
	@printf "$(GREEN)make ps       $(RESET) Container status\n"
	@printf "$(GREEN)make logs     $(RESET) Follow service logs\n"
	@printf "$(GREEN)make health   $(RESET) Check monitoring targets\n"
	@printf "$(GREEN)make cert-local$(RESET) Prepare local HTTPS certificates\n"
	@printf "$(GREEN)make cert-bootstrap$(RESET) Request the initial production certificate\n"
	@printf "$(GREEN)make cert-renew$(RESET) Renew production TLS and reload Nginx\n"
	@printf "$(GREEN)make seed-demo$(RESET) Add local demo accounts and friendships\n"
	@printf "$(GREEN)make config   $(RESET) Validate configuration\n"
	@printf "$(YELLOW)make clean    $(RESET) Remove containers and images\n"
	@printf "$(RED)make fclean   $(RESET) Full cleanup including data\n\n"

.PHONY: cert-local cert-bootstrap cert-renew
.PHONY: all seed-demo build up down stop restart re ps logs \
        config health clean fclean help

.PHONY: dev prod deploy status
