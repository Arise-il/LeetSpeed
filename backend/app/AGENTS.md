# AGENTS.md — ft_transcendence backend

NestJS + Prisma + PostgreSQL REST API with plain-WebSocket real-time, for a multiplayer typing-race platform.
The roadmap is `Plan.md`. It mirrors the Notion workspace "ft_transcendence" (Phases → Tasks) and is split into small numbered steps (0.1, 0.2, 1.1, ...). This file holds the rules for every run.

## Start of every run
1. Read `Plan.md` sections 1 to 4, then the step you were asked to do.
2. If no step is named, do the **next unchecked step** in the section 6 tracker. One step only.
3. Inspect the existing code first. If the step's work already exists (some Notion tasks are Done or In review), **verify it and fix only the gaps**. Do not recreate it.

## Working rules
- **One step per run.** When it is finished, stop and report. Do not begin the next step.
- Keep diffs small. No refactors outside the current step.
- Controllers stay thin. Business logic lives in services. Only services use `PrismaService`.
- Every request body and query uses a DTO validated with `class-validator`. No untyped `@Body()`.
- Every route lives under `/api` (except `/health`) and every error uses the envelope `{ "error": { "code", "message" } }`.
- Identity comes only from the access token. Never accept `userId` or `ownerId` from a body, query, or path to decide who the caller is.
- Never return password hashes, refresh-token hashes, or other users' emails.
- For rooms, matches and room/match WebSocket messages, `Plan.md` steps 4.1, 4.2, 5.1a and 5.2 are the frontend contract: exact paths, field names, lowercase enum values, error codes. Do not rename fields. Raise doubts under "Contract concerns" in the module README, but implement as written.
- Schema changes are new migrations; never edit an already-applied migration. Schema work normally belongs to Phase 1.
- Never commit secrets. Configuration goes through `.env` and `@nestjs/config`; keep `.env.example` current.
- Steps 5.1b, 6.2 and 6.3 require writing a proposal under `docs/` and **stopping** for approval. Do not build past them until told to.
- When something is ambiguous, choose the simplest option, record it under "Decisions" in the module README, and continue. Ask only when blocked.
- Write READMEs in plain language so a newcomer understands each module: purpose, how it works, endpoints, rules, how to try it.

## Commands
```bash
docker compose up --build                      # start Postgres + the API (from step 0.5)
docker compose exec backend <command>          # run any command below inside the container
npm run start:dev
npm run build
npm run lint
npm test                                          # unit tests
npm run test:e2e                                  # end-to-end tests
npx prisma migrate dev                            # create/apply a migration
npx prisma migrate reset                          # reset the database and reseed
```
Before step 0.5 exists, start only the database with `docker compose up -d db`. Once the backend runs in a container, run Prisma, tests and seeds **inside** it with `docker compose exec backend ...`. Inside containers the database host is `db`, never `localhost`.
If a script does not exist in `package.json`, use the closest equivalent and mention it in your report.

## Definition of done
- build, lint, unit tests and e2e tests pass
- new endpoints appear correctly in Swagger (`/docs`)
- the module's `README.md` is written from the template in `Plan.md` section 3
- the step's box is ticked in the `Plan.md` section 6 tracker
- a short report is posted

## Report format
```
Step X.Y — <name>: done / partial / blocked
Changed: <files or modules>
Verified existing work: <what already existed and was only checked>
Decisions / contract concerns: <anything ambiguous you resolved>
Skipped: <anything not done and why>
Next: Step X.Z — <name>
```
