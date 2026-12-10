# Backend Match Flow

**Contract source:** the frontend-owned [`../MATCH-FLOW.md`](../MATCH-FLOW.md).
This document translates that flow into backend responsibilities and
implementation tasks. Keep the event names, payload fields, and client-visible
behavior in the frontend document as the compatibility target.

**Transport:** Socket.IO over the existing authenticated connection. The older
plain-WebSocket wording in `Plan.md` is stale for this feature; do not add a
second transport or wrap Socket.IO events in a `{ "type": ... }` envelope.

## Contract at a glance

| Direction | Event | Payload / acknowledgement |
|---|---|---|
| Client → server | `room:sync` | `{ roomId }` |
| Server → client | `room:snapshot` | Current room and match state, including `serverNow`, `selfInput`, and `ranking` |
| Client → server | `race:started` | `{ sessionId, observedStartAt }` |
| Client → server | `race:progress` | `{ sessionId, sequence, actions }`; reply through the Socket.IO acknowledgement callback |
| Server → room | `race:state` | `{ sessionId, players: [{ id, progress }] }` |
| Client → server | `race:finish` | Client metrics for telemetry only; server determines the official result |
| Server → room | `race:results` | `{ sessionId, ranking }` |

`sessionId` is the match ID. Times are Unix epoch milliseconds; `duration` is
seconds. See the frontend contract for complete JSON examples.

## 1. Authentication and room synchronization

1. Reuse the existing Socket.IO namespace, `/socket.io` path, and access-token
   authentication (`auth.token`). Derive the user ID only from the verified
   token; never accept a client-supplied user ID as identity.
2. On `room:sync`, validate `roomId`, then verify that the authenticated user
   participates in the room's current match. Do not join a Socket.IO room until
   authorization succeeds.
3. Join the authorized socket to `room:<roomId>` and emit `room:snapshot` to
   that socket only. The snapshot's `selfId` is the authenticated user ID.
4. The snapshot must expose the exact frontend fields: `roomId`, `sessionId`,
   `selfId`, `phase`, `passage`, `duration`, `serverNow`, `startAt`, `endAt`,
   `players`, `selfInput`, and `ranking`.
5. `passage` comes from the match's stored `paragraphText`; `duration` comes
   from `Match.maxTime`. Do not select a new paragraph during sync or reconnect.
6. For an active race, rebuild the snapshot from authoritative server state.
   It must restore the caller's `typed`, `correctAttempts`, `mistakes`, and
   `lastProcessedSequence`, plus each player's progress and `hasStarted` state.
   A finished match snapshot includes its final ranking.

The frontend calls `GET /api/matches/:matchId` only when it lacks the room ID
needed for `room:sync`. The existing endpoint remains participant-only.

## 2. Match phases and clock

Map persisted match state to the client phases:

| Backend state | Client `phase` |
|---|---|
| Room has no current match | `waiting` |
| Match is `STARTING` and current time is before `startAt` | `countdown` |
| Match is `RACING` and current time is before `endAt` | `running` |
| Match is `FINISHED` | `finished` |

The start endpoint commits the match before sockets receive the existing
`match:starting` notification. Set `startAt` to the authoritative start time
plus the frontend's three-second countdown; set `endAt = startAt + maxTime *
1000`. Return the same timestamps and `serverNow` in every snapshot so the UI
can calculate countdown and remaining time. Do not use
`observedStartAt` to set or change the server clock.

At `startAt`, the backend transitions the match and room to `RACING`. At
`endAt`, it closes the race and produces results for unfinished participants
from their last accepted server state. `race:started` is an acknowledgement of
the client's UI unlocking; it does not start or extend the server clock.

## 3. Progress input contract

The frontend sends ordered batches no more often than once per 100 ms when it
has actions to send:

```json
{
  "sessionId": 500,
  "sequence": 1,
  "actions": [
    { "kind": "type", "character": "x" },
    { "kind": "type", "character": "c" },
    { "kind": "deleteCharacter" },
    { "kind": "type", "character": "c" }
  ]
}
```

Backend requirements:

- Validate the session, participant identity, phase, sequence, action kinds,
  character shape, and batch size before applying input.
- Process actions in order using the frontend's blocked-input semantics. A
  wrong character blocks progress; another type action while blocked records
  another mistake. `deleteCharacter` clears the blocked character and
  `deleteWord` applies the frontend's word deletion behavior. Deletions do not
  erase mistakes already counted. Correct input advances the accepted passage
  prefix.
- Reject or ignore a stale session and do not apply a repeated or older
  sequence twice. A duplicate must not increment attempts or mistakes again.
- Acknowledge each accepted batch with the frontend's shape, including
  `ok`, `sessionId`, `lastProcessedSequence`, `typed`, `correctAttempts`, and
  `mistakes`. `typed` is the server's accepted prefix plus any current blocked
  character as defined by the frontend input model.
- Compute each player's progress from accepted characters divided by passage
  length. Broadcast `race:state` only to authorized sockets in the room; never
  use client-reported percentages as authoritative state.
- Enforce the documented 100 ms client cadence with a server-side rate limit
  and a bounded action count / payload size. Return a stable acknowledgement
  error for invalid input without mutating race state.

The frontend example establishes that typing `x`, then `c` while blocked,
counts two mistakes; deleting the blocked character and typing `c` advances the
passage. Implement that behavior consistently for a batch and across batches.

## 4. Finishing and official results

The client sends `race:finish` after the final progress batch is acknowledged.
Its `progress`, `wpm`, `accuracy`, and `mistakes` values are telemetry only.
Verify from server state that the participant accepted the full passage before
accepting a completion. Ignore or reject premature finish requests.

Compute official metrics on the backend:

- `progress` is accepted passage characters divided by passage length, as a
  percentage.
- `accuracy` is `correctAttempts / (correctAttempts + mistakes) * 100`; when
  there are no attempts, use zero.
- `wpm` uses accepted characters divided by five and elapsed server-clock
  minutes. Record completion when the server processes the final accepted
  progress action; do not trust client timestamps or reported WPM. The
  frontend's `race:finish` notification must not change that completion time.
- `placement` sorts by progress, then server-computed WPM, with ties resolved
  deterministically. The frontend walkthrough shows higher WPM first when
  progress ties. Preserve the same ordering when persisting and broadcasting.
- A player who has not completed by `endAt` receives a result from their last
  accepted state. Include every match participant in the final ranking.

Persist official `wpm`, `accuracy`, `position`, and `finishedAt` through the
match finalization path. Set the match to `FINISHED`, set `endedAt`, clear the
room's `currentMatchId`, return the room to `WAITING`, and reset active players'
ready flags according to step 5.2. Emit `race:results` only after finalization
succeeds. Repeated finish events must not finalize or emit a second result.

## 5. Reconnect and state lifetime

On Socket.IO reconnect, the client repeats `room:sync`. Return the same
`sessionId`, server clock values, current progress, per-user `selfInput`, and
final ranking if finished. Sequence handling makes an in-flight retried batch
safe to resend.

The frontend flow requires reconnect recovery, so the progress state must live
longer than a socket connection. Decide and document the backing store before
implementation: process memory supports socket reconnects only while that API
process remains alive; database/Redis persistence also survives process
restarts. If restart recovery is out of scope, explicitly mark an active match
`ABORTED` on restart rather than resuming with missing input state. Do not claim
restart recovery from in-memory state.

Start a 10-second disconnect grace period. Reconnection within the period
cancels it. When it expires, apply the agreed forfeit rule, retain the
participant in the final ranking, and exclude that player's Elo change as
specified by the approved results contract. Socket disconnect alone does not
remove the room participant.

## 6. Errors, isolation, and security

- Only authenticated participants of the current match can sync, submit input,
  or finish. Use the token identity and database participation records.
- Scope `race:state` and `race:results` to `room:<roomId>`. Keep
  `match:starting` restricted to participant private user rooms.
- Do not broadcast a payload to a room before membership verification.
- Invalid session, unauthorized participant, invalid sequence, malformed
  action, rate limit, and invalid phase must return stable error codes through
  the Socket.IO acknowledgement/error mechanism. The frontend walkthrough
  does not yet define these codes or the error callback envelope; settle them
  before client/server implementation.
- Do not trust client-supplied user IDs, timestamps, progress, WPM, accuracy,
  mistakes, or completion claims for persisted results.

## 7. Backend work checklist

1. Agree with frontend on the open items below, especially delete-word
   semantics, error acknowledgements, tie-breaking, and progress persistence.
2. Define typed Socket.IO payloads and validation for every event; keep event
   names and successful payloads aligned with the frontend walkthrough.
3. Add a match-session service for authorized sync, countdown/race lifecycle,
   per-player input state, idempotent progress batches, and result calculation.
4. Wire the match-session service to the existing Socket.IO gateway. Keep
   controllers thin and Prisma access inside services.
5. Persist final match results and room reset atomically. Add a migration only
   if the selected reconnect/restart strategy needs schema changes.
6. Add unit tests for action processing, duplicate/out-of-order batches,
   authorization, phase/timing boundaries, metric calculations, tie-breaking,
   disconnect forfeits, and idempotent finalization.
7. Add Socket.IO integration/e2e coverage for sync, progress acknowledgement,
   room isolation, reconnect snapshots, timeout, and results.
8. Update `src/matches/README.md` and the real-time README with the approved
   events and examples. Run build, lint, unit, and e2e checks.

## Items requiring a final shared decision

1. Exact `deleteWord` behavior and what `typed` contains while input is blocked.
2. Stable error codes and whether errors use Socket.IO acknowledgements or a
   separate event.
3. Whether `race:state` is sent after every accepted batch or coalesced; the
   frontend currently displays percentage updates and batches input at 100 ms.
4. Deterministic placement tie-breaks beyond the walkthrough's progress/WPM
   ordering.
5. Whether progress state survives API restarts, and the required persistence
   store if it must.
6. Exact disconnect-forfeit placement and Elo behavior, coordinated with step
   5.2.

