import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ApiResponse,
  CharacterAppearance,
  GameVariants,
  PlayerColor,
  ProjectedGameState,
} from '@dnd/shared';
import { soundEngine } from '../audio/soundEngine.js';
import type { PublicRoomSnapshot, QuickReactionEvent } from '../types/socket.js';

const API_URL =
  import.meta.env.VITE_API_URL ??
  (import.meta.env.VITE_SERVER_URL
    ? `${import.meta.env.VITE_SERVER_URL.replace(/\/$/, '')}/.netlify/functions/api`
    : '/.netlify/functions/api');

const SESSION_KEY = 'dnd_session';

interface SavedSession {
  roomCode: string;
  playerId: string;
  sessionToken: string;
}

export function useTavernSocket() {
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<PublicRoomSnapshot | null>(null);
  const [gameState, setGameState] = useState<ProjectedGameState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reactions, setReactions] = useState<QuickReactionEvent[]>([]);

  const sessionRef = useRef<SavedSession | null>(null);
  const versionRef = useRef<number | undefined>(undefined);
  const lastEventIdRef = useRef<string | null>(null);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());

  const applyApiPayload = useCallback((res: ApiResponse) => {
    if (res.kicked) {
      sessionStorage.removeItem(SESSION_KEY);
      sessionRef.current = null;
      versionRef.current = undefined;
      setRoom(null);
      setGameState(null);
      setPlayerId(null);
      setErrorMsg(res.error ?? 'Has sido expulsado de la sala');
      return;
    }

    if (res.unchanged) return;
    if (typeof res.version === 'number') {
      versionRef.current = res.version;
    }
    if (res.room) {
      setRoom(res.room as PublicRoomSnapshot);
    }
    if ('gameState' in res) {
      const nextState = res.gameState ?? null;
      setGameState(nextState);
      if (nextState) {
        const prevIdx = lastEventIdRef.current
          ? nextState.events.findIndex((e) => e.id === lastEventIdRef.current)
          : -1;
        const freshEvents =
          lastEventIdRef.current === null
            ? []
            : prevIdx === -1
              ? nextState.events.slice(-4)
              : nextState.events.slice(prevIdx + 1);
        const lastEv = nextState.events[nextState.events.length - 1];
        if (lastEv) lastEventIdRef.current = lastEv.id;

        const defeatedEv = freshEvents.find(
          (e) => e.type === 'BOSS_DEFEATED' || e.type === 'ENEMY_DEFEATED'
        );
        if (defeatedEv) {
          soundEngine.playMonsterDeath(
            String(defeatedEv.params?.cardId ?? ''),
            defeatedEv.type === 'BOSS_DEFEATED'
          );
        } else if (freshEvents.some((e) => e.type === 'GAME_ENDED')) {
          soundEngine.playVictory();
        } else if (freshEvents.some((e) => e.type === 'DAMAGE_DEALT')) {
          soundEngine.playDamage();
        } else if (freshEvents.some((e) => e.type === 'SPELL_PLAYED')) {
          soundEngine.playSpell();
        } else if (freshEvents.some((e) => e.type === 'ATTACK_DECLARED')) {
          soundEngine.playAttack();
        } else if (freshEvents.some((e) => e.type === 'SPELL_DRAWN')) {
          soundEngine.playDraw();
        }
      }
    }
    if (res.reactions && res.reactions.length > 0) {
      const fresh: QuickReactionEvent[] = [];
      for (const rx of res.reactions) {
        if (!seenReactionIdsRef.current.has(rx.id)) {
          seenReactionIdsRef.current.add(rx.id);
          fresh.push(rx);
        }
      }
      if (fresh.length > 0) {
        setReactions((prev) => [...prev, ...fresh]);
        setTimeout(() => {
          const ids = new Set(fresh.map((f) => f.id));
          setReactions((prev) => prev.filter((r) => !ids.has(r.id)));
        }, 2600);
      }
    }
  }, []);

  const postCommand = useCallback(
    async (
      command: string,
      payload: Record<string, unknown> = {},
      silentError = false
    ): Promise<ApiResponse> => {
      try {
        const session = sessionRef.current;
        const body: Record<string, unknown> = {
          command,
          ...(session
            ? { roomCode: session.roomCode, sessionToken: session.sessionToken }
            : {}),
          ...payload,
        };
        const resp = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = (await resp.json()) as ApiResponse;
        setConnected(true);
        if (!data.ok) {
          if (data.kicked) {
            applyApiPayload(data);
          } else if (!silentError && data.error) {
            setErrorMsg(data.error);
          }
          return data;
        }
        applyApiPayload(data);
        return data;
      } catch {
        setConnected(false);
        if (!silentError) {
          setErrorMsg('No se pudo conectar con el servidor de la sala.');
        }
        return { ok: false, error: 'Error de red' };
      }
    },
    [applyApiPayload]
  );

  // Initial health check + automatic session reconnection
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const r = await fetch(API_URL, { method: 'GET' });
        if (active && r.ok) setConnected(true);
      } catch {
        if (active) setConnected(false);
      }

      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw || !active) return;
      try {
        const saved = JSON.parse(raw) as SavedSession;
        sessionRef.current = saved;
        const res = await postCommand(
          'reconnect_session',
          { roomCode: saved.roomCode, sessionToken: saved.sessionToken },
          true
        );
        if (active && res.ok && res.playerId) {
          setPlayerId(res.playerId);
        } else {
          sessionStorage.removeItem(SESSION_KEY);
          sessionRef.current = null;
        }
      } catch {
        sessionStorage.removeItem(SESSION_KEY);
        sessionRef.current = null;
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [postCommand]);

  // Smart polling loop while in a room (faster during Spell Window / Vote, pauses when tab hidden)
  const fastPoll =
    gameState?.phase === 'SPELL_WINDOW' || Boolean(room?.activeVote);

  useEffect(() => {
    if (!room || !sessionRef.current) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const intervalMs = fastPoll ? 650 : 1000;

    const tick = async () => {
      if (cancelled || !sessionRef.current) return;
      if (!document.hidden) {
        await postCommand(
          'poll_state',
          { sinceVersion: versionRef.current },
          true
        );
      }
      if (!cancelled) {
        timer = setTimeout(tick, intervalMs);
      }
    };

    timer = setTimeout(tick, intervalMs);

    const onVisible = () => {
      if (!document.hidden && sessionRef.current) {
        void postCommand('poll_state', { sinceVersion: versionRef.current }, true);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [room?.code, fastPoll, postCommand]);

  const createRoom = useCallback(
    async (
      playerName: string,
      color: PlayerColor,
      appearance?: CharacterAppearance,
      initialPhotoDataUrl?: string | null
    ) => {
      sessionRef.current = null;
      versionRef.current = undefined;
      const res = await postCommand('create_room', { playerName, color, appearance });
      if (res.ok && res.roomCode && res.playerId && res.sessionToken) {
        const saved: SavedSession = {
          roomCode: res.roomCode,
          playerId: res.playerId,
          sessionToken: res.sessionToken,
        };
        sessionRef.current = saved;
        setPlayerId(res.playerId);
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(saved));
        if (initialPhotoDataUrl) {
          await postCommand('upload_face_photo', { dataUrl: initialPhotoDataUrl });
        }
      }
      return res;
    },
    [postCommand]
  );

  const joinRoom = useCallback(
    async (
      roomCode: string,
      playerName: string,
      color: PlayerColor,
      appearance?: CharacterAppearance,
      initialPhotoDataUrl?: string | null
    ) => {
      sessionRef.current = null;
      versionRef.current = undefined;
      const res = await postCommand('join_room', {
        roomCode,
        playerName,
        color,
        appearance,
      });
      if (res.ok && res.roomCode && res.playerId && res.sessionToken) {
        const saved: SavedSession = {
          roomCode: res.roomCode,
          playerId: res.playerId,
          sessionToken: res.sessionToken,
        };
        sessionRef.current = saved;
        setPlayerId(res.playerId);
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(saved));
        if (initialPhotoDataUrl) {
          await postCommand('upload_face_photo', { dataUrl: initialPhotoDataUrl });
        }
      }
      return res;
    },
    [postCommand]
  );

  const leaveRoom = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    sessionRef.current = null;
    versionRef.current = undefined;
    setRoom(null);
    setGameState(null);
    setPlayerId(null);
  }, []);

  const updateVariants = useCallback(
    (variants: Partial<GameVariants>) => postCommand('update_variants', { variants }),
    [postCommand]
  );

  const updateColor = useCallback(
    (color: PlayerColor) => postCommand('update_player_color', { color }),
    [postCommand]
  );

  const updateCharacter = useCallback(
    (appearance: CharacterAppearance) =>
      postCommand('update_character', { appearance }),
    [postCommand]
  );

  const uploadFacePhoto = useCallback(
    (dataUrl: string | null) => postCommand('upload_face_photo', { dataUrl }),
    [postCommand]
  );

  const hostHidePhoto = useCallback(
    (targetPlayerId: string, hidden: boolean) =>
      postCommand('host_hide_photo', { targetPlayerId, hidden }),
    [postCommand]
  );

  const startGame = useCallback(() => postCommand('start_game'), [postCommand]);

  const sendAction = useCallback(
    (action: Record<string, unknown>) => postCommand('game_action', { action }),
    [postCommand]
  );

  const hostSkipTurn = useCallback(() => postCommand('host_skip_turn'), [postCommand]);

  const hostKickPlayer = useCallback(
    (targetPlayerId: string) => postCommand('host_kick_player', { targetPlayerId }),
    [postCommand]
  );

  const accuseDrunk = useCallback(
    (targetPlayerId: string) => postCommand('accuse_drunk', { targetPlayerId }),
    [postCommand]
  );

  const castDrunkVote = useCallback(
    (guilty: boolean) => postCommand('cast_drunk_vote', { guilty }),
    [postCommand]
  );

  const sendChat = useCallback(
    (text: string) => postCommand('chat_message', { text }),
    [postCommand]
  );

  const sendReaction = useCallback(
    (emoji: string) => {
      void postCommand('quick_reaction', { emoji }, true);
    },
    [postCommand]
  );

  return {
    connected,
    room,
    gameState,
    playerId,
    errorMsg,
    clearError: () => setErrorMsg(null),
    reactions,
    createRoom,
    joinRoom,
    leaveRoom,
    updateVariants,
    updateColor,
    updateCharacter,
    uploadFacePhoto,
    hostHidePhoto,
    startGame,
    sendAction,
    hostSkipTurn,
    hostKickPlayer,
    accuseDrunk,
    castDrunkVote,
    sendChat,
    sendReaction,
  };
}
