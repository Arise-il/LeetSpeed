import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfileServer } from './server.mjs';

test('profile HTTP contract and saved edits', async () => {
  const server = createProfileServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/profile`;
  const patch = body => fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const initial = await fetch(url);
    assert.equal(initial.status, 200);
    const original = await initial.json();
    assert.equal(original.recentGames.length, 10);
    assert.equal(initial.headers.get('access-control-allow-origin'), '*');
    assert.equal((await fetch(url, { method: 'OPTIONS' })).status, 204);
    const avatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    const saved = await patch({ displayName: '  Ilyas  ', avatarUrl: avatar });
    assert.equal(saved.status, 200);
    const profile = await saved.json();
    assert.equal(profile.displayName, 'Ilyas');
    assert.equal(profile.avatarUrl, avatar);
    assert.deepEqual(profile.stats, original.stats);
    assert.deepEqual(profile.recentGames, original.recentGames);
    assert.equal((await (await fetch(url)).json()).displayName, 'Ilyas');
    for (const body of [{ displayName: ' ' }, { displayName: 'x'.repeat(41) }, { stats: {} }, { avatarUrl: 'javascript:test' }, []]) {
      assert.equal((await patch(body)).status, 400);
    }
    assert.equal((await (await fetch(url)).json()).displayName, 'Ilyas');
    assert.equal((await patch({ avatarUrl: null })).status, 200);
    assert.equal((await (await fetch(url)).json()).avatarUrl, null);
    assert.equal((await patch({ avatarUrl: 'data:image/png;base64,' + Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64') })).status, 413);
    assert.equal((await fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{' })).status, 400);
    assert.equal((await fetch(url, { method: 'PATCH', body: '{}' })).status, 415);
    assert.equal((await fetch(url, { method: 'DELETE' })).status, 405);
    assert.equal((await fetch(url + '/missing')).status, 404);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
