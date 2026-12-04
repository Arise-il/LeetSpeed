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
| GET | `/api/matches/:matchId` | Bearer token | Match participant | Returns match details and players |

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
