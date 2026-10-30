# Users API

A NestJS REST API backed by PostgreSQL and Prisma. It exposes a minimal `User`
resource with `id`, unique `email`, and optional `name` fields.

## Prerequisites

- Node.js 24 or later
- Docker with Docker Compose (for the local PostgreSQL database)

## Run locally

1. Install dependencies and start PostgreSQL:

   ```bash
   npm install
   make up
   ```

2. Create a local `.env` file. `postgres-password.txt` contains the database
   password used by Compose; do not commit `.env`.

   ```dotenv
   DATABASE_URL="postgresql://postgres:<password-from-postgres-password.txt>@localhost:5432/postgres"
   PORT=3000
   ```

3. Apply the checked-in schema and start the API:

   ```bash
   npx prisma migrate deploy --config prisma7.config.ts
   npm run start:dev
   ```

The API is available at `http://localhost:3000`.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/users` | Create a user |
| `GET` | `/users` | List users by ascending ID |
| `GET` | `/users/:id` | Fetch one user |
| `PATCH` | `/users/:id` | Update a user |
| `DELETE` | `/users/:id` | Delete a user |

For create and update, `email` must be a valid email address and `name`, when
provided, must be a non-empty string.

```bash
curl -X POST http://localhost:3000/users \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","name":"Ada"}'
```

## Validation and error behaviour

The project originally declared `class-validator` decorators on its DTOs but
never registered Nest's `ValidationPipe`. Decorators alone do not validate an
HTTP request, so malformed emails and unknown fields could be persisted. The
application now enables a global pipe that validates incoming DTOs and rejects
unknown fields with `400 Bad Request`.

Route IDs now use `ParseIntPipe` rather than JavaScript's unary `+` conversion.
This returns a clear `400` for values such as `/users/not-a-number` instead of
passing `NaN` to Prisma. Missing users consistently return `404`, including
updates and deletes. Duplicate emails return `409` for both creation and
updates. These conversions make the API's client errors explicit rather than
leaking database-level errors or producing `500` responses.

## Checks

```bash
npm run lint
npm test
npm run build
npm run test:e2e
```

The end-to-end suite creates a real HTTP listener. In restricted execution
environments that disallow listening on loopback ports, it can fail with
`EPERM`; run it locally or in CI where localhost binding is permitted.

## Database commands

```bash
make status              # inspect the local PostgreSQL container
make logs                # follow PostgreSQL logs
make down                # stop the database and preserve its volume
npx prisma generate --config prisma7.config.ts
```
