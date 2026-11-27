# Mini Plan — Match routes (step 5.1a)

## Goal

Implement match start and match lookup routes from Plan.md step 5.1a, integrating
with the room module while leaving room implementation changes to its owner.

## Scope

1. Add `POST /api/rooms/:roomId/start` with the planned response and error codes.
2. Add `GET /api/matches/:matchId`, returning the stored paragraph and participants
   only to users who participated in that match.
3. Keep match start atomic: validate owner, room state, active player count and
   readiness; select random or custom text; create the match and participant rows;
   set the room to `starting` with `currentMatchId`; prevent duplicate starts with a
   conditional room status update.
4. Publish `match:starting` only after the transaction commits.
5. Add focused service and endpoint tests and a matches module README.

## Integration boundary

Use the existing room service and event publisher contracts. Do not edit room
implementation files owned by the teammate; coordinate any missing method or
contract through a small interface change request.

## Acceptance checks

- Match routes stay under `/api`, use validated DTOs where input exists, and return
  the standard error envelope.
- Paragraph selection, participant membership, authorization, and the conditional
  start transition follow step 5.1a exactly.
- Build, lint, unit tests, and e2e tests for the match routes pass.
- `src/matches/README.md` documents the routes, payloads, errors, and decisions.
