import type { AddressInfo } from 'node:net';
import { io as createClient, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import type { ProjectedGameState } from '@dnd/shared';
import { createAppServer } from '../index.js';

function emitAck<T = Record<string, unknown>>(
  socket: Socket,
  event: string,
  payload?: unknown
): Promise<T> {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res: T) => resolve(res));
  });
}

function waitForEvent<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (data: T) => resolve(data));
  });
}

describe('Socket.IO Multiplayer Server', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  async function startTestServer() {
    const srv = createAppServer({ corsOrigin: '*' });
    await new Promise<void>((resolve) => {
      srv.httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const port = (srv.httpServer.address() as AddressInfo).port;
    const url = `http://127.0.0.1:${port}`;
    const sockets: Socket[] = [];

    cleanups.push(async () => {
      for (const s of sockets) s.disconnect();
      await srv.close();
    });

    const connectClient = async (): Promise<Socket> => {
      const s = createClient(url, { transports: ['websocket'] });
      sockets.push(s);
      await waitForEvent(s, 'connect');
      return s;
    };

    return { srv, url, connectClient };
  }

  it('creates room, enforces secret hands, rejects out-of-turn actions, and handles reconnection', async () => {
    const { connectClient } = await startTestServer();
    const s1 = await connectClient();
    const s2 = await connectClient();

    const createRes = await emitAck<{
      ok: boolean;
      roomCode: string;
      playerId: string;
      sessionToken: string;
    }>(s1, 'create_room', { playerName: 'Ana', color: 'amber' });
    expect(createRes.ok).toBe(true);
    expect(createRes.roomCode).toMatch(/^[A-Z]{4}$/);

    const joinRes = await emitAck<{
      ok: boolean;
      roomCode: string;
      playerId: string;
      sessionToken: string;
    }>(s2, 'join_room', {
      roomCode: createRes.roomCode,
      playerName: 'Beto',
      color: 'crimson',
    });
    expect(joinRes.ok).toBe(true);

    const p1StatePromise = waitForEvent<ProjectedGameState>(s1, 'game_state');
    const p2StatePromise = waitForEvent<ProjectedGameState>(s2, 'game_state');
    const startRes = await emitAck<{ ok: boolean }>(s1, 'start_game');
    expect(startRes.ok).toBe(true);

    const p1State = await p1StatePromise;
    const p2State = await p2StatePromise;

    // Secret hands isolated per player
    expect(p1State.players.find((p) => p.id === createRes.playerId)!.hand).not.toBeNull();
    expect(p1State.players.find((p) => p.id === joinRes.playerId)!.hand).toBeNull();
    expect(p2State.players.find((p) => p.id === joinRes.playerId)!.hand).not.toBeNull();
    expect(p2State.players.find((p) => p.id === createRes.playerId)!.hand).toBeNull();

    const activePlayerId = p1State.players[p1State.activePlayerIndex].id;
    const inactiveSocket = activePlayerId === createRes.playerId ? s2 : s1;
    const activeSocket = activePlayerId === createRes.playerId ? s1 : s2;

    // Out-of-turn attack rejected server-side
    const illegal = await emitAck<{ ok: boolean; error?: string }>(
      inactiveSocket,
      'game_action',
      {
        type: 'SELECT_ATTACK_TARGET',
        enemyInstanceId: p1State.dungeon[0].instanceId,
      }
    );
    expect(illegal.ok).toBe(false);

    // Active player declares attack -> SPELL_WINDOW
    const next1 = waitForEvent<ProjectedGameState>(s1, 'game_state');
    const legal = await emitAck<{ ok: boolean }>(activeSocket, 'game_action', {
      type: 'SELECT_ATTACK_TARGET',
      enemyInstanceId: p1State.dungeon[0].instanceId,
    });
    expect(legal.ok).toBe(true);
    const afterTarget = await next1;
    expect(afterTarget.phase).toBe('SPELL_WINDOW');

    // Both pass spell window -> resolves and moves forward
    await emitAck(s1, 'game_action', { type: 'PASS_SPELL_WINDOW' });
    const afterPassP1 = waitForEvent<ProjectedGameState>(s1, 'game_state');
    await emitAck(s2, 'game_action', { type: 'PASS_SPELL_WINDOW' });
    const resolvedState = await afterPassP1;
    expect(resolvedState.phase).not.toBe('SPELL_WINDOW');

    // Reconnection test for Beto
    const betoHandBefore = p2State.players.find((p) => p.id === joinRes.playerId)!.hand;
    s2.disconnect();
    const s2Reconnected = await connectClient();
    const reconnectedStatePromise = waitForEvent<ProjectedGameState>(
      s2Reconnected,
      'game_state'
    );
    const reconRes = await emitAck<{ ok: boolean; playerId: string }>(
      s2Reconnected,
      'reconnect_session',
      {
        roomCode: createRes.roomCode,
        sessionToken: joinRes.sessionToken,
      }
    );
    expect(reconRes.ok).toBe(true);
    expect(reconRes.playerId).toBe(joinRes.playerId);
    const reconState = await reconnectedStatePromise;
    expect(reconState.players.find((p) => p.id === joinRes.playerId)!.hand).toEqual(
      betoHandBefore
    );
  });

  it('handles drunk accusation and majority vote across 3 players', async () => {
    const { connectClient } = await startTestServer();
    const s1 = await connectClient();
    const s2 = await connectClient();
    const s3 = await connectClient();

    const r1 = await emitAck<{ ok: boolean; roomCode: string; playerId: string }>(
      s1,
      'create_room',
      { playerName: 'Ana' }
    );
    const r2 = await emitAck<{ ok: boolean; playerId: string }>(s2, 'join_room', {
      roomCode: r1.roomCode,
      playerName: 'Beto',
    });
    const r3 = await emitAck<{ ok: boolean; playerId: string }>(s3, 'join_room', {
      roomCode: r1.roomCode,
      playerName: 'Carla',
    });

    const p1Start = waitForEvent<ProjectedGameState>(s1, 'game_state');
    await emitAck(s1, 'start_game');
    await p1Start;

    const accuseRes = await emitAck<{ ok: boolean }>(s1, 'accuse_drunk', {
      targetPlayerId: r3.playerId,
    });
    expect(accuseRes.ok).toBe(true);

    // Accused cannot vote
    const illegalVote = await emitAck<{ ok: boolean }>(s3, 'cast_drunk_vote', {
      guilty: false,
    });
    expect(illegalVote.ok).toBe(false);

    const voteResolvedPromise = waitForEvent<{ targetPlayerId: string; guilty: boolean }>(
      s1,
      'drunk_vote_resolved'
    );
    const stateAfterVotePromise = waitForEvent<ProjectedGameState>(s1, 'game_state');
    await emitAck(s2, 'cast_drunk_vote', { guilty: true });

    const voteResult = await voteResolvedPromise;
    expect(voteResult.guilty).toBe(true);
    const stateAfterVote = await stateAfterVotePromise;
    const carla = stateAfterVote.players.find((p) => p.id === r3.playerId)!;
    expect(carla.failedDrunkCount).toBe(1);
    expect(carla.activeDrunkCardId).toBeNull();
  });
});
