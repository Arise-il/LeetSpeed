
# ============================================ #
#              FT_TRANSCENDENCE                #
# ============================================ #

.DEFAULT_GOAL := all

COMPOSE := docker compose
STARTUP_TIMEOUT ?= 180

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

up: build
	@printf "$(BLUE)[START] Starting Transcendence...$(RESET)\n"
	@timeout -k 10s $(STARTUP_TIMEOUT)s $(COMPOSE) up --no-build --wait --wait-timeout $(STARTUP_TIMEOUT)
	@printf "$(GREEN)[SUCCESS] Backend and frontend are healthy.$(RESET)\n"
	@printf "$(CYAN)Application : https://localhost$(RESET)\n"
	@printf "$(CYAN)Grafana     : http://localhost:3001$(RESET)\n"

down:
	@printf "$(YELLOW)[STOP] Removing containers...$(RESET)\n"
	@$(COMPOSE) down
	@printf "$(GREEN)[SUCCESS] Services removed.$(RESET)\n"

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

logs:
	@$(COMPOSE) logs -f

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
	@printf "$(GREEN)make seed-demo$(RESET) Add local demo accounts and friendships\n"
	@printf "$(GREEN)make config   $(RESET) Validate configuration\n"
	@printf "$(YELLOW)make clean    $(RESET) Remove containers and images\n"
	@printf "$(RED)make fclean   $(RESET) Full cleanup including data\n\n"

.PHONY: all seed-demo build up down stop restart re ps logs \
        config health clean fclean help
