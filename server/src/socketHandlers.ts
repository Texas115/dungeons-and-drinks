import { randomBytes } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import {
  applyAction,
  createInitialGameState,
  projectStateForPlayer,
  validateAction,
  type GameAction,
  type PlayerColor,
} from '@dnd/shared';
import type { Room, RoomManager } from './roomManager.js';

const ColorSchema = z.enum(['amber', 'crimson', 'emerald', 'cobalt', 'violet', 'teal']);

const AppearanceSchema = z.object({
  body: z.enum(['humano', 'enano', 'elfo', 'mediano', 'orco', 'tiefling']),
  outfit: z.enum([
    'bardo',
    'mago',
    'guerrero',
    'picaro',
    'clerigo',
    'barbaro',
    'tabernero',
    'trovador',
  ]),
  palette: z.enum([
    'bosque',
    'carmesi',
    'marino',
    'ocre',
    'ciruela',
    'ceniza',
    'bronce',
    'musgo',
  ]),
  extra: z.enum(['ninguno', 'barba', 'cuernos', 'trenza', 'sombrero', 'corona']),
  handItem: z.enum(['jarra', 'espada', 'libro', 'laud', 'baston', 'daga']),
  expression: z.enum(['alegre', 'serio', 'picaro', 'sorprendido']),
});

const CreateRoomSchema = z.object({
  playerName: z.string().trim().min(1).max(20),
  color: ColorSchema.optional(),
  appearance: AppearanceSchema.optional(),
});

const JoinRoomSchema = z.object({
  roomCode: z.string().trim().min(3).max(6),
  playerName: z.string().trim().min(1).max(20),
  color: ColorSchema.optional(),
  sessionToken: z.string().optional(),
  appearance: AppearanceSchema.optional(),
});

const ReconnectSchema = z.object({
  roomCode: z.string().trim().min(3).max(6),
  sessionToken: z.string().min(8),
});

const DrinkRuleSchema = z.object({
  drinkName: z.string().trim().min(1).max(30),
  sips: z.number().int().min(0).max(20),
});

const VariantsSchema = z.object({
  drinkingMode: z.boolean().optional(),
  tripleBoss: z.boolean().optional(),
  seriousEurogamer: z.boolean().optional(),
  spellWindowSeconds: z.number().int().min(5).max(90).optional(),
  accusationMode: z.enum(['vote', 'host']).optional(),
  sceneTheme: z.enum(['bosque', 'cueva', 'taberna', 'azar']).optional(),
  disablePhotos: z.boolean().optional(),
  drinkConfig: z
    .object({
      red: DrinkRuleSchema,
      yellow: DrinkRuleSchema,
      green: DrinkRuleSchema,
      nonAlcoholic: z.boolean(),
    })
    .optional(),
});

const FacePhotoSchema = z.object({
  dataUrl: z
    .string()
    .max(360_000)
    .regex(/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/)
    .nullable(),
});

const ClientGameActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('SELECT_ATTACK_TARGET'), enemyInstanceId: z.string() }),
  z.object({ type: z.literal('SKIP_ATTACK') }),
  z.object({
    type: z.literal('PLAY_SPELL'),
    cardId: z.string(),
    targetEnemyInstanceId: z.string().optional(),
    targetPlayerId: z.string().optional(),
    targetSpellInstanceId: z.string().optional(),
  }),
  z.object({ type: z.literal('PASS_SPELL_WINDOW') }),
  z.object({ type: z.literal('DISCARD_SPELL'), cardId: z.string() }),
]);

interface SocketAuthData {
  roomCode?: string;
  playerId?: string;
}

export function registerSocketHandlers(io: Server, roomManager: RoomManager): void {
  const broadcastRoom = (room: Room): void => {
    const snapshot = roomManager.toPublicSnapshot(room);
    io.to(room.code).emit('room_updated', snapshot);

    if (room.gameState) {
      for (const lp of room.players) {
        if (!lp.socketId) continue;
        const projected = projectStateForPlayer(room.gameState, lp.id);
        io.to(lp.socketId).emit('game_state', projected);
      }
    }
  };

  const syncSpellWindowTimer = (room: Room): void => {
    if (!room.gameState) return;
    if (room.gameState.phase === 'SPELL_WINDOW') {
      if (!room.spellWindowTimer) {
        const ms = room.gameState.variants.spellWindowSeconds * 1000;
        room.spellWindowEndsAt = Date.now() + ms;
        room.spellWindowTimer = setTimeout(() => {
          room.spellWindowTimer = null;
          room.spellWindowEndsAt = null;
          if (!room.gameState || room.gameState.phase !== 'SPELL_WINDOW') return;
          room.gameState = applyAction(room.gameState, { type: 'RESOLVE_SPELL_WINDOW' });
          syncSpellWindowTimer(room);
          broadcastRoom(room);
        }, ms);
      }
    } else if (room.spellWindowTimer) {
      clearTimeout(room.spellWindowTimer);
      room.spellWindowTimer = null;
      room.spellWindowEndsAt = null;
    }
  };

  const extendSpellWindowIfNeeded = (room: Room): void => {
    if (!room.spellWindowEndsAt || !room.spellWindowTimer) return;
    const remaining = room.spellWindowEndsAt - Date.now();
    if (remaining < 3000) {
      clearTimeout(room.spellWindowTimer);
      const newDuration = remaining + 5000;
      room.spellWindowEndsAt = Date.now() + newDuration;
      room.spellWindowTimer = setTimeout(() => {
        room.spellWindowTimer = null;
        room.spellWindowEndsAt = null;
        if (!room.gameState || room.gameState.phase !== 'SPELL_WINDOW') return;
        room.gameState = applyAction(room.gameState, { type: 'RESOLVE_SPELL_WINDOW' });
        syncSpellWindowTimer(room);
        broadcastRoom(room);
      }, newDuration);
    }
  };

  const resolveDrunkVote = (room: Room, forcedGuilty?: boolean): void => {
    if (room.voteTimer) {
      clearTimeout(room.voteTimer);
      room.voteTimer = null;
    }
    const vote = room.activeVote;
    room.activeVote = null;
    if (!vote || !room.gameState) return;

    let guilty = forcedGuilty;
    if (guilty === undefined) {
      const values = Object.values(vote.votes);
      const yesCount = values.filter(Boolean).length;
      const noCount = values.length - yesCount;
      guilty = yesCount > noCount;
    }

    if (guilty) {
      const check = validateAction(room.gameState, {
        type: 'PENALIZE_DRUNK',
        targetPlayerId: vote.targetPlayerId,
      });
      if (check.valid) {
        room.gameState = applyAction(room.gameState, {
          type: 'PENALIZE_DRUNK',
          targetPlayerId: vote.targetPlayerId,
        });
      }
    }

    io.to(room.code).emit('drunk_vote_resolved', {
      targetPlayerId: vote.targetPlayerId,
      guilty,
    });
    broadcastRoom(room);
  };

  io.on('connection', (socket: Socket) => {
    const authData = socket.data as SocketAuthData;

    const getBoundContext = (): { room: Room; playerId: string } | null => {
      if (!authData.roomCode || !authData.playerId) return null;
      const room = roomManager.getRoom(authData.roomCode);
      if (!room) return null;
      const exists = room.players.some((p) => p.id === authData.playerId);
      if (!exists) return null;
      return { room, playerId: authData.playerId };
    };

    socket.on('create_room', (payload, cb) => {
      const parsed = CreateRoomSchema.safeParse(payload);
      if (!parsed.success) {
        cb?.({ ok: false, error: 'Datos inválidos para crear sala' });
        return;
      }
      const { room, player } = roomManager.createRoom(
        parsed.data.playerName,
        parsed.data.color,
        socket.id,
        parsed.data.appearance
      );
      authData.roomCode = room.code;
      authData.playerId = player.id;
      socket.join(room.code);
      cb?.({
        ok: true,
        roomCode: room.code,
        playerId: player.id,
        sessionToken: player.sessionToken,
      });
      broadcastRoom(room);
    });

    socket.on('join_room', (payload, cb) => {
      const parsed = JoinRoomSchema.safeParse(payload);
      if (!parsed.success) {
        cb?.({ ok: false, error: 'Datos inválidos para unirse' });
        return;
      }
      const res = roomManager.joinRoom(
        parsed.data.roomCode,
        parsed.data.playerName,
        parsed.data.color,
        socket.id,
        parsed.data.sessionToken,
        parsed.data.appearance
      );
      if (!res.ok) {
        cb?.({ ok: false, error: res.error });
        return;
      }
      authData.roomCode = res.room.code;
      authData.playerId = res.player.id;
      socket.join(res.room.code);
      cb?.({
        ok: true,
        roomCode: res.room.code,
        playerId: res.player.id,
        sessionToken: res.player.sessionToken,
        reconnected: res.reconnected,
      });
      broadcastRoom(res.room);
    });

    socket.on('reconnect_session', (payload, cb) => {
      const parsed = ReconnectSchema.safeParse(payload);
      if (!parsed.success) {
        cb?.({ ok: false, error: 'Token inválido' });
        return;
      }
      const res = roomManager.reconnectByToken(
        parsed.data.roomCode,
        parsed.data.sessionToken,
        socket.id
      );
      if (!res.ok) {
        cb?.({ ok: false, error: res.error });
        return;
      }
      authData.roomCode = res.room.code;
      authData.playerId = res.player.id;
      socket.join(res.room.code);
      cb?.({
        ok: true,
        roomCode: res.room.code,
        playerId: res.player.id,
      });
      broadcastRoom(res.room);
    });

    socket.on('update_variants', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx) return cb?.({ ok: false, error: 'No estás en una sala' });
      if (ctx.room.hostId !== ctx.playerId) {
        return cb?.({ ok: false, error: 'Solo el anfitrión puede cambiar variantes' });
      }
      if (ctx.room.gameState && ctx.room.gameState.phase !== 'GAME_OVER') {
        return cb?.({ ok: false, error: 'No se puede cambiar durante la partida' });
      }
      const parsed = VariantsSchema.safeParse(payload);
      if (!parsed.success) return cb?.({ ok: false, error: 'Configuración inválida' });

      ctx.room.variants = {
        ...ctx.room.variants,
        ...parsed.data,
        drinkConfig: parsed.data.drinkConfig ?? ctx.room.variants.drinkConfig,
      };
      if (parsed.data.sceneTheme && parsed.data.sceneTheme !== 'azar') {
        ctx.room.activeSceneTheme = parsed.data.sceneTheme;
      }
      ctx.room.lastActivityAt = Date.now();
      cb?.({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('update_character', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx) return cb?.({ ok: false, error: 'No estás en una sala' });
      const parsed = z.object({ appearance: AppearanceSchema }).safeParse(payload);
      if (!parsed.success) return cb?.({ ok: false, error: 'Apariencia inválida' });

      const me = ctx.room.players.find((p) => p.id === ctx.playerId);
      if (!me) return cb?.({ ok: false, error: 'Jugador no encontrado' });
      me.appearance = parsed.data.appearance;

      const exactDuplicate = ctx.room.players.some(
        (p) =>
          p.id !== ctx.playerId &&
          p.appearance.body === me.appearance.body &&
          p.appearance.outfit === me.appearance.outfit &&
          p.appearance.palette === me.appearance.palette
      );

      ctx.room.lastActivityAt = Date.now();
      cb?.({ ok: true, duplicateWarning: exactDuplicate });
      broadcastRoom(ctx.room);
    });

    socket.on('upload_face_photo', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx) return cb?.({ ok: false, error: 'No estás en una sala' });
      if (ctx.room.variants.disablePhotos && payload?.dataUrl) {
        return cb?.({ ok: false, error: 'El anfitrión desactivó las fotos en esta sala' });
      }
      const parsed = FacePhotoSchema.safeParse(payload);
      if (!parsed.success) {
        return cb?.({ ok: false, error: 'Imagen no válida (usa WebP/PNG/JPEG recortada)' });
      }
      const me = ctx.room.players.find((p) => p.id === ctx.playerId);
      if (!me) return cb?.({ ok: false, error: 'Jugador no encontrado' });

      me.facePhotoDataUrl = parsed.data.dataUrl;
      if (parsed.data.dataUrl === null) {
        me.facePhotoHiddenByHost = false;
      }
      ctx.room.lastActivityAt = Date.now();
      cb?.({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('host_hide_photo', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx) return cb?.({ ok: false, error: 'No estás en una sala' });
      if (ctx.room.hostId !== ctx.playerId) {
        return cb?.({ ok: false, error: 'Solo el anfitrión puede ocultar fotos de otros' });
      }
      const parsed = z
        .object({ targetPlayerId: z.string(), hidden: z.boolean() })
        .safeParse(payload);
      if (!parsed.success) return cb?.({ ok: false, error: 'Datos inválidos' });
      const target = ctx.room.players.find((p) => p.id === parsed.data.targetPlayerId);
      if (!target) return cb?.({ ok: false, error: 'Jugador no encontrado' });

      target.facePhotoHiddenByHost = parsed.data.hidden;
      ctx.room.lastActivityAt = Date.now();
      cb?.({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('update_player_color', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx) return cb?.({ ok: false, error: 'No estás en una sala' });
      if (ctx.room.gameState && ctx.room.gameState.phase !== 'GAME_OVER') {
        return cb?.({ ok: false, error: 'La partida ya comenzó' });
      }
      const parsed = z.object({ color: ColorSchema }).safeParse(payload);
      if (!parsed.success) return cb?.({ ok: false, error: 'Color inválido' });
      const colorTaken = ctx.room.players.some(
        (p) => p.id !== ctx.playerId && p.color === parsed.data.color
      );
      if (colorTaken) return cb?.({ ok: false, error: 'Color ya elegido' });

      const me = ctx.room.players.find((p) => p.id === ctx.playerId);
      if (me) me.color = parsed.data.color as PlayerColor;
      cb?.({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('start_game', (_payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx) return cb?.({ ok: false, error: 'No estás en una sala' });
      if (ctx.room.hostId !== ctx.playerId) {
        return cb?.({ ok: false, error: 'Solo el anfitrión puede empezar' });
      }
      if (ctx.room.players.length < 2 || ctx.room.players.length > 6) {
        return cb?.({ ok: false, error: 'Se necesitan entre 2 y 6 jugadores' });
      }

      roomManager.clearRoomTimers(ctx.room);
      ctx.room.activeVote = null;
      const themes = ['bosque', 'cueva', 'taberna'] as const;
      ctx.room.activeSceneTheme =
        !ctx.room.variants.sceneTheme || ctx.room.variants.sceneTheme === 'azar'
          ? themes[Math.floor(Math.random() * themes.length)]
          : ctx.room.variants.sceneTheme;
      ctx.room.gameState = createInitialGameState(
        ctx.room.players.map((p) => ({
          id: p.id,
          name: p.name,
          color: p.color,
        })),
        ctx.room.variants
      );
      ctx.room.lastActivityAt = Date.now();
      cb?.({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('game_action', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx || !ctx.room.gameState) {
        return cb?.({ ok: false, error: 'No hay partida activa' });
      }
      const parsed = ClientGameActionSchema.safeParse(payload);
      if (!parsed.success) {
        return cb?.({ ok: false, error: 'Acción mal formada' });
      }

      // Build authoritative action using socket's verified playerId and server timestamp
      let action: GameAction;
      if (parsed.data.type === 'PLAY_SPELL') {
        action = {
          ...parsed.data,
          playerId: ctx.playerId,
          timestamp: Date.now(),
        };
      } else {
        action = {
          ...parsed.data,
          playerId: ctx.playerId,
        } as GameAction;
      }

      const check = validateAction(ctx.room.gameState, action);
      if (!check.valid) {
        return cb?.({ ok: false, error: check.reason ?? 'Acción no válida' });
      }

      const prevPhase = ctx.room.gameState.phase;
      ctx.room.gameState = applyAction(ctx.room.gameState, action);
      ctx.room.lastActivityAt = Date.now();

      if (prevPhase === 'SPELL_WINDOW' && action.type === 'PLAY_SPELL') {
        extendSpellWindowIfNeeded(ctx.room);
      }
      syncSpellWindowTimer(ctx.room);

      cb?.({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('host_skip_turn', (_payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx || !ctx.room.gameState) return cb?.({ ok: false, error: 'No hay partida' });
      if (ctx.room.hostId !== ctx.playerId) {
        return cb?.({ ok: false, error: 'Solo el anfitrión puede saltar turnos' });
      }
      ctx.room.gameState = applyAction(ctx.room.gameState, {
        type: 'FORCE_SKIP_TURN',
        actorId: ctx.playerId,
      });
      syncSpellWindowTimer(ctx.room);
      cb?.({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('host_kick_player', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx) return cb?.({ ok: false, error: 'No estás en una sala' });
      if (ctx.room.hostId !== ctx.playerId) {
        return cb?.({ ok: false, error: 'Solo el anfitrión puede expulsar' });
      }
      const parsed = z.object({ targetPlayerId: z.string() }).safeParse(payload);
      if (!parsed.success || parsed.data.targetPlayerId === ctx.playerId) {
        return cb?.({ ok: false, error: 'Objetivo inválido' });
      }

      const target = ctx.room.players.find((p) => p.id === parsed.data.targetPlayerId);
      if (!target) return cb?.({ ok: false, error: 'Jugador no encontrado' });

      if (target.socketId) {
        io.to(target.socketId).emit('kicked', { reason: 'Expulsado por el anfitrión' });
        io.sockets.sockets.get(target.socketId)?.leave(ctx.room.code);
      }

      if (!ctx.room.gameState || ctx.room.gameState.phase === 'GAME_OVER') {
        ctx.room.players = ctx.room.players.filter((p) => p.id !== target.id);
      } else {
        target.connected = false;
        target.socketId = null;
        const gp = ctx.room.gameState.players.find((p) => p.id === target.id);
        if (gp) gp.connected = false;
        if (
          ctx.room.gameState.players[ctx.room.gameState.activePlayerIndex]?.id ===
          target.id
        ) {
          ctx.room.gameState = applyAction(ctx.room.gameState, {
            type: 'FORCE_SKIP_TURN',
            actorId: ctx.playerId,
          });
          syncSpellWindowTimer(ctx.room);
        }
      }

      cb?.({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('accuse_drunk', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx || !ctx.room.gameState) {
        return cb?.({ ok: false, error: 'No hay partida activa' });
      }
      if (ctx.room.activeVote) {
        return cb?.({ ok: false, error: 'Ya hay una votación en curso' });
      }
      const parsed = z.object({ targetPlayerId: z.string() }).safeParse(payload);
      if (!parsed.success || parsed.data.targetPlayerId === ctx.playerId) {
        return cb?.({ ok: false, error: 'No puedes acusarte a ti mismo' });
      }
      const check = validateAction(ctx.room.gameState, {
        type: 'PENALIZE_DRUNK',
        targetPlayerId: parsed.data.targetPlayerId,
      });
      if (!check.valid) return cb?.({ ok: false, error: check.reason });

      const target = ctx.room.gameState.players.find(
        (p) => p.id === parsed.data.targetPlayerId
      );
      if (!target || !target.activeDrunkCardId) {
        return cb?.({ ok: false, error: 'El jugador no tiene carta Borracho activa' });
      }

      ctx.room.activeVote = {
        accuserId: ctx.playerId,
        targetPlayerId: target.id,
        drunkCardId: target.activeDrunkCardId,
        votes:
          ctx.room.variants.accusationMode === 'vote' ? { [ctx.playerId]: true } : {},
        endsAt: Date.now() + 15_000,
      };
      ctx.room.voteTimer = setTimeout(() => {
        resolveDrunkVote(ctx.room);
      }, 15_000);

      cb?.({ ok: true });
      broadcastRoom(ctx.room);
    });

    socket.on('cast_drunk_vote', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx || !ctx.room.activeVote) {
        return cb?.({ ok: false, error: 'No hay votación activa' });
      }
      const parsed = z.object({ guilty: z.boolean() }).safeParse(payload);
      if (!parsed.success) return cb?.({ ok: false, error: 'Voto inválido' });

      const vote = ctx.room.activeVote;
      if (ctx.room.variants.accusationMode === 'host') {
        if (ctx.playerId !== ctx.room.hostId) {
          return cb?.({ ok: false, error: 'Solo el anfitrión decide en modo árbitro' });
        }
        resolveDrunkVote(ctx.room, parsed.data.guilty);
        return cb?.({ ok: true });
      }

      if (ctx.playerId === vote.targetPlayerId) {
        return cb?.({ ok: false, error: 'El acusado no puede votar' });
      }

      vote.votes[ctx.playerId] = parsed.data.guilty;
      const eligibleVoters = ctx.room.players.filter(
        (p) => p.connected && p.id !== vote.targetPlayerId
      );
      const allVoted = eligibleVoters.every((p) => p.id in vote.votes);
      if (allVoted) {
        resolveDrunkVote(ctx.room);
      } else {
        broadcastRoom(ctx.room);
      }
      cb?.({ ok: true });
    });

    socket.on('chat_message', (payload, cb) => {
      const ctx = getBoundContext();
      if (!ctx) return cb?.({ ok: false, error: 'No estás en una sala' });
      const parsed = z.object({ text: z.string().trim().min(1).max(240) }).safeParse(payload);
      if (!parsed.success) return cb?.({ ok: false, error: 'Mensaje inválido' });

      if (ctx.room.gameState) {
        const gp = ctx.room.gameState.players.find((p) => p.id === ctx.playerId);
        if (gp?.silencedUntilNextTurn) {
          return cb?.({
            ok: false,
            error: '¡Witchsky te dejó mudo hasta tu próximo turno!',
          });
        }
      }

      const sender = ctx.room.players.find((p) => p.id === ctx.playerId)!;
      const msg = {
        id: randomBytes(4).toString('hex'),
        playerId: sender.id,
        playerName: sender.name,
        color: sender.color,
        text: parsed.data.text,
        timestamp: Date.now(),
      };
      ctx.room.chat.push(msg);
      if (ctx.room.chat.length > 100) ctx.room.chat.shift();
      ctx.room.lastActivityAt = Date.now();
      io.to(ctx.room.code).emit('chat_message', msg);
      cb?.({ ok: true });
    });

    socket.on('quick_reaction', (payload) => {
      const ctx = getBoundContext();
      if (!ctx) return;
      const parsed = z.object({ emoji: z.string().min(1).max(8) }).safeParse(payload);
      if (!parsed.success) return;
      const sender = ctx.room.players.find((p) => p.id === ctx.playerId);
      if (!sender) return;
      io.to(ctx.room.code).emit('quick_reaction', {
        id: randomBytes(4).toString('hex'),
        playerId: sender.id,
        playerName: sender.name,
        emoji: parsed.data.emoji,
      });
    });

    socket.on('disconnect', () => {
      const removed = roomManager.markDisconnected(socket.id);
      if (removed) {
        broadcastRoom(removed.room);
      }
    });
  });
}
