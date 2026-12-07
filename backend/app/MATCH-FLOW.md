# Live match Socket.IO walkthrough

This walkthrough shows what the frontend sends and receives on `/match/:matchId`. The examples use match `500`, room `42`, player `7`, and the passage `cat`.

## 1. Open the match and request a snapshot

The page reads the match ID from `/match/500` and the room ID from the waiting room’s navigation state. If the room ID is missing, it calls `GET /api/matches/500` and expects a response containing `{ "roomId": 42 }`.

Once the shared socket is connected, the frontend sends **`room:sync`** to the server.

```json
{ "roomId": 42 }
```

The server replies with **`room:snapshot`**.

```json
{
  "roomId": 42,
  "sessionId": 500,
  "selfId": 7,
  "phase": "countdown",
  "passage": "cat",
  "duration": 60,
  "serverNow": 1800000000000,
  "startAt": 1800000003000,
  "endAt": 1800000063000,
  "players": [
    { "id": 7, "name": "Othman", "progress": 0, "hasStarted": false },
    { "id": 9, "name": "Sara", "progress": 0, "hasStarted": false }
  ],
  "selfInput": {
    "typed": "",
    "correctAttempts": 0,
    "mistakes": 0,
    "lastProcessedSequence": 0
  },
  "ranking": null
}
```

The frontend uses `serverNow` and `startAt` to display the three-second countdown. Timestamps are in milliseconds, and `duration` is in seconds. After reconnecting, the frontend sends `room:sync` again and uses the new snapshot to restore the typed text, mistakes, and last processed batch.

## 2. Unlock typing

When typing unlocks, the frontend sends **`race:started`**.

```json
{ "sessionId": 500, "observedStartAt": 1800000003000 }
```

## 3. Send input and receive progress

The frontend sends ordered actions in **`race:progress`** batches, at most once per 100 ms when there is input to send. This example shows `x`, `c`, Backspace, then `c` again in a single batch.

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

The wrong `x` blocks input. The first `c` counts as a second mistake because the player is still blocked. Backspace removes `x`, and the next `c` advances progress. Ctrl+Backspace sends `{ "kind": "deleteWord" }` in the action list. Both deletion actions preserve the mistake count.

The server acknowledges **`race:progress`** through the Socket.IO callback with the latest input state.

```json
{
  "ok": true,
  "sessionId": 500,
  "lastProcessedSequence": 1,
  "typed": "c",
  "correctAttempts": 1,
  "mistakes": 2
}
```

The server also broadcasts **`race:state`** with the players’ progress percentages.

```json
{
  "sessionId": 500,
  "players": [
    { "id": 7, "progress": 33.33 },
    { "id": 9, "progress": 66.67 }
  ]
}
```

## 4. Complete the passage and send the finish

The player types `a` and `t`. The frontend sends another **`race:progress`** batch.

```json
{
  "sessionId": 500,
  "sequence": 2,
  "actions": [
    { "kind": "type", "character": "a" },
    { "kind": "type", "character": "t" }
  ]
}
```

The server acknowledges sequence `2` with `typed: "cat"`, `correctAttempts: 3`, and `mistakes: 2`. Once the final batch is acknowledged, the frontend sends **`race:finish`**. For a player who completed `cat` in three seconds, the payload is:

```json
{
  "sessionId": 500,
  "progress": 100,
  "wpm": 12,
  "accuracy": 60,
  "mistakes": 2
}
```

Accuracy is three correct attempts out of five, or 60%. The frontend calculates WPM using the time the player completed the passage, so the acknowledgement delay does not affect it.

## 5. Receive and display the official results

When the server closes the match, it sends **`race:results`**.

```json
{
  "sessionId": 500,
  "ranking": [
    { "id": 9, "placement": 1, "progress": 100, "wpm": 18, "accuracy": 100, "mistakes": 0 },
    { "id": 7, "placement": 2, "progress": 100, "wpm": 12, "accuracy": 60, "mistakes": 2 }
  ]
}
```

The page marks the match finished and shows the server’s ranking in the results modal. If time expires before the player completes the passage, the page locks typing and waits for `race:results`. It only sends `race:finish` after the player completes the passage and the server acknowledges the final batch.

[Match page](src/pages/MatchPage.tsx) · [Socket race hook](src/hooks/useSocketRace.ts) · [Payload types](src/types/matchSocket.ts)
