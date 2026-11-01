# Backend

NestJS API with PostgreSQL, Prisma, Argon2 password hashing, and separate JWT
credentials for users and administrators. These instructions describe the
current development setup on this branch.

## Requirements

- Node.js 24 or later
- Docker and Docker Compose
- OpenSSL (used only to generate local secrets)

## Safe local setup

Run all commands from `backend/app`.

1. Install the locked dependencies:

   ```bash
   npm ci
   ```

2. Create a local PostgreSQL password. The file is mounted read-only into the
   database container and is ignored by Git:

   ```bash
   umask 077
   openssl rand -hex 32 > postgres-password.txt
   ```

3. Create `.env` and use different random values for every JWT secret:

   ```bash
   POSTGRES_PASSWORD="$(cat postgres-password.txt)"
   cat > .env <<EOF
   DATABASE_URL="postgresql://postgres:${POSTGRES_PASSWORD}@localhost:5432/postgres"
   PORT=3000
   JWT_ACCESS_SECRET="$(openssl rand -hex 32)"
   JWT_REFRESH_SECRET="$(openssl rand -hex 32)"
   JWT_ADMIN_SECRET="$(openssl rand -hex 32)"
   EOF
   chmod 600 .env
   unset POSTGRES_PASSWORD
   ```

   Never commit `.env`, `postgres-password.txt`, JWTs, passwords, or copied
   secret values to the repository. Do not reuse production secrets locally.

4. Start the database with the local-only Compose configuration. `compose.yaml`
   binds PostgreSQL to `127.0.0.1`:

   ```bash
   make up
   make status
   ```

5. Generate the Prisma client and apply checked-in migrations:

   ```bash
   npx prisma generate --config prisma7.config.ts
   npx prisma migrate deploy --config prisma7.config.ts
   ```

6. Start the API:

   ```bash
   npm run start:dev
   ```

   The API listens at `http://127.0.0.1:3000` (or the value of `PORT`).

`docker-compose.yml` is an older alternate configuration. It exposes services
more broadly and expects a different set of variables; use `compose.yaml` for
local development unless that file has been reviewed and updated.

## Current routes

| Method | Path | Authentication |
| --- | --- | --- |
| `POST` | `/auth/signup` | Public user signup |
| `POST` | `/auth/signin` | Public user signin |
| `POST` | `/auth/refresh` | User refresh token |
| `GET` | `/auth/test` | User access JWT |
| `GET` | `/users` | User or admin JWT |
| `POST` | `/users` | Currently exposed by the users controller |
| `GET` | `/users/:id` | Currently exposed by the users controller |
| `PATCH` | `/users/:id` | Currently exposed by the users controller |
| `DELETE` | `/users/:id` | Currently exposed by the users controller |
| `POST` | `/admin/signin` | Public existing-admin signin |
| `POST` | `/admin/refresh` | Admin refresh token |
| `DELETE` | `/admin/deleteuser/:id` | Admin access JWT |

There is no admin-signup route. An administrator must be provisioned through a
trusted process with an Argon2 password hash. Do not add credentials to this
README or test with a real account.

Example user signup:

```bash
curl -i -X POST http://127.0.0.1:3000/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"email":"local-user@example.com","password":"use-a-disposable-password"}'
```

The application enables global DTO validation, rejects unknown request fields,
uses integer validation for route IDs, and returns explicit client errors such
as `400`, `401`, `404`, and `409`. Passwords and refresh tokens are not returned
by the API; refresh credentials are stored as verifiers rather than plaintext.

## Checks

```bash
npm run lint
npm test
npm run build
```

Run the end-to-end suite only where binding a local HTTP port is allowed:

```bash
npm run test:e2e
```

## Database lifecycle

```bash
make status   # show the PostgreSQL container
make logs     # follow PostgreSQL logs
make down     # stop the container and keep its volume
make clean    # stop the container and keep its volume
make fclean   # destructive: remove containers, volume, and images
```

Review migrations before applying them to a shared database. `migrate deploy`
is appropriate for applying checked-in migrations; do not use a destructive
reset against a database containing data you need.
