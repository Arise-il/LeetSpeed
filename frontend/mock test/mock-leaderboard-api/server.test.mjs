import test from 'node:test';
import assert from 'node:assert/strict';
import { createLeaderboardServer } from './server.mjs';

test('leaderboard modes and HTTP contract', async () => {
  const server = createLeaderboardServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/leaderboard`;
  try {
    const boards = [];
    for (const mode of ['15s', '30s', '60s']) {
      const response = await fetch(`${url}?mode=${mode}`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('access-control-allow-origin'), '*');
      const data = await response.json();
      assert.equal(data.mode, mode);
      assert.equal(data.players.length, 20);
      data.players.forEach((player, index) => {
        assert.equal(player.rank, index + 1);
        assert.ok(player.accuracy >= 0 && player.accuracy <= 100);
        if (index) assert.ok(data.players[index - 1].wpm >= player.wpm);
      });
      boards.push(data);
    }
    assert.notEqual(boards[0].players[0].wpm, boards[1].players[0].wpm);
    for (const mode of ['', 'invalid', '__proto__']) assert.equal((await fetch(`${url}?mode=${mode}`)).status, 400);
    assert.equal((await fetch(url)).status, 400);
    assert.equal((await fetch(url, { method: 'OPTIONS' })).status, 204);
    assert.equal((await fetch(url, { method: 'POST' })).status, 405);
    assert.equal((await fetch(url + '/missing')).status, 404);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
