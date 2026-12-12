import { createServer as createHttpServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import { createMemoryRoomStore, handleRoomApiRequest } from '@dnd/shared';
import { RoomManager } from './roomManager.js';
import { registerSocketHandlers } from './socketHandlers.js';

export interface AppServerOptions {
  corsOrigin?: string | string[];
  roomTtlMs?: number;
}

export function createAppServer(options: AppServerOptions = {}) {
  const app = express();
  const origin = options.corsOrigin ?? process.env.CLIENT_ORIGIN ?? '*';
  app.use(cors({ origin }));
  app.use(express.json({ limit: '1mb' }));

  const roomManager = new RoomManager(options.roomTtlMs);
  roomManager.startCleanupLoop();
  const httpRoomStore = createMemoryRoomStore();

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'dungeons-and-drinks-server' });
  });

  // Local mirror of the Netlify Function endpoint so `npm run dev` tests the exact same API!
  app.get('/.netlify/functions/api', (_req, res) => {
    res.json({ ok: true, service: 'dungeons-and-drinks-local-netlify-api' });
  });

  app.post('/.netlify/functions/api', async (req, res) => {
    try {
      const result = await handleRoomApiRequest(
        httpRoomStore,
        (req.body ?? {}) as Record<string, unknown>
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Error interno del servidor',
      });
    }
  });

  const httpServer = createHttpServer(app);
  const io = new Server(httpServer, {
    cors: { origin },
  });

  registerSocketHandlers(io, roomManager);

  const close = async (): Promise<void> => {
    roomManager.stopCleanupLoop();
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
  };

  return { app, httpServer, io, roomManager, close };
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const port = Number(process.env.PORT ?? 3001);
  const { httpServer } = createAppServer();
  httpServer.listen(port, () => {
    console.log(`Dungeons & Drinks server listening on http://localhost:${port}`);
  });
}
