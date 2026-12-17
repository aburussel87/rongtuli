import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { IncomingMessage } from 'node:http';
import type { ServerOptions } from 'socket.io';

/**
 * Socket.IO adapter with an explicit origin allow-list. `cors` only covers HTTP long-polling, so
 * WebSocket upgrades from foreign origins are refused separately in `allowRequest`.
 */
export class RealtimeAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly origins: string[],
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    const allowed = new Set(this.origins);
    return super.createIOServer(port, {
      ...options,
      path: '/socket.io',
      cors: { origin: [...allowed], credentials: false },
      maxHttpBufferSize: 4 * 1024, // clients only send tiny typing signals
      allowRequest: (req: IncomingMessage, callback: (err: string | null | undefined, success: boolean) => void) => {
        const origin = req.headers.origin;
        callback(null, typeof origin === 'string' && allowed.has(origin));
      },
    });
  }
}
