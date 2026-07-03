import { INestApplication, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { ServerOptions } from 'socket.io';

/**
 * Adaptador Socket.IO con Redis pub/sub: cualquier réplica del API puede
 * emitir a cualquier cliente conectado (ADR-0006).
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly logger = new Logger(RedisIoAdapter.name);
  private adapterConstructor?: ReturnType<typeof createAdapter>;

  constructor(
    app: INestApplication,
    private readonly redisUrl: string,
    private readonly corsOrigins: string[],
  ) {
    super(app);
  }

  async connectToRedis(): Promise<void> {
    try {
      const pubClient = new Redis(this.redisUrl, { maxRetriesPerRequest: 2 });
      const subClient = pubClient.duplicate();
      await Promise.all([
        new Promise((res, rej) => pubClient.once('ready', res).once('error', rej)),
        new Promise((res, rej) => subClient.once('ready', res).once('error', rej)),
      ]);
      this.adapterConstructor = createAdapter(pubClient, subClient);
      this.logger.log('Socket.IO usando adaptador Redis');
    } catch (err) {
      this.logger.warn(
        `Redis no disponible para Socket.IO; usando adaptador en memoria (${(err as Error).message})`,
      );
    }
  }

  createIOServer(port: number, options?: ServerOptions) {
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin: this.corsOrigins, credentials: true },
    });
    if (this.adapterConstructor) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }
}
