# Matches Module

## Purpose

The Matches module exposes stored match details to players who participated in
that match. It reads the paragraph saved at match creation, so custom text is
returned exactly as played.

## How it works

`MatchesController` validates the match ID and gets the caller ID from the access
token. `MatchesService` checks participant membership in the database and maps
the stored match into the API response.

## Endpoints

| Method | Path | Auth | Role | What it does |
|---|---|---|---|---|
| POST | `/api/rooms/:roomId/start` | Bearer token | Room owner | Selects the room paragraph and creates a match |
| GET | `/api/matches/:matchId` | Bearer token | Match participant | Returns match details and players |

### `POST /api/rooms/:roomId/start`

Returns `{ matchId, roomId, status: "starting", paragraph, maxTime, players }`.
The caller must own a waiting room with at least two active players, and every
active player must be ready. Random rooms choose a stored paragraph matching
their difficulty; custom rooms use their configured text exactly. The selected
text is copied into the match so later reads return what players raced on.

Errors: `400 INVALID_CONFIG`, `401 UNAUTHENTICATED`, `403 NOT_ROOM_OWNER`,
`404 ROOM_NOT_FOUND`, `409 ROOM_NOT_WAITING`, `409 NOT_ENOUGH_PLAYERS`,
`409 PLAYERS_NOT_READY`, and `409 NO_PARAGRAPH_AVAILABLE`.

### `GET /api/matches/:matchId`

Returns `{ matchId, roomId, status, paragraph, maxTime, startedAt, players }`.
The paragraph contains `paragraphId` (null for custom text) and the exact stored
text. Status values are lowercase. A caller who is not a participant receives
the same `404 MATCH_NOT_FOUND` response as an unknown match ID.

## Data model

Reads `Match`, `MatchParticipant`, and the participating users' username and
avatar URL.

## Rules

1. Match data is returned only when the authenticated user has a participation row.
2. The API returns `Match.paragraphText`; it never selects a replacement paragraph.
3. The caller identity comes only from the access token.
4. Starting a match creates its participant rows and updates the room in one transaction.

## Decisions / Contract concerns

After the start transaction commits, the socket gateway emits the Socket.IO event
`match:starting` with `{ roomId, matchId }` to each connected participant. Each
authenticated socket joins its private `user:<id>` room on connection, so unrelated
users do not receive the event. Offline clients can fetch the stored match details
through the lookup route when they reconnect.

## Try it

```sh
curl -X POST http://localhost:3000/api/rooms/42/start \
  -H 'Authorization: Bearer <access-token>'

curl http://localhost:3000/api/matches/500 \
  -H 'Authorization: Bearer <access-token>'
```
