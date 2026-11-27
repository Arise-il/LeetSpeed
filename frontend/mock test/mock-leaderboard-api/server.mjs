import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { leaderboardData } from './seed.mjs';

export function createLeaderboardServer() {
  return http.createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type');
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    const send = (status, data) => { response.writeHead(status); response.end(JSON.stringify(data)); };
    if (request.method === 'OPTIONS') { response.writeHead(204); return response.end(); }
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname !== '/api/leaderboard') return send(404, { message: 'Endpoint not found' });
    if (request.method !== 'GET') {
      response.setHeader('Allow', 'GET, OPTIONS');
      return send(405, { message: 'Method not allowed' });
    }
    const mode = url.searchParams.get('mode');
    if (!['15s', '30s', '60s'].includes(mode)) return send(400, { message: 'mode must be 15s, 30s or 60s' });
    send(200, { mode, players: leaderboardData[mode] });
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.MOCK_LEADERBOARD_PORT || 3003);
  createLeaderboardServer().listen(port, '127.0.0.1', () => console.log(`Mock leaderboard API: http://localhost:${port}/api/leaderboard?mode=15s`));
}
