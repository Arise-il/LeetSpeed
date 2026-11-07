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
- `status`: Friendship status (`PENDING`, `ACCEPTED`, `DECLINED`, or `BLOCKED`), defaults to `PENDING`.
- `createdAt`: Request creation timestamp.
- `respondedAt`: Optional timestamp recording when the request was answered.

Each friendship has two explicit relations with `User`:

- `Requested`: The user who sent the request.
- `Received`: The user who received the request.

The combination of `requesterId` and `addresseeId` is unique to prevent duplicate requests in the same direction.

## Migration Workflow

Prisma Migrate manages database schema changes through migration files.

### Create a migration

After modifying `schema.prisma`, create a migration:

```bash
npx prisma migrate dev --name migration_name
```

### Check migration status

```bash
npx prisma migrate status
```

### Generate Prisma Client

```bash
npx prisma generate
```

### Important Rules

- Never modify an existing migration that has already been applied.
- Create a new migration for every subsequent schema change.
- Use descriptive migration names.
- Generate the Prisma Client after schema changes.
- Keep database credentials in environment variables, never in Git.
