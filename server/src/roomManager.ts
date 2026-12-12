import { randomBytes } from 'node:crypto';
import {
  DEFAULT_VARIANTS,
  type CharacterAppearance,
  type GameState,
  type GameVariants,
  type PlayerColor,
  type SceneTheme,
} from '@dnd/shared';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // 23 unambiguous uppercase letters
const AVAILABLE_COLORS: PlayerColor[] = [
  'amber',
  'crimson',
  'emerald',
  'cobalt',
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

export function createDefaultAppearance(seatIndex: number): CharacterAppearance {
  return {
    body: DEFAULT_BODIES[seatIndex % DEFAULT_BODIES.length],
    outfit: DEFAULT_OUTFITS[seatIndex % DEFAULT_OUTFITS.length],
    palette: DEFAULT_PALETTES[seatIndex % DEFAULT_PALETTES.length],
    extra: seatIndex % 2 === 0 ? 'ninguno' : 'sombrero',
    handItem: DEFAULT_HANDS[seatIndex % DEFAULT_HANDS.length],
    expression: 'alegre',
  };
}

export interface LobbyPlayer {
  id: string;
  name: string;
  color: PlayerColor;
  appearance: CharacterAppearance;
  facePhotoDataUrl: string | null;
  facePhotoHiddenByHost: boolean;
  sessionToken: string;
  socketId: string | null;
  connected: boolean;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  color: PlayerColor;
  text: string;
  timestamp: number;
}

export interface DrunkVoteState {
  accuserId: string;
  targetPlayerId: string;
  drunkCardId: string;
  votes: Record<string, boolean>; // voterId -> guilty
  endsAt: number;
}

export interface Room {
  code: string;
  hostId: string;
  players: LobbyPlayer[];
  variants: GameVariants;
  activeSceneTheme: SceneTheme;
  gameState: GameState | null;
  chat: ChatMessage[];
  activeVote: DrunkVoteState | null;
  spellWindowTimer: ReturnType<typeof setTimeout> | null;
  spellWindowEndsAt: number | null;
  voteTimer: ReturnType<typeof setTimeout> | null;
  lastActivityAt: number;
}

export interface PublicRoomSnapshot {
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
  activeVote: DrunkVoteState | null;
  chat: ChatMessage[];
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private ttlMs: number;
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor(ttlMs = 2 * 60 * 60 * 1000) {
    this.ttlMs = ttlMs;
  }

  startCleanupLoop(): void {
    if (this.cleanupInterval) return;
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpired();
    }, 60_000);
    this.cleanupInterval.unref?.();
  }

  stopCleanupLoop(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
    }
    this.rooms.clear();
  }

  cleanupExpired(now = Date.now()): void {
    for (const [code, room] of this.rooms.entries()) {
      const limit =
        room.gameState?.phase === 'GAME_OVER' ? Math.min(this.ttlMs, 30 * 60 * 1000) : this.ttlMs;
      if (now - room.lastActivityAt > limit) {
        this.clearRoomTimers(room);
        this.rooms.delete(code);
      }
    }
  }

  clearRoomTimers(room: Room): void {
    if (room.spellWindowTimer) {
      clearTimeout(room.spellWindowTimer);
      room.spellWindowTimer = null;
    }
    if (room.voteTimer) {
      clearTimeout(room.voteTimer);
      room.voteTimer = null;
    }
    room.spellWindowEndsAt = null;
  }

  generateRoomCode(length = 4): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < length; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return this.generateRoomCode(length + 1);
  }

  createRoom(
    playerName: string,
    preferredColor: PlayerColor | undefined,
    socketId: string,
    appearance?: CharacterAppearance
  ): { room: Room; player: LobbyPlayer } {
    const code = this.generateRoomCode(4);
    const player: LobbyPlayer = {
      id: `pl_${randomBytes(6).toString('hex')}`,
      name: playerName.trim(),
      color: preferredColor ?? AVAILABLE_COLORS[0],
      appearance: appearance ?? createDefaultAppearance(0),
      facePhotoDataUrl: null,
      facePhotoHiddenByHost: false,
      sessionToken: randomBytes(16).toString('hex'),
      socketId,
      connected: true,
    };

    const room: Room = {
      code,
      hostId: player.id,
      players: [player],
      variants: structuredClone(DEFAULT_VARIANTS),
      activeSceneTheme: 'bosque',
      gameState: null,
      chat: [],
      activeVote: null,
      spellWindowTimer: null,
      spellWindowEndsAt: null,
      voteTimer: null,
      lastActivityAt: Date.now(),
    };

    this.rooms.set(code, room);
    return { room, player };
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code.trim().toUpperCase());
  }

  joinRoom(
    code: string,
    playerName: string,
    preferredColor: PlayerColor | undefined,
    socketId: string,
    sessionToken?: string,
    appearance?: CharacterAppearance
  ): { ok: true; room: Room; player: LobbyPlayer; reconnected: boolean } | { ok: false; error: string } {
    const room = this.getRoom(code);
    if (!room) return { ok: false, error: 'Sala no encontrada' };

    room.lastActivityAt = Date.now();

    // Check session reconnect
    if (sessionToken) {
      const existing = room.players.find((p) => p.sessionToken === sessionToken);
      if (existing) {
        existing.socketId = socketId;
        existing.connected = true;
        if (room.gameState) {
          const gp = room.gameState.players.find((p) => p.id === existing.id);
          if (gp) gp.connected = true;
        }
        return { ok: true, room, player: existing, reconnected: true };
      }
    }

    if (room.gameState && room.gameState.phase !== 'GAME_OVER') {
      return { ok: false, error: 'La partida ya ha comenzado' };
    }
    if (room.players.length >= 6) {
      return { ok: false, error: 'La sala está llena (máx. 6 jugadores)' };
    }

    const usedColors = new Set(room.players.map((p) => p.color));
    const chosenColor =
      preferredColor && !usedColors.has(preferredColor)
        ? preferredColor
        : AVAILABLE_COLORS.find((c) => !usedColors.has(c)) ?? AVAILABLE_COLORS[0];

    const player: LobbyPlayer = {
      id: `pl_${randomBytes(6).toString('hex')}`,
      name: playerName.trim(),
      color: chosenColor,
      appearance: appearance ?? createDefaultAppearance(room.players.length),
      facePhotoDataUrl: null,
      facePhotoHiddenByHost: false,
      sessionToken: randomBytes(16).toString('hex'),
      socketId,
      connected: true,
    };

    room.players.push(player);
    return { ok: true, room, player, reconnected: false };
  }

  reconnectByToken(
    code: string,
    sessionToken: string,
    socketId: string
  ): { ok: true; room: Room; player: LobbyPlayer } | { ok: false; error: string } {
    const room = this.getRoom(code);
    if (!room) return { ok: false, error: 'Sala no encontrada' };
    const existing = room.players.find((p) => p.sessionToken === sessionToken);
    if (!existing) return { ok: false, error: 'Sesión no válida para esta sala' };

    existing.socketId = socketId;
    existing.connected = true;
    if (room.gameState) {
      const gp = room.gameState.players.find((p) => p.id === existing.id);
      if (gp) gp.connected = true;
    }
    room.lastActivityAt = Date.now();
    return { ok: true, room, player: existing };
  }

  markDisconnected(socketId: string): { room: Room; player: LobbyPlayer } | null {
    for (const room of this.rooms.values()) {
      const player = room.players.find((p) => p.socketId === socketId);
      if (player) {
        player.socketId = null;
        player.connected = false;
        if (room.gameState) {
          const gp = room.gameState.players.find((p) => p.id === player.id);
          if (gp) gp.connected = false;
        }
        return { room, player };
      }
    }
    return null;
  }

  toPublicSnapshot(room: Room): PublicRoomSnapshot {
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
        connected: p.connected,
      })),
      variants: room.variants,
      activeSceneTheme: room.activeSceneTheme,
      started: room.gameState !== null,
      spellWindowEndsAt: room.spellWindowEndsAt,
      activeVote: room.activeVote,
      chat: room.chat.slice(-50),
    };
  }
}
