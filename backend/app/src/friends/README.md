# Friends Module

## Purpose

The Friends module manages player search, friend requests, and accepted friendships.
Every operation uses the caller from the access token and returns public player data
only.

## How it works

`FriendsController` validates query, body, and path inputs and delegates to
`FriendsService`. The service owns all Prisma access, uses the canonical user pair to
prevent reverse-direction duplicates, and performs accept/decline transitions with a
conditional update inside a transaction. `friend.mapper.ts` maps `eloRating` to the
frontend field `rating` and database enums to lowercase relationship states.

The player search route is registered in `UsersController` at `/api/users/search`
before `/api/users/:id`; it delegates relationship-aware lookup to `FriendsService`.

## Endpoints

| Method | Path | Auth | Role | What it does |
|---|---|---|---|---|
| GET | `/api/friends` | Bearer token | User | Lists accepted friends, paginated |
| GET | `/api/friends/requests` | Bearer token | User | Lists incoming or outgoing pending requests |
| GET | `/api/users/search` | Bearer token | User | Searches active players and returns relationship state |
| POST | `/api/friends/requests` | Bearer token | User | Sends a friend request |
| POST | `/api/friends/requests/:requestId/accept` | Bearer token | User | Accepts a pending incoming request |
| POST | `/api/friends/requests/:requestId/decline` | Bearer token | User | Declines a pending incoming request |
| POST | `/api/friends/requests/:requestId/cancel` | Bearer token | User | Cancels a pending outgoing request |
| DELETE | `/api/friends/:userId` | Bearer token | User | Removes an accepted friend |

All list endpoints use the existing pagination response:
`{ data, page, limit, total }`. Defaults are page `1`, limit `20`, maximum limit `100`.
The frontend can request `limit=5` for friends and `limit=2` for incoming requests.

### `GET /api/friends`

Returns the other user in each accepted relationship, sorted alphabetically by
username. Fields: `userId`, `username`, `rating`. Presence is omitted because this
backend has no reliable online-presence source. Errors: `401 UNAUTHENTICATED`,
`400 VALIDATION_ERROR`.

### `GET /api/friends/requests`

Optional `direction` is `incoming` or `outgoing`; it defaults to `incoming`. Results
are newest first. Incoming items contain `requestId`, `sender` (`userId`, `username`,
`rating`), and `createdAt`. Outgoing items contain `requestId`, `receiver` with the
same public fields, and `createdAt`. Errors: `401 UNAUTHENTICATED`,
`400 VALIDATION_ERROR`.

### `GET /api/users/search`

Query: `search` (trimmed, case-insensitive, at least 2 characters), `page`, and
`limit`. Searches active player accounts, excludes the caller and relationships
blocked in either direction, and returns `userId`, `username`, `rating`, and
`relationship` (`none`, `friends`, `outgoing_pending`, or `incoming_pending`).
Outgoing pending results also include `requestId`; other relationship states omit it.
Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`.

### `POST /api/friends/requests`

Body: `{ "receiverUserId": 12 }`. The controller maps the frontend field to the
internal recipient ID; sender identity always comes from the access token. Success
returns `201` with `{ requestId, senderUserId, receiverUserId, status: "pending",
createdAt }`. Errors: `400 SELF_FRIEND_REQUEST` or `VALIDATION_ERROR`,
`401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, or `409 CONFLICT` / a
relationship-specific conflict code.

### `POST /api/friends/requests/:requestId/accept`

Only the request recipient can accept a pending request. Success returns
`{ requestId, status: "accepted", friendUserId }`. Errors: `400 BAD_REQUEST`,
`401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 REQUEST_ALREADY_RESOLVED`.

### `POST /api/friends/requests/:requestId/decline`

Only the request recipient can decline a pending request. Success returns
`{ requestId, status: "declined" }`. Errors: `400 BAD_REQUEST`,
`401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 REQUEST_ALREADY_RESOLVED`.

### `POST /api/friends/requests/:requestId/cancel`

The request body is empty. Only the original sender can cancel a pending request.
Success returns `200` with `{ "requestId": 42, "status": "CANCELLED" }`. The
request is removed from incoming pending lists and search returns relationship
`none` afterward. Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`,
`403 FORBIDDEN`, `404 NOT_FOUND`, or `409 CONFLICT` when the request is no longer
pending or another resolution won a race.

### `DELETE /api/friends/:userId`

`userId` identifies the other user, not the caller. Success is `204 No Content`.
Errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `404 NOT_FOUND`.

All errors use `{ "error": { "code", "message" } }`.

## Data model

Uses `User` and `Friendship`. An accepted Friendship row is the symmetric relationship:
both friend lists find it by matching the caller against either `requesterId` or
`addresseeId`. `pairLowId` and `pairHighId` store the normalized pair and have a unique
constraint so opposing requests cannot create separate rows.

## Rules

1. The caller ID always comes from the access token.
2. Only active `PLAYER` accounts can receive requests or appear in search.
3. A user cannot request themself, an existing friend, or an already-pending pair.
4. An opposing pending request is reported as a conflict; the recipient should accept
   the incoming request instead.
5. A declined pair can start a new request; the existing row is reopened and oriented
   toward the new sender.
6. Accept and decline are allowed only for the recipient of a pending request.
7. The original sender may cancel only a pending request; cancellation is a
   conditional `PENDING` transition performed in a transaction.
8. Accept changes the one relationship row to `ACCEPTED`, making it visible to both
   users. Decline and cancellation set `respondedAt` and remove the request from
   pending lists.
9. Removing an accepted friend deletes the relationship row; either user may request
   again afterward.
10. Search and relationship responses never include email, password hashes, or refresh
   token hashes.

## Decisions / Contract concerns

- Keep Plan.md routes and lifecycle, with a frontend-compatible `receiverUserId` DTO
  and `search` query key. Internally, recipient logic uses the addressee ID.
- Keep the shared `{ data, page, limit, total }` response. The frontend chooses smaller
  page sizes by sending `limit`.
- Use `eloRating` in backend logic and map it to the response field `rating`.
- The PDF suggests rate limiting but no rate limiter is currently configured. Add one
  only when the API-wide limit and response contract are agreed.
- Search requires at least two characters and includes active player accounts only.
  Blocked pairs are hidden from each other’s search results.
- A known request ID belonging to another user returns `403 FORBIDDEN`; an unknown
  request returns `404 NOT_FOUND`.

## Try it

```sh
curl -H 'Authorization: Bearer <access-token>' \
  'http://localhost:3000/api/friends?page=1&limit=5'

curl -H 'Authorization: Bearer <access-token>' \
  'http://localhost:3000/api/friends/requests?page=1&limit=2'

curl -H 'Authorization: Bearer <access-token>' \
  'http://localhost:3000/api/users/search?search=ali&page=1&limit=10'

curl -X POST -H 'Authorization: Bearer <access-token>' \
  -H 'Content-Type: application/json' \
  -d '{"receiverUserId":12}' \
  http://localhost:3000/api/friends/requests

curl -X POST -H 'Authorization: Bearer <access-token>' \
  http://localhost:3000/api/friends/requests/42/cancel
```

## Request lifecycle

```mermaid
stateDiagram-v2
  [*] --> PENDING: send request
  PENDING --> ACCEPTED: recipient accepts
  PENDING --> DECLINED: recipient declines
  PENDING --> CANCELLED: sender cancels
  DECLINED --> PENDING: new request is sent
  CANCELLED --> PENDING: new request is sent
  ACCEPTED --> [*]: either user removes friend
```
