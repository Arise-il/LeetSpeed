# Prisma Database

## Database Models

This project uses Prisma ORM with PostgreSQL.

### User

The `User` model represents a registered player.

- `id`: Unique auto-incrementing identifier.
- `username`: Unique username.
- `email`: Unique email address.
- `passwordHash`: Optional hashed password.
- `fortyTwoId`: Optional unique 42 account identifier.
- `avatarUrl`: Optional profile picture URL.
- `role`: User role (`PLAYER` or `ADMIN`), defaults to `PLAYER`.
- `eloRating`: Player rating, defaults to `1000`.
- `status`: Account status (`ACTIVE`, `SUSPENDED`, or `BANNED`), defaults to `ACTIVE`.
- `suspendedUntil`: Optional suspension expiration date.
- `refreshTokenHash`: Optional hashed refresh token.
- `createdAt`: Account creation timestamp.

### Friendship

The `Friendship` model represents a friendship request between two users.

- `id`: Unique auto-incrementing identifier.
- `requesterId`: ID of the user who sends the request.
- `addresseeId`: ID of the user who receives the request.
- `pairLowId` and `pairHighId`: the lower and higher IDs for the unordered user pair.
  A check constraint keeps them canonical, and their unique index prevents a second
  row for an opposing-direction request.
- `status`: Friendship status (`PENDING`, `ACCEPTED`, `DECLINED`, or `BLOCKED`), defaults to `PENDING`.
- `createdAt`: Request creation timestamp.
- `respondedAt`: Optional timestamp recording when the request was answered.

Each friendship has two explicit relations with `User`:

- `Requested`: The user who sent the request.
- `Received`: The user who received the request.

The combination of `requesterId` and `addresseeId` is unique to prevent duplicate
requests in the same direction. The canonical pair is unique across both directions.
When a declined pair requests again, the existing row is reopened with the new sender
and recipient orientation.

### Paragraph

The `Paragraph` model stores reusable typing text. Each paragraph has a difficulty and language, and may optionally record the user who created it. Matches can reference a paragraph, while custom-text matches store their exact text directly instead.

### Room

The `Room` model is a persistent multiplayer lobby. It stores its owner, unique six-character room code, player limit, paragraph configuration, time limit, status, and an optional reference to the match currently running in the room.

A room remains open after a match finishes so it can host later matches. Its historical matches are kept through the `matches` relation; `currentMatch` is only the match currently in progress.

### RoomParticipant

The `RoomParticipant` model records a user's membership in a room, including readiness and join/leave times. A user may have only one membership record per room.

An **active participant** is a record whose `leftAt` is `NULL`. Setting `leftAt` preserves participation history instead of deleting it.

### Match

The `Match` model records one race played in a room. It stores the exact paragraph text used, duration, lifecycle status, optional source paragraph, start/end times, and an optional winner. `paragraphId` is nullable because a custom room paragraph has no reusable `Paragraph` record.

### MatchParticipant

The `MatchParticipant` model stores a real user's result in one match. It records words per minute, accuracy, finishing position, and optional finish time. Each user can appear only once in a match through the unique `(matchId, userId)` pair.

## Entity overview

```text
User
 ├─ sends / receives → Friendship
 ├─ creates → Paragraph
 ├─ owns → Room
 ├─ joins → RoomParticipant ← Room
 └─ races in → MatchParticipant ← Match ← Room

Paragraph → Match (optional source text)
Room → Match (one current match, many historical matches)
```

The discontinued competition models were removed in the latest cleanup migration. Historical migration files retain their original definitions so existing development databases can upgrade safely.

## Production migrations and reference data

The one-shot Compose migration service runs the following command from the app directory.

```bash
npx prisma migrate deploy --config prisma7.config.ts
```

The backend waits for a successful exit. If a migration fails, inspect the migration
logs and database state before retrying. Do not reset a persistent database.

The reference migration adds nine English passages for practice and races, three per
difficulty. It skips matching English text and preserves existing difficulty and ownership.
Prisma applies the migration once. Later deployments leave edited or deleted passages
alone. Startup requires no demo credentials and creates no users or friendships.
Accounts from older installations remain in place.

## Optional local demo data

Use a private development database only. Check the Docker context and Compose project
before running these commands from the repository root.

1. Configure the local `.env` and start the stack with `make up`. Wait for migrations to finish.
2. Set separate local passwords in `SEED_ADMIN_PASSWORD` and `SEED_PLAYER_PASSWORD`
   in the untracked local `.env` or shell.
3. Run `make seed-demo`. Only this temporary container receives the demo passwords.

The command creates two administrators and five players with verified demo emails,
plus ten accepted friendships between the players. It creates no rooms or matches.
It refuses to run with `NODE_ENV=production`.

If all seven usernames, emails and roles already match, the command leaves all records
unchanged, including passwords and friendship statuses. A partial match or conflict
stops the seed. Use a separate development database instead of overwriting accounts.

## Migration Workflow

Prisma Migrate manages database schema changes through migration files.

### Create a migration

After modifying `schema.prisma`, create a migration:

```bash
npx prisma migrate dev --config prisma7.config.ts --name migration_name
```

### Check migration status

```bash
npx prisma migrate status --config prisma7.config.ts
```

### Generate Prisma Client

```bash
npx prisma generate --config prisma7.config.ts
```

### Important Rules

- Never modify an existing migration that has already been applied.
- Create a new migration for every subsequent schema change.
- Use descriptive migration names.
- Generate the Prisma Client after schema changes.
- Keep database credentials in environment variables, never in Git.
