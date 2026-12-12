import { describe, expect, it } from 'vitest';
import { createMemoryRoomStore, handleRoomApiRequest } from '@dnd/shared';

describe('Netlify Stateless Room API (handleRoomApiRequest)', () => {
  it('runs room lifecycle, enforces secret hands, resolves lazy spell timers, and supports unchanged polls', async () => {
    const store = createMemoryRoomStore();
    const t0 = 1_700_000_000_000;

    // 1. Create room
    const createRes = await handleRoomApiRequest(
      store,
      { command: 'create_room', playerName: 'Texas', color: 'crimson' },
      t0
    );
    expect(createRes.ok).toBe(true);
    expect(createRes.roomCode).toMatch(/^[A-Z]{4}$/);
    const code = createRes.roomCode!;
    const p1Token = createRes.sessionToken!;
    const p1Id = createRes.playerId!;

    // 2. Join room
    const joinRes = await handleRoomApiRequest(
      store,
      { command: 'join_room', roomCode: code, playerName: 'Derpi', color: 'cobalt' },
      t0 + 100
    );
    expect(joinRes.ok).toBe(true);
    const p2Token = joinRes.sessionToken!;
    const p2Id = joinRes.playerId!;

    // 3. Upload valid face photo & hide via host
    const fakeWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    const photoRes = await handleRoomApiRequest(
      store,
      { command: 'upload_face_photo', roomCode: code, sessionToken: p2Token, dataUrl: fakeWebp },
      t0 + 200
    );
    expect(photoRes.ok).toBe(true);
    expect(photoRes.room!.players.find((p) => p.id === p2Id)!.facePhotoDataUrl).toBe(fakeWebp);

    const hideRes = await handleRoomApiRequest(
      store,
      { command: 'host_hide_photo', roomCode: code, sessionToken: p1Token, targetPlayerId: p2Id, hidden: true },
      t0 + 250
    );
    expect(hideRes.ok).toBe(true);
    expect(hideRes.room!.players.find((p) => p.id === p2Id)!.facePhotoDataUrl).toBeNull();

    // 4. Start game
    const startRes = await handleRoomApiRequest(
      store,
      { command: 'start_game', roomCode: code, sessionToken: p1Token },
      t0 + 300
    );
    expect(startRes.ok).toBe(true);
    expect(startRes.gameState).not.toBeNull();

    // Secret hand isolation
    expect(startRes.gameState!.players.find((p) => p.id === p1Id)!.hand).not.toBeNull();
    expect(startRes.gameState!.players.find((p) => p.id === p2Id)!.hand).toBeNull();

    // Unchanged poll returns unchanged: true
    const pollSame = await handleRoomApiRequest(
      store,
      {
        command: 'poll_state',
        roomCode: code,
        sessionToken: p1Token,
        sinceVersion: startRes.version,
      },
      t0 + 400
    );
    expect(pollSame.ok).toBe(true);
    expect(pollSame.unchanged).toBe(true);

    // 5. Out-of-turn action rejected; active player declares attack -> SPELL_WINDOW
    const activeId = startRes.gameState!.players[startRes.gameState!.activePlayerIndex].id;
    const activeToken = activeId === p1Id ? p1Token : p2Token;
    const inactiveToken = activeId === p1Id ? p2Token : p1Token;
    const enemyId = startRes.gameState!.dungeon[0].instanceId;

    const illegal = await handleRoomApiRequest(
      store,
      {
        command: 'game_action',
        roomCode: code,
        sessionToken: inactiveToken,
        action: { type: 'SELECT_ATTACK_TARGET', enemyInstanceId: enemyId },
      },
      t0 + 500
    );
    expect(illegal.ok).toBe(false);

    const declared = await handleRoomApiRequest(
      store,
      {
        command: 'game_action',
        roomCode: code,
        sessionToken: activeToken,
        action: { type: 'SELECT_ATTACK_TARGET', enemyInstanceId: enemyId },
      },
      t0 + 600
    );
    expect(declared.ok).toBe(true);
    expect(declared.gameState!.phase).toBe('SPELL_WINDOW');
    expect(declared.room!.spellWindowEndsAt).toBe(t0 + 600 + 20_000);

    // 6. Lazy timer expiry resolves SPELL_WINDOW automatically on next poll after 20s
    const afterExpiry = await handleRoomApiRequest(
      store,
      {
        command: 'poll_state',
        roomCode: code,
        sessionToken: activeToken,
        sinceVersion: declared.version,
      },
      t0 + 600 + 21_000
    );
    expect(afterExpiry.ok).toBe(true);
    expect(afterExpiry.unchanged).toBeUndefined();
    expect(afterExpiry.gameState!.phase).not.toBe('SPELL_WINDOW');
  });
});
