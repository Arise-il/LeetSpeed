# AGENTS.md — ft_transcendence backend

NestJS + Prisma + PostgreSQL REST API with plain-WebSocket real-time, for a multiplayer typing-race platform.
The roadmap is `Plan.md`. It mirrors the Notion workspace "ft_transcendence" (Phases → Tasks) and is split into small numbered steps (0.1, 0.2, 1.1, ...). This file holds the rules for every run.

## Start of every run
1. Read `Plan.md` sections 1 to 4, then identify the step to examine.
2. If asked about the next task or if no specific step is named, target the **next unchecked step** in the section 6 tracker.
3. **Audit only — strictly read-only:** When asked about a step or next task, inspect the existing code and verify what has been implemented. Spot errors, regressions, contract mismatches, or missing edge cases. **Do not modify, generate, or edit any code.**

## Working rules
- **Read-only execution (No code edits):** Never modify or edit code files directly. Your only role when queried about tasks is to verify existing work, identify gaps/bugs, and outline what needs fixing so the developer can make the changes.
- **One step per run.** Focus analysis solely on the target step. Do not jump ahead.
- Keep recommendations minimal and scoped strictly to the current step.
- Verify architectural constraints:
  - Controllers stay thin; business logic lives in services; only services access `PrismaService`.
  - Every request body and query must use a DTO validated with `class-validator` (flag any untyped `@Body()`).
  - Every route must live under `/api` (except `/health`) and errors must strictly adhere to `{ "error": { "code", "message" } }`.
  - Identity must derive solely from the access token; flag any route accepting `userId` or `ownerId` from body/query/params to decide caller identity.
  - Flag any leakage of password hashes, refresh-token hashes, or other users' emails.
  - Rooms, matches, and WebSocket messages must match the frontend contract in `Plan.md` steps 4.1, 4.2, 5.1a, and 5.2 (exact paths, field names, lowercase enum values, error codes).
  - Verify that schema changes use new migrations and do not edit existing migrations.
  - Flag any committed secrets or missing `.env.example` configurations.
- Verify that steps requiring proposals (5.1b, 6.2, 6.3) exist under `docs/` before reviewing implementation details.

## Commands (For running audits & checks)
```bash
docker compose up --build                       # start Postgres + the API (from step 0.5)
docker compose exec backend <command>           # run verification commands inside the container
npm run lint                                    # check for linting errors
npm test                                        # verify unit tests pass
npm run test:e2e                                # verify end-to-end tests pass
npx prisma migrate status                       # verify migration alignment