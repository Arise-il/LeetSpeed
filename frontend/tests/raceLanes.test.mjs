import assert from "node:assert/strict";
import test from "node:test";
import { raceLanes } from "../src/services/raceLanes.ts";

const players = [1, 2, 3, 4].map(id => ({ id, name: "Alex", progress: 50 }));
const passage = "a".repeat(100);

test("only the local lane moves, with a distinct skin for each racer", () => {
  for (const selfId of [1, 2, 3, 4]) {
    const lanes = raceLanes({ players, selfId, passage }, 25, 12000);
    assert.deepEqual(lanes.map(p => p.id), [selfId, ...[1, 2, 3, 4].filter(id => id !== selfId)]);
    assert.deepEqual(lanes.map(p => p.skin), [0, 1, 2, 3]);
    assert.deepEqual(lanes.map(p => p.wpm), [25, 50, 50, 50]);
    assert.deepEqual(lanes.map(p => p.isSelf), [true, false, false, false]);
    assert.deepEqual(players.map(p => p.id), [1, 2, 3, 4]);
  }
});

test("countdown and missing local player do not create a phantom lane or speed", () => {
  const lanes = raceLanes({ players: players.slice(0, 2), selfId: 3, passage }, 0, 0);
  assert.deepEqual(lanes.map(p => p.id), [1, 2]);
  assert.ok(lanes.every(p => !p.isSelf && p.wpm === 0));
});
