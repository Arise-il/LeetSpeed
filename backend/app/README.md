# ft_transcendence backend

NestJS, Prisma, and PostgreSQL backend for the typing-race platform.

## Prerequisites

- Docker with Docker Compose (recommended)
- Node.js 20+ and npm (only when running the API on the host)

## Configuration

Create a local environment file before starting either workflow:

```bash
cp .env.example .env
```

The sample values are for local development only. Do not commit `.env`.

## Database

PostgreSQL data lives in the named `postgres_data` volume. `docker compose down` preserves it; `docker compose down -v` removes it.

## Run everything in Docker

```bash
docker compose up --build
```

The API is available at `http://localhost:3000`; it hot-reloads when source files change. The backend container uses `db` as its database host, while host tools continue to use `localhost` from `.env`.

Daily Docker commands:

```bash
docker compose logs -f backend
docker compose exec backend sh
docker compose exec backend npm test
docker compose exec backend npx prisma db seed
```

The backend entrypoint runs `prisma generate` and `prisma migrate deploy` before starting the application. After changing `prisma/schema.prisma`, restart the backend or run:

```bash
docker compose exec backend npx prisma generate
```

On Linux, a bind-mount permission issue can be resolved by adding `user: "${UID}:${GID}"` to the `backend` Compose service.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run start:dev` | Start the API with watch mode. |
| `npm run build` | Compile the production build. |
| `npm run start:prod` | Run the compiled API. |
| `npm run lint` | Check source and test linting. |
| `npm test` | Run unit tests. |
| `npm run test:e2e` | Run end-to-end tests. |

## Production image

```bash
docker build --target prod .
```

This target installs production dependencies only, copies the compiled application and Prisma schema, and runs as the non-root `node` user.
