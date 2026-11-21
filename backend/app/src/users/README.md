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
| GET | `/api/users` | Bearer token | Admin | Paginated search of public user data |
| GET | `/api/users/me` | Bearer token | User | Returns the caller’s full profile |
| PATCH | `/api/users/me` | Bearer token | User | Changes the caller’s username |
| POST | `/api/users/me/avatar` | Bearer token | User | Uploads or replaces the caller’s avatar |
| GET | `/api/users/:id` | Bearer token | User | Returns a public profile |

### `GET /api/users`

Optional query: `page` (default `1`), `limit` (default `20`, maximum `100`),
`search` (case-insensitive username substring). Returns `{ data, page, limit, total }`.
Rows include `id`, `username`, `avatarUrl`, `eloRating`, and basic match stats; they
do not include email or credential fields. Errors: `401 UNAUTHENTICATED`,
`403 INSUFFICIENT_PERMISSIONS`, `400 VALIDATION_ERROR`.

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

Returns `id`, `username`, `avatarUrl`, `eloRating`, and basic match statistics. It
does not return email. The `id` must be an integer. Errors: `400 BAD_REQUEST`,
`401 UNAUTHENTICATED`, `404 NOT_FOUND`.

## Data model

Uses the Prisma `User` and `MatchParticipant` models. Profile match statistics count
only participations in finished matches.

## Rules

1. Caller identity comes from the access token, never a request-supplied user ID.
2. Admin search returns only public profile fields and is paginated.
3. Public profile responses never include email or credential hashes.
4. Username uniqueness is enforced by the database; duplicate values return `409`.
5. Avatar files have generated names, and only local `/uploads/` avatars are removed
   during replacement.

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

curl -X POST -H 'Authorization: Bearer <access-token>' \
  -F 'file=@avatar.png' http://localhost:3000/api/users/me/avatar
```
