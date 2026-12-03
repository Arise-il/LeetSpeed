# Users Module

## Purpose

The Users module provides authenticated profile reads and username updates, public
profile lookup, admin user search, and avatar uploads.

## How it works

`UsersController` gets caller identity from the access token and validates request
data through DTOs and Nest pipes. `UsersService` reads and updates user/profile data
through Prisma. Avatar uploads are signature-checked, stored under `UPLOAD_DIR`,
and served by the app at `/uploads`.

## Endpoints

| Method | Path | Auth | Role | What it does |
|---|---|---|---|---|
| GET | `/api/profile` | Bearer token | User | Returns the caller’s profile, race stats, and recent games |
| GET | `/api/users` | Bearer token | Admin | Paginated search of public user data |
| GET | `/api/users/me` | Bearer token | User | Returns the caller’s full profile |
| PATCH | `/api/users/me` | Bearer token | User | Changes the caller’s username |
| POST | `/api/users/me/avatar` | Bearer token | User | Uploads or replaces the caller’s avatar |
| GET | `/api/users/:id` | Bearer token | User | Returns a public profile |
| GET | `/api/users/:id/matches` | Bearer token | User | Paginated finished match history for a user |
| GET | `/api/leaderboard` | Bearer token | User | Paginated users ordered by Elo rating |

### `GET /api/users`

Optional query: `page` (default `1`), `limit` (default `20`, maximum `100`),
`search` (case-insensitive username substring). Returns `{ data, page, limit, total }`.
Rows include `id`, `username`, `avatarUrl`, `eloRating`, and basic match stats; they
do not include email or credential fields. Errors: `401 UNAUTHENTICATED`,
`403 INSUFFICIENT_PERMISSIONS`, `400 VALIDATION_ERROR`.

### `GET /api/profile`

Returns the authenticated caller’s `id`, `username`, `avatarUrl`, `joinedAt`,
`eloRating`, and `globalRank`, plus `stats` and the ten most recent finished
`recentGames`. The caller ID comes only from the access token. Match statistics
include finished participations only; an account with no finished races receives
zero values and an empty recent-games list. `globalRank` orders equal Elo ratings
by ascending user ID. A recent game’s `mode` is its room time limit formatted in
seconds (for example, `30s`), and difficulty uses lowercase enum values or `null`
for custom rooms. The current schema has no numbers or punctuation settings, so
those two recent-game flags are returned as `false`. Errors: `401 UNAUTHENTICATED`,
`404 NOT_FOUND`.

Example response:

```json
{
  "id": 42,
  "username": "ilyas",
  "avatarUrl": null,
  "joinedAt": "2026-09-23T12:00:00.000Z",
  "eloRating": 1000,
  "globalRank": 200,
  "stats": {
    "bestWpm": 225,
    "averageWpm": 156,
    "averageaccuracy": 98.2,
    "racesWon": 50,
    "totalRaces": 420
  },
  "recentGames": [
    {
      "id": 10,
      "playedAt": "2026-11-09T14:30:00.000Z",
      "mode": "30s",
      "difficulty": "easy",
      "numbers": false,
      "punctuation": false,
      "wpm": 120,
      "accuracy": 99.1
    }
  ]
}
```

### `GET /api/users/me`

Returns the caller’s public profile fields plus email, role, status, and creation date.
Errors: `401 UNAUTHENTICATED`, `404 NOT_FOUND`.

### `PATCH /api/users/me`

Body: `{ "username": "new-name" }`. Returns the updated own profile. Errors:
`400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND`, `409 CONFLICT`.

### `POST /api/users/me/avatar`

Send one multipart field named `file`. JPEG, PNG, and WebP are accepted up to 2 MB.
The detected file signature must match the declared MIME type. Files larger than
2 MB receive `413 PAYLOAD_TOO_LARGE`. Success returns
`{ "avatarUrl": "/uploads/<generated-filename>" }`. Replacing an avatar updates the
database before deleting an old local `/uploads/` file. A failed lookup or database
update removes the new file and preserves the old one. Errors: `400 BAD_REQUEST` or
`400 INVALID_AVATAR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND`, `413 PAYLOAD_TOO_LARGE`.

### `GET /api/users/:id`

Returns the public profile shape shown for `GET /api/profile`: `id`, `username`,
`avatarUrl`, `joinedAt`, `eloRating`, `globalRank`, detailed race statistics, and
recent games. The ID comes from the route parameter. The response does not include
email or credential fields. The `id` must be an integer. Errors: `400 BAD_REQUEST`,
`401 UNAUTHENTICATED`, `404 NOT_FOUND`.

### `GET /api/users/:id/matches`

Optional query: `page` (default `1`), `limit` (default `20`, maximum `100`). Returns
`{ data, page, limit, total }`. Each `data` entry contains `matchId`, `roomId`,
`wpm`, `accuracy`, `position`, `finishedAt`, and `endedAt`. Only finished matches
are included, ordered newest first; ties use descending match ID. A valid user with
no finished matches receives an empty `data` array. Errors: `400 BAD_REQUEST` for
an invalid ID, `400 VALIDATION_ERROR` for invalid pagination, `401 UNAUTHENTICATED`,
and `404 NOT_FOUND` for an unknown user.

Example response:

```json
{
  "data": [
    {
      "matchId": 22,
      "roomId": 9,
      "wpm": 85,
      "accuracy": 98.5,
      "position": 1,
      "finishedAt": "2026-01-01T23:59:00.000Z",
      "endedAt": "2026-01-02T00:00:00.000Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1
}
```

### `GET /api/leaderboard`

Optional query: `page` (default `1`), `limit` (default `20`, maximum `100`). Returns
`{ data, page, limit, total }`; entries contain `id`, `username`, `avatarUrl`, and
`eloRating`, ordered by rating descending and then user ID ascending. The response
contains public profile fields only. Errors: `400 VALIDATION_ERROR` for invalid
pagination and `401 UNAUTHENTICATED`.

Example response:

```json
{
  "data": [
    {
      "id": 3,
      "username": "top-player",
      "avatarUrl": null,
      "eloRating": 1600
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 5
}
```

## Data model

Uses the Prisma `User`, `Match`, and `MatchParticipant` models. Profile match
statistics and match history count only participations in finished matches. The
leaderboard reads public user fields and Elo ratings.

## Rules

1. Caller identity comes from the access token, never a request-supplied user ID.
2. Admin search returns only public profile fields and is paginated.
3. Public profile responses never include email or credential hashes.
4. Username uniqueness is enforced by the database; duplicate values return `409`.
5. Avatar files have generated names, and only local `/uploads/` avatars are removed
   during replacement.
6. Match history is scoped to the requested user and includes no unrelated
   participants or private account fields.
7. Leaderboard ordering is deterministic when Elo ratings tie.

## Decisions / Contract concerns

- Avatar URLs are relative paths under `/uploads`; clients resolve them against the
  backend origin.
- File signature detection is a format check; it does not guarantee that every file
  is fully decodable as an image.

## Try it

```sh
curl -H 'Authorization: Bearer <admin-token>' \
  'http://localhost:3000/api/users?page=1&limit=20&search=racer'

curl -H 'Authorization: Bearer <access-token>' \
  http://localhost:3000/api/users/me

curl -H 'Authorization: Bearer <access-token>' \
  'http://localhost:3000/api/users/12/matches?page=1&limit=20'

curl -H 'Authorization: Bearer <access-token>' \
  'http://localhost:3000/api/leaderboard?page=1&limit=20'

curl -X POST -H 'Authorization: Bearer <access-token>' \
  -F 'file=@avatar.png' http://localhost:3000/api/users/me/avatar
```
