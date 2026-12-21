import { once } from 'node:events';
import { createServer, get } from 'node:http';
import { io } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConfiguredIoAdapter } from './configured-io.adapter.js';

const production = 'https://app.example.com';

describe.each(['http://localhost:5173', 'https://localhost', production])(
  'Socket.IO origin %s',
  (origin) => {
    let base: string;
    let polling: string;
    let close: () => Promise<void>;

    beforeEach(async () => {
      const http = createServer();
      const server = new ConfiguredIoAdapter(http, origin).createIOServer(0);
      close = () => server.close();
      http.listen(0, '127.0.0.1');
      await once(http, 'listening');
      const address = http.address();
      if (!address || typeof address === 'string')
        throw new Error('Missing port');
      base = `http://127.0.0.1:${address.port}`;
      polling = base + '/socket.io/?EIO=4&transport=polling';
    });

    afterEach(async () => {
      await close();
    });

    it('accepts credentialed polling and same-origin GETs without Origin', async () => {
      const response = await fetch(polling, {
        headers: { Origin: origin, Cookie: 'probe=disposable' },
        credentials: 'include',
      });
      expect(response.status).toBe(200);
      expect(response.headers.get('access-control-allow-origin')).toBe(origin);
      expect(response.headers.get('access-control-allow-credentials')).toBe(
        'true',
      );
      expect((await fetch(polling)).status).toBe(200);
    });

    it('upgrades a polling session to WebSocket', async () => {
      const client = io(base, {
        transports: ['polling', 'websocket'],
        extraHeaders: { Origin: origin },
        withCredentials: true,
        reconnection: false,
      });
      try {
        const engine = client.io.engine;
        expect(engine.transport.name).toBe('polling');
        await new Promise<void>((resolve, reject) => {
          engine.once('upgrade', () => resolve());
          engine.once('upgradeError', reject);
          client.once('connect_error', reject);
        });
        expect(engine.transport.name).toBe('websocket');
      } finally {
        client.close();
      }
    });

    it('rejects unrelated polling and upgrades even with a valid session ID', async () => {
      const handshake = await fetch(polling, { headers: { Origin: origin } });
      const { sid } = JSON.parse((await handshake.text()).slice(1));
      const session = '&sid=' + encodeURIComponent(sid);
      const wrongScheme = new URL(origin);
      wrongScheme.protocol =
        wrongScheme.protocol === 'http:' ? 'https:' : 'http:';
      const wrongPort = new URL(origin);
      wrongPort.port = '8888';
      for (const other of [
        origin + '.invalid',
        'https://unrelated.example',
        'null',
        wrongScheme.origin,
        wrongPort.origin,
      ]) {
        const denied = await fetch(polling, { headers: { Origin: other } });
        expect(denied.status).toBe(400);
        expect(denied.headers.has('access-control-allow-origin')).toBe(false);
      }
      expect(
        (await fetch(polling, { headers: { 'Sec-Fetch-Site': 'cross-site' } }))
          .status,
      ).toBe(400);
      const headers = { Origin: 'https://unrelated.example' };
      expect((await fetch(polling + session, { headers })).status).toBe(400);
      for (const suffix of ['', session]) {
        const url = polling.replace('polling', 'websocket') + suffix;
        for (const extra of [headers, {}]) {
          const status = await new Promise<number | undefined>(
            (resolve, reject) => {
              get(url, {
                headers: {
                  ...extra,
                  Connection: 'Upgrade',
                  Upgrade: 'websocket',
                  'Sec-WebSocket-Version': '13',
                  'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
                },
              })
                .on('response', (res) => {
                  res.resume();
                  resolve(res.statusCode);
                })
                .on('upgrade', (res, socket) => {
                  socket.destroy();
                  resolve(res.statusCode);
                })
                .on('error', reject);
            },
          );
          expect(status).toBe(400);
        }
      }
    });
  },
);
