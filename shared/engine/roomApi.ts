import { getEnemyById } from './cards.js';
import { applyAction, validateAction } from './reducer.js';
import { projectStateForPlayer } from './projection.js';
import { createInitialGameState, DEFAULT_VARIANTS } from './setup.js';
import type {
  CharacterAppearance,
  GameAction,
  GameState,
  GameVariants,
  PlayerColor,
  ProjectedGameState,
  SceneTheme,
} from './types.js';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const AVAILABLE_COLORS: PlayerColor[] = [
  'crimson',
  'emerald',
  'cobalt',
  'amber',
  'violet',
  'teal',
];

const DEFAULT_BODIES = ['humano', 'enano', 'elfo', 'mediano', 'orco', 'tiefling'] as const;
const DEFAULT_OUTFITS = [
  'guerrero',
  'mago',
  'bardo',
  'picaro',
  'clerigo',
  'barbaro',
  'tabernero',
  'trovador',
] as const;
const DEFAULT_PALETTES = [
  'carmesi',
  'bosque',
  'marino',
  'ocre',
  'ciruela',
  'bronce',
  'ceniza',
  'musgo',
] as const;
const DEFAULT_HANDS = ['espada', 'baston', 'laud', 'daga', 'libro', 'jarra'] as const;

function randomId(prefix: string): string {
  const bytes = new Uint8Array(8);
  const webCrypto = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (webCrypto?.getRandomValues) {
    webCrypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return `${prefix}_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

function defaultAppearance(idx: number): CharacterAppearance {
  return {
    body: DEFAULT_BODIES[idx % DEFAULT_BODIES.length],
    outfit: DEFAULT_OUTFITS[idx % DEFAULT_OUTFITS.length],
    palette: DEFAULT_PALETTES[idx % DEFAULT_PALETTES.length],
    extra: idx % 2 === 0 ? 'ninguno' : 'sombrero',
    handItem: DEFAULT_HANDS[idx % DEFAULT_HANDS.length],
    expression: 'alegre',
  };
}

export interface StoredPlayer {
  id: string;
  name: string;
  color: PlayerColor;
  appearance: CharacterAppearance;
  facePhotoDataUrl: string | null;
  facePhotoHiddenByHost: boolean;
  sessionToken: string;
  lastSeenAt: number;
}

export interface StoredChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  color: PlayerColor;
  text: string;
  timestamp: number;
}

export interface StoredReaction {
  id: string;
  playerId: string;
  playerName: string;
  emoji: string;
  timestamp: number;
}

export interface StoredDrunkVote {
  accuserId: string;
  targetPlayerId: string;
  drunkCardId: string;
  votes: Record<string, boolean>;
  endsAt: number;
}

export interface StoredRoom {
  code: string;
  version: number;
  hostId: string;
  players: StoredPlayer[];
  kickedTokens: string[];
  variants: GameVariants;
  activeSceneTheme: SceneTheme;
  gameState: GameState | null;
  chat: StoredChatMessage[];
  reactions: StoredReaction[];
  activeVote: StoredDrunkVote | null;
  spellWindowEndsAt: number | null;
  lastActivityAt: number;
}

export interface RoomStore {
  get(code: string): Promise<StoredRoom | null>;
  set(code: string, room: StoredRoom): Promise<void>;
  delete(code: string): Promise<void>;
}

export function createMemoryRoomStore(): RoomStore {
  const map = new Map<string, StoredRoom>();
  return {
    async get(code) {
      return map.get(code.toUpperCase()) ?? null;
    },
    async set(code, room) {
      map.set(code.toUpperCase(), JSON.parse(JSON.stringify(room)) as StoredRoom);
    },
    async delete(code) {
      map.delete(code.toUpperCase());
    },
  };
}

export interface ApiPublicRoom {
  code: string;
  hostId: string;
  players: Array<{
    id: string;
    name: string;
    color: PlayerColor;
    appearance: CharacterAppearance;
    facePhotoDataUrl: string | null;
    facePhotoHiddenByHost: boolean;
    connected: boolean;
  }>;
  variants: GameVariants;
  activeSceneTheme: SceneTheme;
  started: boolean;
  spellWindowEndsAt: number | null;
  activeVote: StoredDrunkVote | null;
  chat: StoredChatMessage[];
}

export interface ApiResponse {
  ok: boolean;
  error?: string;
  kicked?: boolean;
  unchanged?: boolean;
  version?: number;
  roomCode?: string;
  playerId?: string;
  sessionToken?: string;
  duplicateWarning?: boolean;
  room?: ApiPublicRoom;
  gameState?: ProjectedGameState | null;
  reactions?: StoredReaction[];
}

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const HEARTBEAT_TIMEOUT_MS = 18_000;
const PHOTO_REGEX = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;

function toPublicRoom(room: StoredRoom, now: number): ApiPublicRoom {
  const photosDisabled = Boolean(room.variants.disablePhotos);
  return {
    code: room.code,
    hostId: room.hostId,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      appearance: p.appearance,
      facePhotoDataUrl:
        photosDisabled || p.facePhotoHiddenByHost ? null : p.facePhotoDataUrl,
      facePhotoHiddenByHost: p.facePhotoHiddenByHost,
      connected: now - p.lastSeenAt < HEARTBEAT_TIMEOUT_MS,
    })),
    variants: room.variants,
    activeSceneTheme: room.activeSceneTheme,
    started: room.gameState !== null,
    spellWindowEndsAt: room.spellWindowEndsAt,
    activeVote: room.activeVote,
    chat: room.chat.slice(-50),
  };
}

function resolveExpiredTimers(room: StoredRoom, now: number): boolean {
  let mutated = false;

  // Sync connected flags in gameState
  if (room.gameState) {
    for (const gp of room.gameState.players) {
      const lp = room.players.find((p) => p.id === gp.id);
      if (lp) {
        gp.connected = now - lp.lastSeenAt < HEARTBEAT_TIMEOUT_MS;
      }
    }
  }

  // Prune old reactions (> 5s)
  const freshReactions = room.reactions.filter((r) => now - r.timestamp < 5000);
  if (freshReactions.length !== room.reactions.length) {
    room.reactions = freshReactions;
    mutated = true;
  }

  // Lazy spell window expiration
  if (
    room.gameState?.phase === 'SPELL_WINDOW' &&
    room.spellWindowEndsAt !== null &&
    now >= room.spellWindowEndsAt
  ) {
    room.gameState = applyAction(room.gameState, { type: 'RESOLVE_SPELL_WINDOW' });
    room.spellWindowEndsAt =
      room.gameState.phase === 'SPELL_WINDOW'
        ? now + room.gameState.variants.spellWindowSeconds * 1000
        : null;
    room.version += 1;
    mutated = true;
  }

  // Lazy drunk accusation vote expiration
  if (room.activeVote && now >= room.activeVote.endsAt) {
    const vote = room.activeVote;
    room.activeVote = null;
    const vals = Object.values(vote.votes);
    const yes = vals.filter(Boolean).length;
    const no = vals.length - yes;
    if (yes > no && room.gameState) {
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
    room.version += 1;
    mutated = true;
  }

  return mutated;
}

function buildStateReply(
  room: StoredRoom,
  playerId: string,
  now: number,
  extra: Partial<ApiResponse> = {}
): ApiResponse {
  return {
    ok: true,
    version: room.version,
    room: toPublicRoom(room, now),
    gameState: room.gameState ? projectStateForPlayer(room.gameState, playerId) : null,
    reactions: room.reactions.filter((r) => now - r.timestamp < 5000),
    ...extra,
  };
}

async function generateUniqueCode(store: RoomStore): Promise<string> {
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    const existing = await store.get(code);
    if (!existing) return code;
  }
  return randomId('R').slice(2, 7).toUpperCase();
}

export async function handleRoomApiRequest(
  store: RoomStore,
  body: Record<string, unknown>,
  now = Date.now()
): Promise<ApiResponse> {
  const command = String(body.command ?? '');

  if (command === 'create_room') {
    const playerName = String(body.playerName ?? '').trim().slice(0, 20);
    if (!playerName) return { ok: false, error: 'Escribe tu nombre' };

    const code = await generateUniqueCode(store);
    const color = AVAILABLE_COLORS.includes(body.color as PlayerColor)
      ? (body.color as PlayerColor)
      : AVAILABLE_COLORS[0];
    const appearance = (body.appearance as CharacterAppearance | undefined) ?? defaultAppearance(0);

    const player: StoredPlayer = {
      id: randomId('pl'),
      name: playerName,
      color,
      appearance,
      facePhotoDataUrl: null,
      facePhotoHiddenByHost: false,
      sessionToken: randomId('tok'),
      lastSeenAt: now,
    };

    const room: StoredRoom = {
      code,
      version: 1,
      hostId: player.id,
      players: [player],
      kickedTokens: [],
      variants: JSON.parse(JSON.stringify(DEFAULT_VARIANTS)) as GameVariants,
      activeSceneTheme: 'bosque',
      gameState: null,
      chat: [],
      reactions: [],
      activeVote: null,
      spellWindowEndsAt: null,
      lastActivityAt: now,
    };

    await store.set(code, room);
    return buildStateReply(room, player.id, now, {
      roomCode: code,
      playerId: player.id,
      sessionToken: player.sessionToken,
    });
  }

  const roomCode = String(body.roomCode ?? '').trim().toUpperCase();
  if (!roomCode) return { ok: false, error: 'Falta el código de sala' };

  const room = await store.get(roomCode);
  if (!room) return { ok: false, error: 'Sala no encontrada' };

  if (now - room.lastActivityAt > ROOM_TTL_MS) {
    await store.delete(roomCode);
    return { ok: false, error: 'La sala expiró por inactividad' };
  }

  const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken : undefined;

  if (command === 'join_room') {
    const playerName = String(body.playerName ?? '').trim().slice(0, 20);
    if (!playerName) return { ok: false, error: 'Escribe tu nombre' };

    if (sessionToken) {
      const existing = room.players.find((p) => p.sessionToken === sessionToken);
      if (existing) {
        existing.lastSeenAt = now;
        resolveExpiredTimers(room, now);
        await store.set(roomCode, room);
        return buildStateReply(room, existing.id, now, {
          roomCode,
          playerId: existing.id,
          sessionToken: existing.sessionToken,
        });
      }
    }

    if (room.gameState && room.gameState.phase !== 'GAME_OVER') {
      return { ok: false, error: 'La partida ya ha comenzado' };
    }
    if (room.players.length >= 6) {
      return { ok: false, error: 'La sala está llena (máx. 6 jugadores)' };
    }

    const usedColors = new Set(room.players.map((p) => p.color));
    const requested = body.color as PlayerColor | undefined;
    const color =
      requested && AVAILABLE_COLORS.includes(requested) && !usedColors.has(requested)
        ? requested
        : AVAILABLE_COLORS.find((c) => !usedColors.has(c)) ?? AVAILABLE_COLORS[0];

    const player: StoredPlayer = {
      id: randomId('pl'),
      name: playerName,
      color,
      appearance:
        (body.appearance as CharacterAppearance | undefined) ??
        defaultAppearance(room.players.length),
      facePhotoDataUrl: null,
      facePhotoHiddenByHost: false,
      sessionToken: randomId('tok'),
      lastSeenAt: now,
    };

    room.players.push(player);
    room.version += 1;
    room.lastActivityAt = now;
    await store.set(roomCode, room);

    return buildStateReply(room, player.id, now, {
      roomCode,
      playerId: player.id,
      sessionToken: player.sessionToken,
    });
  }

  // All subsequent commands require a valid sessionToken
  if (!sessionToken) return { ok: false, error: 'Sesión no autenticada' };
  if (room.kickedTokens.includes(sessionToken)) {
    return { ok: false, kicked: true, error: 'Has sido expulsado de la sala' };
  }

  const me = room.players.find((p) => p.sessionToken === sessionToken);
  if (!me) return { ok: false, error: 'Sesión no válida para esta sala' };

  const wasDisconnected = now - me.lastSeenAt >= HEARTBEAT_TIMEOUT_MS;
  me.lastSeenAt = now;
  const timersMutated = resolveExpiredTimers(room, now);

  if (command === 'poll_state' || command === 'reconnect_session') {
    if (wasDisconnected) room.version += 1;
    if (timersMutated || wasDisconnected) {
      await store.set(roomCode, room);
    } else if (now - room.lastActivityAt > 10_000) {
      // Refresh heartbeat quietly in store periodically
      await store.set(roomCode, room);
    }

    const sinceVersion =
      typeof body.sinceVersion === 'number' ? body.sinceVersion : undefined;
    if (
      command === 'poll_state' &&
      sinceVersion !== undefined &&
      sinceVersion === room.version &&
      room.reactions.length === 0
    ) {
      return { ok: true, unchanged: true, version: room.version };
    }
    return buildStateReply(room, me.id, now, { roomCode, playerId: me.id });
  }

  room.lastActivityAt = now;

  switch (command) {
    case 'update_variants': {
      if (room.hostId !== me.id) {
        return { ok: false, error: 'Solo el anfitrión puede cambiar variantes' };
      }
      if (room.gameState && room.gameState.phase !== 'GAME_OVER') {
        return { ok: false, error: 'No se puede cambiar durante la partida' };
      }
      const patch = (body.variants ?? {}) as Partial<GameVariants>;
      room.variants = {
        ...room.variants,
        ...patch,
        drinkConfig: patch.drinkConfig ?? room.variants.drinkConfig,
      };
      if (patch.sceneTheme && patch.sceneTheme !== 'azar') {
        room.activeSceneTheme = patch.sceneTheme;
      }
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'update_player_color': {
      if (room.gameState && room.gameState.phase !== 'GAME_OVER') {
        return { ok: false, error: 'La partida ya comenzó' };
      }
      const color = body.color as PlayerColor;
      if (!AVAILABLE_COLORS.includes(color)) return { ok: false, error: 'Color inválido' };
      if (room.players.some((p) => p.id !== me.id && p.color === color)) {
        return { ok: false, error: 'Color ya elegido' };
      }
      me.color = color;
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'update_character': {
      const appearance = body.appearance as CharacterAppearance | undefined;
      if (!appearance?.body || !appearance?.outfit || !appearance?.palette) {
        return { ok: false, error: 'Apariencia inválida' };
      }
      me.appearance = appearance;
      const duplicateWarning = room.players.some(
        (p) =>
          p.id !== me.id &&
          p.appearance.body === me.appearance.body &&
          p.appearance.outfit === me.appearance.outfit &&
          p.appearance.palette === me.appearance.palette
      );
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now, { duplicateWarning });
    }

    case 'upload_face_photo': {
      const dataUrl = body.dataUrl as string | null;
      if (dataUrl !== null) {
        if (room.variants.disablePhotos) {
          return { ok: false, error: 'El anfitrión desactivó las fotos en esta sala' };
        }
        if (
          typeof dataUrl !== 'string' ||
          dataUrl.length > 360_000 ||
          !PHOTO_REGEX.test(dataUrl)
        ) {
          return { ok: false, error: 'Imagen no válida (usa WebP/PNG/JPEG recortada)' };
        }
      }
      me.facePhotoDataUrl = dataUrl;
      if (dataUrl === null) me.facePhotoHiddenByHost = false;
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'host_hide_photo': {
      if (room.hostId !== me.id) {
        return { ok: false, error: 'Solo el anfitrión puede ocultar fotos' };
      }
      const target = room.players.find((p) => p.id === body.targetPlayerId);
      if (!target) return { ok: false, error: 'Jugador no encontrado' };
      target.facePhotoHiddenByHost = Boolean(body.hidden);
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'start_game': {
      if (room.hostId !== me.id) {
        return { ok: false, error: 'Solo el anfitrión puede empezar' };
      }
      if (room.players.length < 2 || room.players.length > 6) {
        return { ok: false, error: 'Se necesitan entre 2 y 6 jugadores' };
      }
      const themes: SceneTheme[] = ['bosque', 'cueva', 'taberna'];
      room.activeSceneTheme =
        !room.variants.sceneTheme || room.variants.sceneTheme === 'azar'
          ? themes[Math.floor(Math.random() * themes.length)]
          : room.variants.sceneTheme;
      room.activeVote = null;
      room.spellWindowEndsAt = null;
      room.gameState = createInitialGameState(
        room.players.map((p) => ({ id: p.id, name: p.name, color: p.color })),
        room.variants
      );
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'game_action': {
      if (!room.gameState) return { ok: false, error: 'No hay partida activa' };
      const raw = body.action as Record<string, unknown> | undefined;
      if (!raw || typeof raw.type !== 'string') {
        return { ok: false, error: 'Acción mal formada' };
      }

      const action: GameAction =
        raw.type === 'PLAY_SPELL'
          ? {
              type: 'PLAY_SPELL',
              playerId: me.id,
              cardId: String(raw.cardId ?? ''),
              targetEnemyInstanceId: raw.targetEnemyInstanceId
                ? String(raw.targetEnemyInstanceId)
                : undefined,
              targetPlayerId: raw.targetPlayerId ? String(raw.targetPlayerId) : undefined,
              targetSpellInstanceId: raw.targetSpellInstanceId
                ? String(raw.targetSpellInstanceId)
                : undefined,
              timestamp: now,
            }
          : ({
              ...raw,
              playerId: me.id,
            } as GameAction);

      const check = validateAction(room.gameState, action);
      if (!check.valid) return { ok: false, error: check.reason ?? 'Acción no válida' };

      const prevPhase = room.gameState.phase;
      room.gameState = applyAction(room.gameState, action);

      if (room.gameState.phase === 'SPELL_WINDOW') {
        if (prevPhase !== 'SPELL_WINDOW' || !room.spellWindowEndsAt) {
          room.spellWindowEndsAt = now + room.gameState.variants.spellWindowSeconds * 1000;
        } else if (action.type === 'PLAY_SPELL' && room.spellWindowEndsAt - now < 3000) {
          room.spellWindowEndsAt += 5000;
        }
      } else {
        room.spellWindowEndsAt = null;
      }

      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'host_skip_turn': {
      if (room.hostId !== me.id || !room.gameState) {
        return { ok: false, error: 'Solo el anfitrión puede saltar turnos' };
      }
      room.gameState = applyAction(room.gameState, {
        type: 'FORCE_SKIP_TURN',
        actorId: me.id,
      });
      room.spellWindowEndsAt = null;
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'host_kick_player': {
      if (room.hostId !== me.id) {
        return { ok: false, error: 'Solo el anfitrión puede expulsar' };
      }
      const target = room.players.find((p) => p.id === body.targetPlayerId);
      if (!target || target.id === me.id) return { ok: false, error: 'Objetivo inválido' };
      room.kickedTokens.push(target.sessionToken);

      if (!room.gameState || room.gameState.phase === 'GAME_OVER') {
        room.players = room.players.filter((p) => p.id !== target.id);
      } else {
        target.lastSeenAt = 0;
        const gp = room.gameState.players.find((p) => p.id === target.id);
        if (gp) gp.connected = false;
        if (room.gameState.players[room.gameState.activePlayerIndex]?.id === target.id) {
          room.gameState = applyAction(room.gameState, {
            type: 'FORCE_SKIP_TURN',
            actorId: me.id,
          });
          room.spellWindowEndsAt = null;
        }
      }

      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'accuse_drunk': {
      if (!room.gameState) return { ok: false, error: 'No hay partida activa' };
      if (room.activeVote) return { ok: false, error: 'Ya hay una votación en curso' };
      const targetId = String(body.targetPlayerId ?? '');
      if (!targetId || targetId === me.id) {
        return { ok: false, error: 'No puedes acusarte a ti mismo' };
      }
      const check = validateAction(room.gameState, {
        type: 'PENALIZE_DRUNK',
        targetPlayerId: targetId,
      });
      if (!check.valid) return { ok: false, error: check.reason };
      const target = room.gameState.players.find((p) => p.id === targetId);
      if (!target?.activeDrunkCardId) {
        return { ok: false, error: 'El jugador no tiene carta Borracho activa' };
      }
      room.activeVote = {
        accuserId: me.id,
        targetPlayerId: target.id,
        drunkCardId: target.activeDrunkCardId,
        votes: room.variants.accusationMode === 'vote' ? { [me.id]: true } : {},
        endsAt: now + 15_000,
      };
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'cast_drunk_vote': {
      if (!room.activeVote || !room.gameState) {
        return { ok: false, error: 'No hay votación activa' };
      }
      const guilty = Boolean(body.guilty);
      const vote = room.activeVote;

      if (room.variants.accusationMode === 'host') {
        if (me.id !== room.hostId) {
          return { ok: false, error: 'Solo el anfitrión decide en modo árbitro' };
        }
        room.activeVote = null;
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
        room.version += 1;
        await store.set(roomCode, room);
        return buildStateReply(room, me.id, now);
      }

      if (me.id === vote.targetPlayerId) {
        return { ok: false, error: 'El acusado no puede votar' };
      }
      vote.votes[me.id] = guilty;
      const eligible = room.players.filter(
        (p) => p.id !== vote.targetPlayerId && now - p.lastSeenAt < HEARTBEAT_TIMEOUT_MS
      );
      if (eligible.every((p) => p.id in vote.votes)) {
        const vals = Object.values(vote.votes);
        const yes = vals.filter(Boolean).length;
        const no = vals.length - yes;
        room.activeVote = null;
        if (yes > no) {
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
      }
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'chat_message': {
      const text = String(body.text ?? '').trim().slice(0, 240);
      if (!text) return { ok: false, error: 'Mensaje vacío' };
      if (room.gameState) {
        const gp = room.gameState.players.find((p) => p.id === me.id);
        if (gp?.silencedUntilNextTurn) {
          return { ok: false, error: '¡Witchsky te dejó mudo hasta tu próximo turno!' };
        }
      }
      room.chat.push({
        id: randomId('msg'),
        playerId: me.id,
        playerName: me.name,
        color: me.color,
        text,
        timestamp: now,
      });
      if (room.chat.length > 100) room.chat.shift();
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    case 'quick_reaction': {
      const emoji = String(body.emoji ?? '').slice(0, 8);
      if (!emoji) return { ok: false, error: 'Reacción inválida' };
      room.reactions.push({
        id: randomId('rx'),
        playerId: me.id,
        playerName: me.name,
        emoji,
        timestamp: now,
      });
      room.version += 1;
      await store.set(roomCode, room);
      return buildStateReply(room, me.id, now);
    }

    default:
      return { ok: false, error: `Comando desconocido: ${command}` };
  }
}

// Keep unused import guard clean
void getEnemyById;
