ifeq ($(wildcard .env),)
$(error .env file not found. Create it using: cp .env.example .env)
endif

.PHONY: all npmi pgenrate pstudio up logs stop down fclean

all: npmi pgenrate up

build: 
	npm run build


npmi:
	npm i

pgenrate:
	npx prisma generate

pstudio:
	npx prisma studio

up:
	docker compose up -d

logs:
	docker compose logs -f backend

stop:
	docker compose stop

down:
	docker compose down

fclean:
	docker compose down --rmi all --volumes --remove-orphans
