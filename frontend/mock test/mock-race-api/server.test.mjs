import test from 'node:test';
import assert from 'node:assert/strict';
import { createRaceServer } from './server.mjs';

test('room lifecycle, progress snapshots, final ranking and retries', async () => {
  let now=100000;
  const server=createRaceServer({now:()=>now, raceDuration:2});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/api/race`;
  const post=(path,data={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  try {
    const response=await post('/sessions');
    assert.equal(response.status,201);
    const room=await response.json();
    assert.equal(room.phase,'waiting');
    assert.equal(room.players.length,4);
    const path=`/sessions/${room.sessionId}/progress`;
    const input={sequence:1,typed:'',total:0,mistakes:0,finishedAt:null,final:false};
    assert.equal((await post(path,{...input,typed:'t',total:1})).status,409);
    now=room.countdownAt;
    assert.equal((await (await post(path,input)).json()).phase,'countdown');
    now=room.startAt+100;
    const first=await (await post(path,{...input,sequence:2,typed:'x',total:3,mistakes:3})).json();
    assert.equal(first.phase,'running');
    assert.equal(first.players[0].progress,0);
    assert.equal(first.players[0].mistakes,3);
    now+=100;
    const second=await (await post(path,{...input,sequence:3,typed:'th',total:5,mistakes:3})).json();
    assert.ok(second.players[1].progress>first.players[1].progress);
    assert.ok(second.players[0].progress>first.players[0].progress);
    assert.equal(second.players[0].mistakes,3);
    const stale=await (await post(path,{...input,sequence:2})).json();
    assert.equal(stale.players[0].progress,second.players[0].progress);
    assert.equal((await post(path,{...input,sequence:4,final:true})).status,409);
    now=room.endAt;
    assert.equal((await (await post(path,{...input,sequence:4,typed:'th',total:2})).json()).phase,'awaiting_results');
    const final=await (await post(path,{...input,sequence:5,typed:'the',total:3,final:true})).json();
    assert.equal(final.phase,'finished');
    assert.equal(final.ranking.length,4);
    assert.equal(final.players[0].correctCharacters,3);
    assert.deepEqual((await (await post(path,{...input,sequence:6,final:true})).json()).ranking,final.ranking);
    assert.equal((await post(path,{...input,mistakes:-1})).status,400);
    now=room.endAt+60001;
    assert.equal((await post(path,input)).status,404);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
});
