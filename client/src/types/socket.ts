import type {
  CharacterAppearance,
  GameVariants,
  PlayerColor,
  SceneTheme,
} from '@dnd/shared';

export interface LobbyPlayerSummary {
  id: string;
  name: string;
  color: PlayerColor;
  appearance: CharacterAppearance;
  facePhotoDataUrl: string | null;
  facePhotoHiddenByHost: boolean;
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
  votes: Record<string, boolean>;
  endsAt: number;
}

export interface PublicRoomSnapshot {
  code: string;
  hostId: string;
  players: LobbyPlayerSummary[];
  variants: GameVariants;
  activeSceneTheme: SceneTheme;
  started: boolean;
  spellWindowEndsAt: number | null;
  activeVote: DrunkVoteState | null;
  chat: ChatMessage[];
}

export interface QuickReactionEvent {
  id: string;
  playerId: string;
  playerName: string;
  emoji: string;
}

export const PLAYER_TOKEN_META: Record<
  PlayerColor,
  { label: string; hex: string; textHex: string; shape: string }
> = {
  crimson: {
    label: 'Rojo',
    hex: '#8E2A22',
    textHex: '#F9EFE0',
    shape: '◆',
  },
  emerald: {
    label: 'Verde',
    hex: '#3F5B3A',
    textHex: '#F9EFE0',
    shape: '▲',
  },
  cobalt: {
    label: 'Azul',
    hex: '#2F4A63',
    textHex: '#F9EFE0',
    shape: '●',
  },
  amber: {
    label: 'Amarillo',
    hex: '#B0852F',
    textHex: '#2A1E14',
    shape: '★',
  },
  violet: {
    label: 'Violeta',
    hex: '#5B3E6B',
    textHex: '#F9EFE0',
    shape: '■',
  },
  teal: {
    label: 'Naranja',
    hex: '#A85224',
    textHex: '#F9EFE0',
    shape: '✦',
  },
};
