import type { Context } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import {
  createMemoryRoomStore,
  handleRoomApiRequest,
  type RoomStore,
  type StoredRoom,
} from '../../shared/index.js';

const memoryFallbackStore = createMemoryRoomStore();

function createNetlifyBlobStore(): RoomStore {
  try {
    const store = getStore({ name: 'dnd-rooms', consistency: 'strong' });
    return {
      async get(code: string): Promise<StoredRoom | null> {
        const data = (await store.get(`room:${code.toUpperCase()}`, {
          type: 'json',
        })) as StoredRoom | null;
        return data ?? null;
      },
      async set(code: string, room: StoredRoom): Promise<void> {
        await store.setJSON(`room:${code.toUpperCase()}`, room);
      },
      async delete(code: string): Promise<void> {
        await store.delete(`room:${code.toUpperCase()}`);
      },
    };
  } catch {
    return memoryFallbackStore;
  }
}

const CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

export default async function handler(req: Request, _context: Context): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method === 'GET') {
    return new Response(
      JSON.stringify({ ok: true, service: 'dungeons-and-drinks-netlify-api' }),
      { status: 200, headers: CORS_HEADERS }
    );
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ ok: false, error: 'Method not allowed' }),
      { status: 405, headers: CORS_HEADERS }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'JSON inválido' }),
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const store = createNetlifyBlobStore();
  const result = await handleRoomApiRequest(store, body);

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: CORS_HEADERS,
  });
}
