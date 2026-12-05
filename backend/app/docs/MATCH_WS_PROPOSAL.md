# Match Socket.IO Proposal

**Status:** Proposed for frontend approval  
**Scope:** Plan step 5.1b, based on `LeetSpeed-Race-WebSocket-Guide.pdf` and the
team decision to use Socket.IO.

## Goal

Reuse the authenticated Socket.IO connection opened for the waiting room. The
server owns the race clock, accepted input, progress, and final score. The PDF's
event names and room snapshot remain the frontend-facing flow; this proposal
adds the payload and lifecycle details needed to implement them safely.

## Transport and authentication

- Use the existing default Socket.IO namespace and `/socket.io` path.
- The client connects with the access token in Socket.IO `auth.token`, matching
  `SocketGateway`'s handshake authentication.
- Socket.IO event names carry the message type; payloads are JSON objects. Do
  not wrap them in a `{ "type": ... }` field.
- After authentication, each socket joins the private `user:<userId>` room.
  A successful `room:sync` also joins `room:<roomId>` after verifying that the
  user is an active room participant.
- The REST start endpoint commits the match first, then emits
  `match:starting` with `{ roomId, matchId }` to the active players' private user
  rooms. Clients use the existing room socket and send `room:sync` to obtain the
  race snapshot.

## Session identity and phases

- Use `Match.id` as `sessionId`. Every rematch creates a new Match row and a new
  session ID.
- `phase` is one of `waiting`, `countdown`, `running`, or `finished`.
- Map `MatchStatus.STARTING` to `countdown`, `RACING` to `running`, and
  `FINISHED` to `finished`. A waiting room without a current match reports
  `waiting`.
- Proposed countdown: the server chooses `startAt = now + 3 seconds` after the
  room starts. `endAt = startAt + duration * 1000`. Keep both timestamps in
  epoch milliseconds and use the same values in every snapshot. The countdown
  length needs frontend confirmation.
- Persist the chosen `startAt` in the match's `startedAt` field so lookup and
  reconnect snapshots use the same clock. The server moves the match and room
  to `RACING` at `startAt` and closes the race at `endAt`.

## Events

Socket.IO event names are shown separately from their payloads.

### Client to server: `room:sync`

Sent when the race page opens and again after `match:starting` if the room's
state needs to be refreshed.

```json
{ "roomId": 42 }
```

The server verifies active room membership, joins `room:42`, then emits
`room:snapshot` to that socket.

### Server to client: `room:snapshot`

```json
{
  "sessionId": 500,
  "selfId": 7,
  "phase": "countdown",
  "passage": "The exact stored passage.",
  "duration": 60,
  "players": [
    { "id": 7, "name": "Othman", "avatarUrl": null, "progress": 0, "hasStarted": false },
    { "id": 9, "name": "Sara", "avatarUrl": "/uploads/sara.png", "progress": 0, "hasStarted": false }
  ],
  "startAt": 1800000003000,
  "endAt": 1800000063000
}
```

`selfId` comes from the authenticated token. `passage` is `Match.paragraphText`;
`duration` is `Match.maxTime`. For a room with no current match, `sessionId`,
`passage`, `startAt`, and `endAt` are `null`; `duration` and the active players
still describe the room. A snapshot during a race contains the latest server
progress and `hasStarted` state, allowing a reconnecting client to resync.

### Client to server: `race:started`

Sent once when the client unlocks typing at `startAt`, before the first keypress.
A late client may acknowledge after `startAt` but before `endAt`.

```json
{ "sessionId": 500, "observedStartAt": 1800000003012 }
```

The server accepts one acknowledgement per player and ignores acknowledgements
for the wrong session or after `endAt`.

### Server to room: `race:status`

Broadcast after a player's first valid acknowledgement.

```json
{ "sessionId": 500, "startedPlayerIds": [7, 9] }
```

### Client to server: `race:progress`

The PDF asks clients to send their percentage when it changes, every 100 ms.
Percentage alone is not sufficient for the server to validate accepted
characters or calculate mistakes. Proposed payload:

```json
{
  "sessionId": 500,
  "sequence": 12,
  "attemptedCharacters": "quick ",
  "typedLength": 6,
  "checksum": "sha256-of-all-attempted-characters"
}
```

`attemptedCharacters` contains only the new key attempts since the previous
sequence, including incorrect keys. The server checks sequence ordering and
session, compares each attempted character with the next passage character,
advances only on a match, and increments mistakes otherwise. It calculates
progress from accepted characters. `typedLength` and `checksum` are consistency
checks, not proof that the browser used a physical keyboard. Clients may update
their own bar immediately; server broadcasts remain authoritative.

The client batches attempts and sends at most once per 100 ms when it has new
input. The server rate-limits each socket to 10 progress events per second and
rejects oversized batches. Frontend approval is needed for adding
`attemptedCharacters` to the PDF's percentage-only payload.

### Server to room: `race:state`

Every 100 ms, if accepted progress changed, broadcast each player's latest
server-computed percentage:

```json
{
  "sessionId": 500,
  "players": [
    { "id": 7, "progress": 45 },
    { "id": 9, "progress": 30 }
  ]
}
```

### Client to server: `race:finish`

Sent when the client completes the passage. The client-reported fields mirror
the PDF but are telemetry only; the server ignores them for ranking and
recomputes the result from accepted input and its clock.

```json
{
  "sessionId": 500,
  "progress": 100,
  "wpm": 120,
  "accuracy": 98.5,
  "mistakes": 2,
  "acceptedCharacters": 44
}
```

The server accepts one finish per player. Proposed server calculations:

- `progress`: accepted characters divided by passage length, as a percentage.
- `mistakes`: incorrect character attempts processed by the server.
- `accuracy`: accepted character attempts divided by all character attempts,
  multiplied by 100; zero attempts yields zero accuracy.
- `wpm`: accepted characters divided by five and elapsed race minutes. Use
  server time from `startAt`; cap elapsed time at `endAt`.

The accuracy and WPM formulas need frontend confirmation. Backspace behavior is
also open; proposed behavior is to ignore backspace and keep the cursor at the
first unmatched passage character.

### Server to room: `race:results`

Close the race when all non-forfeited participants finish, or at `endAt`,
whichever comes first. At `endAt`, finalize remaining players using their last
server-recorded progress. Broadcast the ranking in placement order:

```json
{
  "sessionId": 500,
  "ranking": [
    { "id": 9, "placement": 1, "progress": 100, "wpm": 120, "accuracy": 98.5, "mistakes": 2 },
    { "id": 7, "placement": 2, "progress": 85, "wpm": 102, "accuracy": 97.1, "mistakes": 3 }
  ]
}
```

Proposed tie-break: higher accepted character count first, then earlier
server-recorded finish time. A timed-out player with no accepted input still
receives a result row.

## Reconnection and disconnects

- Socket.IO reconnect uses the same `auth.token` handshake. After reconnect,
  the client sends `room:sync` and receives a fresh snapshot for the current
  phase and the same `sessionId`.
- Progress sequences are idempotent: ignore a repeated or older sequence.
- Start a 10-second disconnect grace period. Reconnection within the grace
  period cancels it and restores the current snapshot.
- If the grace period expires, mark the player forfeited. A forfeiting player
  receives the last placement and has no Elo effect, following the default in
  `Plan.md`.
- If the API process restarts during an active race, the current schema does
  not persist progress or started-player state. Decide whether to persist that
  session state or mark the match `ABORTED`; do not silently resume from a
  partial in-memory state.

## Errors and isolation

- Only active room participants may `room:sync`; unauthorized users receive a
  `room:error` event with `{ code: "NOT_ROOM_PARTICIPANT", message }` and are
  not added to the room's Socket.IO channel.
- Ignore events with a stale `sessionId`, an invalid sequence, or a timestamp
  after `endAt`; return a `race:error` event with a stable code for rejected
  client messages.
- Broadcast race state only to `room:<roomId>`. Keep `match:starting` limited
  to the participant `user:<id>` rooms.
- Do not trust client-supplied `progress`, `wpm`, `accuracy`, `mistakes`, or
  `acceptedCharacters` for persisted results.

## Open items for frontend approval

1. Confirm the proposed 3-second countdown.
2. Confirm `Match.id` as `sessionId`.
3. Approve the `attemptedCharacters` addition so the server can validate input;
   confirm the 100 ms batching and 10 events/second limit.
4. Confirm the accuracy/WPM formulas and backspace behavior.
5. Confirm tie-break order and whether all-finished closes immediately.
6. Decide whether active race state must survive an API process restart.
7. Confirm whether the existing `match:starting` event is needed in addition
   to `room:snapshot`.

## Contract notes

The frontend PDF is a flow-level contract. This proposal chooses Socket.IO
event-name framing, while `Plan.md` currently says plain WebSocket with a JSON
`type` field. The transport choice in this proposal follows the team's explicit
Socket.IO decision; reconcile the older Plan text before implementation.

The PDF also asks clients to send percentage and client-computed finish metrics.
This proposal preserves those metrics as local UI values or telemetry but keeps
the backend authoritative for the persisted result, as required by the race
engine plan.
