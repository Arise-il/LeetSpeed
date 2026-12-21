import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';

export class ConfiguredIoAdapter extends IoAdapter {
  constructor(
    app: INestApplication | HttpServer,
    private readonly origin: string,
  ) {
    super(app);
  }

  override createIOServer(
    port: number | undefined,
    options?: ServerOptions,
  ): Server {
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin: [this.origin], credentials: true },
    } as ServerOptions);

    // Engine.IO's allowRequest only checks new sessions. Check upgrades and
    // subsequent polling requests too, even when a session ID is present.
    server.engine.use(
      (req: IncomingMessage, _res: unknown, next: (err?: Error) => void) => {
        const origin = req.headers.origin;
        // Browsers may omit Origin on same-origin polling GETs.
        const site = req.headers['sec-fetch-site'];
        const pollingGet =
          req.method === 'GET' &&
          !req.headers.upgrade &&
          (site === undefined || site === 'same-origin');
        if (origin === this.origin || (origin === undefined && pollingGet)) {
          return next();
        }
        next(new Error('Untrusted Socket.IO origin'));
      },
    );
    return server;
  }
}
