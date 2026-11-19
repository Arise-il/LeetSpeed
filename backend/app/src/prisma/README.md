# Prisma

## Purpose

Prisma is the API's database client. This module gives feature services one shared PostgreSQL connection instead of each feature creating its own client.

## How it works

`PrismaModule` is global, so modules can inject `PrismaService`. The service extends Prisma's generated client, connects through Prisma 7's PostgreSQL driver adapter when Nest starts, and closes it during shutdown. The database URL comes from `DATABASE_URL` in `.env`; `prisma.config.ts` supplies that URL to the Prisma CLI.

## Endpoints

This module has no HTTP endpoints. It is used internally by feature services.

## Data model

`prisma/schema.prisma` currently declares the PostgreSQL provider and generates the client under `src/generated/prisma`. Models and migrations are added in the Phase 1 schema steps.

## Rules

1. Only services use `PrismaService`; controllers stay database-free.
2. Change the schema through a new migration, never by editing an applied migration.
3. Generate the client after changing `schema.prisma` with `npx prisma generate`.

## Decisions / Contract concerns

The module is global because every feature needs the same database client and Nest controls its lifecycle in one place.

## Try it

```bash
npx prisma generate
npx prisma db execute --stdin <<'SQL'
SELECT 1;
SQL
```

Use `npx prisma migrate dev` to create and apply development migrations, `npx prisma migrate deploy` to apply committed migrations, and `npx prisma migrate reset` to reset a local development database.

