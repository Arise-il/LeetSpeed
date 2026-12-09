import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { text, duration, playerCount } from './seed.mjs';

export function createRaceServer({ now = Date.now, raceDuration = duration } = {}) {
  const sessions = new Map();
  const colors = ['#bae4b6', '#999ce7', '#eeee72', '#d8817d'];
  function snapshot(s) {
    const time = now();
    const elapsed = Math.max(0, Math.min(raceDuration, (time - s.startAt) / 1000));
    const players = Array.from({ length: playerCount }, (_, i) => {
      const count = i === 0 ? s.input.typed.length : Math.min(text.length, Math.floor([0,65,52,40][i] * elapsed / 12));
      const mistakes = i === 0 ? s.input.mistakes : Math.floor(count / [1,45,30,20][i]);
      const correct = i === 0 ? [...s.input.typed].reduce((n,c,j) => n + Number(c === text[j]), 0) : count - mistakes;
      const total = i === 0 ? s.input.total : count;
      return { id: i === 0 ? 'you' : `enemy-${i}`, name: i === 0 ? 'Name (you)' : `enemy ${i}`, skin: i, color: colors[i],
        progress: (i === 0 ? correct : count) / text.length * 100, correctCharacters: correct, mistakes,
        accuracy: total ? (total - mistakes) / total * 100 : 100,
        wpm: elapsed > 0 ? Math.round(correct * 12 / elapsed) : 0,
        finishedAt: i === 0 ? s.input.finishedAt : count === text.length ? text.length * 12 / [0,65,52,40][i] : null };
    });
    const phase = time < s.countdownAt ? 'waiting' : time < s.startAt ? 'countdown' : time < s.endAt ? 'running' : s.final ? 'finished' : 'awaiting_results';
    const ranking = phase === 'finished' ? [...players].sort((a,b) => b.correctCharacters-a.correctCharacters || b.accuracy-a.accuracy || (a.finishedAt ?? Infinity)-(b.finishedAt ?? Infinity) || a.id.localeCompare(b.id)) : null;
    return { sessionId: s.id, roomId: s.roomId, selfId: 'you', serverNow: time, countdownAt: s.countdownAt, startAt: s.startAt, endAt: s.endAt,
      phase, settings: { duration: raceDuration, playerCount, text }, players, ranking };
  }
  return http.createServer(async (req,res) => {
    res.setHeader('Access-Control-Allow-Origin','*');
    res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers','Content-Type, Accept');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    const send = (code,data) => { res.writeHead(code); res.end(JSON.stringify(data)); };
    if(req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    if(req.method !== 'POST') { res.setHeader('Allow','POST, OPTIONS'); return send(405,{message:'Use POST.'}); }
    const path = new URL(req.url,'http://localhost').pathname;
    if(path === '/api/race/sessions') {
      // Each visit is an independent demo room. No real matchmaking or socket server.
      for(const [id,s] of sessions) if(now() > s.endAt + 60000) sessions.delete(id);
      const id=randomUUID(), time=now();
      const s={id, roomId:'demo-room', countdownAt:time+1000, startAt:time+5000, endAt:time+5000+raceDuration*1000,
        sequence:-1, final:false, input:{typed:'',total:0,mistakes:0,finishedAt:null}};
      sessions.set(id,s);
      return send(201,snapshot(s));
    }
    const match=/^\/api\/race\/sessions\/([^/]+)\/progress$/.exec(path);
    if(!match) return send(404,{message:'Endpoint not found.'});
    const s=sessions.get(match[1]);
    if(!s || now()>s.endAt+60000) return send(404,{message:'Demo session expired. Reload to start another race.'});
    try {
      let raw='';
      for await(const chunk of req) {
        raw+=chunk.toString();
        if(Buffer.byteLength(raw)>65536) return send(413,{message:'Request too large.'});
      }
      let input;
      try {input=JSON.parse(raw);} catch {return send(400,{message:'Invalid JSON.'});}
      if(!input || typeof input.typed!=='string' || input.typed.length>text.length ||
        !Number.isSafeInteger(input.sequence) || input.sequence<0 || !Number.isSafeInteger(input.total) || input.total<input.typed.length ||
        !Number.isSafeInteger(input.mistakes) || input.mistakes<0 || input.mistakes>input.total || typeof input.final!=='boolean' ||
        !(input.finishedAt===null || (Number.isFinite(input.finishedAt) && input.finishedAt>=0 && input.finishedAt<=raceDuration))) return send(400,{message:'Invalid progress payload.'});
      if(now()<s.startAt && (input.typed || input.total || input.final)) return send(409,{message:'Race has not started.'});
      if(input.final && now()<s.endAt) return send(409,{message:'Race has not ended.'});
      // Sequence guards and final latch make retrying the final request safe.
      if(!s.final && input.sequence>s.sequence) {
        s.sequence=input.sequence;
        s.input=input;
        s.final=input.final;
      }
      return send(200,snapshot(s));
    } catch { if(!res.headersSent) send(500,{message:'Could not process race update.'}); }
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const port=Number(process.env.MOCK_RACE_PORT || 3004);
  createRaceServer().listen(port,'127.0.0.1',()=>console.log(`Mock race API: http://localhost:${port}/api/race`));
}
