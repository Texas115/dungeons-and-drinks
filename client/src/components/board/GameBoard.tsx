import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronUp, Copy, Menu, Pin, ScrollText, Smartphone, X } from 'lucide-react';
import {
  getAttackBlockReason,
  getDrunkById,
  getEnemyById,
  getSpellById,
  isEnemyImmuneToSpells,
  type CharacterAppearance,
  type DungeonEnemy,
  type GameState,
  type ProjectedGameState,
  type SpellCardDef,
} from '@dnd/shared';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/I18nContext.js';
import { Criatura } from '../../scene/Criatura.js';
import {
  DefeatEffectLayer,
  type DefeatAnimationEvent,
} from '../../scene/DefeatEffectLayer.js';
import { EscenaFondo, SCENE_LIGHT_TINT } from '../../scene/EscenaFondo.js';
import { GuiaPanel } from '../../scene/GuiaPanel.js';
import { PersonajeJugador } from '../../scene/PersonajeJugador.js';
import {
  SpellAnnouncementOverlay,
  type SpellAnnouncement,
} from '../../scene/SpellAnnouncementOverlay.js';
import type { Ps1PostSettings, Ps1Resolution } from '../../scene3d/ps1PostProcess.js';
import { TableScene3D } from '../../scene3d/TableScene3D.js';
import type { PublicRoomSnapshot, QuickReactionEvent } from '../../types/socket.js';
import { Boton } from '../../ui/Boton.js';
import { CartaEnemigo } from '../../ui/CartaEnemigo.js';
import { CartaHechizo } from '../../ui/CartaHechizo.js';
import { FranjaTurno } from '../../ui/FranjaTurno.js';
import { Modal } from '../../ui/Modal.js';
import { Toast, type ToastNotice } from '../../ui/Toast.js';
import { GameOverModal } from '../modals/GameOverModal.js';
import { DiarioPanel } from './DiarioPanel.js';

interface GameBoardProps {
  room: PublicRoomSnapshot;
  gameState: ProjectedGameState;
  playerId: string;
  reactions: QuickReactionEvent[];
  onAction: (action: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
  onStartRematch: () => Promise<unknown>;
  onHostSkipTurn: () => Promise<unknown>;
  onHostKick: (targetPlayerId: string) => Promise<unknown>;
  onHostHidePhoto: (targetPlayerId: string, hidden: boolean) => Promise<unknown>;
  onUpdateCharacter: (appearance: CharacterAppearance) => Promise<unknown>;
  onAccuseDrunk: (targetPlayerId: string) => Promise<unknown>;
  onVoteDrunk: (guilty: boolean) => Promise<unknown>;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: string) => void;
  onLeaveRoom: () => void;
  onOpenRules: () => void;
}

const FALLBACK_APPEARANCE: CharacterAppearance = {
  body: 'humano',
  outfit: 'guerrero',
  palette: 'carmesi',
  extra: 'ninguno',
  handItem: 'espada',
  expression: 'alegre',
};

export function GameBoard({
  room,
  gameState,
  playerId,
  reactions,
  onAction,
  onStartRematch,
  onHostSkipTurn,
  onHostKick,
  onHostHidePhoto,
  onUpdateCharacter,
  onAccuseDrunk,
  onVoteDrunk,
  onSendChat,
  onSendReaction,
  onLeaveRoom,
  onOpenRules,
}: GameBoardProps) {
  const { lang, setLang, cardName, cardText } = useI18n();
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [skipAnimations, setSkipAnimations] = useState(false);
  const [performanceMode, setPerformanceMode] = useState(
    () => localStorage.getItem('dnd_perf_mode') === '1'
  );
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(
    () => (localStorage.getItem('dnd_view_mode') === '2d' ? '2d' : '3d')
  );
  const [ps1Resolution, setPs1Resolution] = useState<Ps1Resolution>(
    () => (localStorage.getItem('dnd_ps1_res') as Ps1Resolution) || '360p'
  );
  const [crtPreset, setCrtPreset] = useState<'high' | 'med' | 'low'>(
    () => (localStorage.getItem('dnd_crt_preset') as 'high' | 'med' | 'low') || 'med'
  );
  const [clarityMode, setClarityMode] = useState(
    () => localStorage.getItem('dnd_clarity') === '1'
  );
  const [cameraSway, setCameraSway] = useState(
    () => localStorage.getItem('dnd_cam_sway') !== '0'
  );
  const [disablePhotos, setDisablePhotos] = useState(
    () => localStorage.getItem('dnd_disable_photos') === '1'
  );
  const [sfxVol, setSfxVol] = useState(() => soundEngine.getSfxVolume());
  const [ambVol, setAmbVol] = useState(() => soundEngine.getAmbienceVolume());
  const [focusedRivalId, setFocusedRivalId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmMenuAction, setConfirmMenuAction] = useState<'skip' | 'leave' | null>(null);
  const [copied, setCopied] = useState(false);

  // Pinnable Guide panel (persisted in localStorage, shortcut G)
  const [guidePinned, setGuidePinned] = useState(
    () => localStorage.getItem('dnd_guide_pinned') === '1'
  );
  const [guideOpen, setGuideOpen] = useState(
    () =>
      localStorage.getItem('dnd_guide_pinned') === '1' &&
      (typeof window === 'undefined' || window.innerWidth >= 1280)
  );

  // Collapsible Diario panel
  const [diarioOpen, setDiarioOpen] = useState(false);

  // Battle interaction state
  const [stagedEnemyId, setStagedEnemyId] = useState<string | null>(null);
  const [inspectedEnemy, setInspectedEnemy] = useState<DungeonEnemy | null>(null);
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [pendingSpellTarget, setPendingSpellTarget] = useState<SpellCardDef | null>(null);
  const [locallyHiddenPhotos, setLocallyHiddenPhotos] = useState<Record<string, boolean>>({});
  const [dismissPortraitHint, setDismissPortraitHint] = useState(false);

  // Combat & dramatic animation states
  const [bossDramatic, setBossDramatic] = useState(false);
  const [screenShake, setScreenShake] = useState(false);
  const [spellAnnouncement, setSpellAnnouncement] = useState<SpellAnnouncement | null>(null);
  const [defeatAnim, setDefeatAnim] = useState<DefeatAnimationEvent | null>(null);
  const [scoredBanner, setScoredBanner] = useState<{ playerId: string; stars: number } | null>(null);
  const [attackingPlayerId, setAttackingPlayerId] = useState<string | null>(null);
  const [chatBubbles, setChatBubbles] = useState<Record<string, string>>({});
  const [handExpandedManually, setHandExpandedManually] = useState(false);
  const [handCollapsedManually, setHandCollapsedManually] = useState(false);
  const autoPassSentRef = useRef<string | null>(null);

  // Ephemeral parchment toast for DRINK_PROMPT and post-setup DRUNK_DRAWN
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const lastProcessedEventId = useRef<string | null>(
    gameState.events[gameState.events.length - 1]?.id ?? null
  );
  const lastChatIdRef = useRef<string | null>(room.chat[room.chat.length - 1]?.id ?? null);
  const [now, setNow] = useState(() => Date.now());

  // Keyboard shortcut 'G' for Guía
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setGuideOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (gameState.phase !== 'SPELL_WINDOW' && !room.activeVote) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [gameState.phase, room.activeVote]);

  useEffect(() => {
    setStagedEnemyId(null);
    setSelectedHandIdx(null);
  }, [gameState.phase, gameState.turnNumber, gameState.activePlayerIndex]);

  // Brief 4-second chat bubbles over characters' heads
  useEffect(() => {
    const latest = room.chat[room.chat.length - 1];
    if (!latest || latest.id === lastChatIdRef.current) return;
    lastChatIdRef.current = latest.id;
    setChatBubbles((prev) => ({ ...prev, [latest.playerId]: latest.text }));
    const timer = setTimeout(() => {
      setChatBubbles((prev) => {
        if (prev[latest.playerId] !== latest.text) return prev;
        const copy = { ...prev };
        delete copy[latest.playerId];
        return copy;
      });
    }, 4000);
    return () => clearTimeout(timer);
  }, [room.chat]);

  // React to ALL newly arrived game events (so multi-event turn resolutions never miss defeat/spell/drink!)
  useEffect(() => {
    const prevIdx = lastProcessedEventId.current
      ? gameState.events.findIndex((e) => e.id === lastProcessedEventId.current)
      : -1;
    const freshEvents =
      prevIdx === -1
        ? gameState.events.slice(-4)
        : gameState.events.slice(prevIdx + 1);
    const tail = gameState.events[gameState.events.length - 1];
    if (!tail || freshEvents.length === 0) return;
    lastProcessedEventId.current = tail.id;

    for (const ev of freshEvents) {
      if (ev.type === 'SPELL_PLAYED' && ev.params?.cardId) {
        setSpellAnnouncement({
          id: ev.id,
          playerName: String(ev.params.player ?? 'Un jugador'),
          cardId: String(ev.params.cardId),
        });
      }

      if (ev.type === 'ENEMY_DEFEATED' || ev.type === 'BOSS_DEFEATED') {
        const killerId = ev.actorId ?? '';
        const killerIdx = Math.max(
          0,
          gameState.players.findIndex((p) => p.id === killerId)
        );
        const stars = Number(ev.params?.stars ?? 1);
        const enemyName = String(ev.params?.boss ?? ev.params?.enemy ?? 'Enemigo');
        const killerName = String(ev.params?.player ?? '');

        setDefeatAnim({
          id: ev.id,
          enemyName,
          isBoss: ev.type === 'BOSS_DEFEATED',
          stars,
          killerId,
          killerName,
          killerSlotIndex: killerIdx,
          totalPlayers: gameState.players.length,
        });
        setTimeout(() => {
          setDefeatAnim((curr) => (curr?.id === ev.id ? null : curr));
        }, 1600);

        if (killerId && stars > 0) {
          setTimeout(() => {
            setScoredBanner({ playerId: killerId, stars });
            setTimeout(() => {
              setScoredBanner((curr) => (curr?.playerId === killerId ? null : curr));
            }, 1500);
          }, 700);
        }
      }

      if (!skipAnimations && !performanceMode) {
        if (ev.type === 'ENEMY_REVEALED' && ev.params?.isBoss === 1) {
          setBossDramatic(true);
          setTimeout(() => setBossDramatic(false), 2000);
        } else if (ev.type === 'DAMAGE_DEALT') {
          setScreenShake(true);
          if (ev.actorId) setAttackingPlayerId(ev.actorId);
          setTimeout(() => {
            setScreenShake(false);
            setAttackingPlayerId(null);
          }, 420);
        }
      }

      if (ev.type === 'DRINK_PROMPT' && ev.drinkPrompt) {
        const summary = ev.drinkPrompt.items
          .map((it) => `${it.sips} sorbo(s) de ${it.drinkName}`)
          .join(' + ');
        setToast({
          id: ev.id,
          title: `Modo Bebida · ${ev.drinkPrompt.playerName}`,
          body: `Bebe ${summary} (daño a ${ev.drinkPrompt.enemyName}).`,
          tone: 'drink',
          actionLabel: 'Hecho',
        });
      } else if (ev.type === 'DRUNK_DRAWN' && ev.params?.cardId) {
        const drunk = getDrunkById(String(ev.params.cardId));
        setToast({
          id: ev.id,
          title: `Nueva carta Borracho · ${ev.params.player}`,
          body: `«${cardText(drunk)}»`,
          tone: 'info',
        });
      }
    }
  }, [gameState.events, gameState.players, skipAnimations, performanceMode, cardText]);

  useEffect(() => {
    if (!toast || toast.tone === 'drink') return;
    const timer = setTimeout(() => setToast(null), 4800);
    return () => clearTimeout(timer);
  }, [toast]);

  // Auto-dismiss spell announcement after 3.8 seconds
  useEffect(() => {
    if (!spellAnnouncement) return;
    const timer = setTimeout(() => setSpellAnnouncement(null), 3800);
    return () => clearTimeout(timer);
  }, [spellAnnouncement]);

  const activePlayer = gameState.players[gameState.activePlayerIndex];
  const me = gameState.players.find((p) => p.id === playerId)!;
  const isMyTurn = activePlayer?.id === playerId;
  const isHost = room.hostId === playerId;
  const bossPresent = gameState.dungeon.some((d) => getEnemyById(d.cardId).type === 'boss');
  const sceneTheme = room.activeSceneTheme ?? 'bosque';

  const stateForBlockCheck: GameState = useMemo(
    () => ({
      ...gameState,
      players: gameState.players.map((p) => ({
        ...p,
        hand: [],
        failedDrunkCards: Array(p.failedDrunkCount).fill(''),
      })),
      monsterDeck: [],
      bossReserve: [],
      spellDeck: [],
      spellDiscard: [],
      drunkDeck: [],
      drunkDiscard: [],
      boxRemoved: [],
      damageMods: [],
      nextInstanceSeq: 0,
    }),
    [gameState]
  );

  const dungeonBlockReasons = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const slot of gameState.dungeon) {
      if (isMyTurn && gameState.phase === 'ATTACK_TARGET' && gameState.attacksRemaining <= 0) {
        map.set(slot.instanceId, 'Visión borrosa te impide atacar este turno');
      } else {
        map.set(slot.instanceId, getAttackBlockReason(stateForBlockCheck, playerId, slot));
      }
    }
    return map;
  }, [gameState.dungeon, gameState.phase, gameState.attacksRemaining, isMyTurn, playerId, stateForBlockCheck]);

  const hasAttackableTargets = useMemo(
    () =>
      gameState.attacksRemaining > 0 &&
      gameState.dungeon.some((d) => dungeonBlockReasons.get(d.instanceId) === null),
    [gameState.attacksRemaining, gameState.dungeon, dungeonBlockReasons]
  );

  const stagedEnemySlot = stagedEnemyId
    ? gameState.dungeon.find((d) => d.instanceId === stagedEnemyId) ?? null
    : null;
  const stagedEnemyName = stagedEnemySlot
    ? cardName(getEnemyById(stagedEnemySlot.cardId))
    : null;

  const spellTargetSlot = gameState.selectedTargetInstanceId
    ? gameState.dungeon.find((d) => d.instanceId === gameState.selectedTargetInstanceId) ?? null
    : null;
  const spellTargetEnemyName = spellTargetSlot
    ? cardName(getEnemyById(spellTargetSlot.cardId))
    : null;

  const spellSecondsLeft = room.spellWindowEndsAt
    ? Math.max(0, Math.ceil((room.spellWindowEndsAt - now) / 1000))
    : null;

  const voteSecondsLeft = room.activeVote
    ? Math.max(0, Math.ceil((room.activeVote.endsAt - now) / 1000))
    : null;

  const getSpellDisabledReason = (spell: SpellCardDef): string | undefined => {
    if (spell.speed === 'bonus') return 'Se puntúa al final de la partida';
    if (gameState.phase !== 'ATTACK_TARGET' && gameState.phase !== 'SPELL_WINDOW') {
      return 'No jugable en esta fase';
    }
    if (spell.speed === 'slow' && !isMyTurn) return 'Solo en tu turno';
    if (gameState.phase === 'ATTACK_TARGET' && !isMyTurn) {
      return 'Espera a la ventana de hechizos';
    }
    if (spell.targetType === 'stack_spell' && !gameState.spellStack.some((s) => !s.cancelled)) {
      return 'No hay hechizos en la pila';
    }
    if (
      spell.targetType === 'dungeon_monster' &&
      !gameState.dungeon.some((d) => getEnemyById(d.cardId).type === 'monster' && !isEnemyImmuneToSpells(d))
    ) {
      return 'No hay Monstruos elegibles';
    }
    if (
      spell.targetType === 'dungeon_enemy' &&
      !gameState.dungeon.some((d) => !isEnemyImmuneToSpells(d))
    ) {
      return 'No hay enemigos elegibles';
    }
    return undefined;
  };

  const myHand = me?.hand ?? [];
  const anyPlayableSpell = myHand.some((id) => !getSpellDisabledReason(getSpellById(id)));
  const selectedSpellCardId =
    selectedHandIdx !== null && selectedHandIdx < myHand.length
      ? myHand[selectedHandIdx]
      : null;
  const selectedSpellDef = selectedSpellCardId ? getSpellById(selectedSpellCardId) : null;

  const handlePlaySelectedSpell = async () => {
    if (!selectedSpellDef || getSpellDisabledReason(selectedSpellDef)) return;
    const cardId = selectedSpellDef.id;
    setSelectedHandIdx(null);
    if (selectedSpellDef.targetType === 'none') {
      await onAction({ type: 'PLAY_SPELL', cardId });
      return;
    }
    setPendingSpellTarget(selectedSpellDef);
  };

  const submitTargetedSpell = async (targetPayload: Record<string, string>) => {
    if (!pendingSpellTarget) return;
    const cardId = pendingSpellTarget.id;
    setPendingSpellTarget(null);
    await onAction({ type: 'PLAY_SPELL', cardId, ...targetPayload });
  };

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}?room=${room.code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleGuidePin = () => {
    const next = !guidePinned;
    setGuidePinned(next);
    localStorage.setItem('dnd_guide_pinned', next ? '1' : '0');
  };

  const togglePerformanceMode = () => {
    const next = !performanceMode;
    setPerformanceMode(next);
    localStorage.setItem('dnd_perf_mode', next ? '1' : '0');
  };

  const hasPassedWindow = gameState.spellWindowPassedBy.includes(playerId);

  // Auto-pass SPELL_WINDOW when player has ZERO playable spells (no wasted clicks!)
  useEffect(() => {
    if (gameState.phase !== 'SPELL_WINDOW') {
      autoPassSentRef.current = null;
      return;
    }
    const windowKey = `${gameState.turnNumber}_${gameState.selectedTargetInstanceId}_${gameState.spellStack.length}`;
    if (!anyPlayableSpell && !hasPassedWindow && autoPassSentRef.current !== windowKey) {
      autoPassSentRef.current = windowKey;
      const timer = setTimeout(() => {
        void onAction({ type: 'PASS_SPELL_WINDOW' });
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [
    gameState.phase,
    gameState.turnNumber,
    gameState.selectedTargetInstanceId,
    gameState.spellStack.length,
    anyPlayableSpell,
    hasPassedWindow,
    onAction,
  ]);

  // Reset manual hand expand/collapse automatically when turn/phase shifts
  useEffect(() => {
    setHandExpandedManually(false);
    setHandCollapsedManually(false);
  }, [gameState.phase, gameState.turnNumber, gameState.activePlayerIndex]);

  const showFullHand =
    selectedHandIdx !== null ||
    handExpandedManually ||
    (anyPlayableSpell && !handCollapsedManually);

  const playableHandIndices = useMemo(() => {
    const set = new Set<number>();
    myHand.forEach((cid, idx) => {
      if (!getSpellDisabledReason(getSpellById(cid))) {
        set.add(idx);
      }
    });
    return set;
  }, [myHand, gameState.phase, isMyTurn, gameState.dungeon, gameState.players]);

  const ps1PostSettings: Ps1PostSettings = useMemo(() => {
    const scale = crtPreset === 'low' ? 0.35 : crtPreset === 'med' ? 0.65 : 1.0;
    return {
      resolution: ps1Resolution,
      ditherStrength: 0.85 * scale,
      crtIntensity: 0.65 * scale,
      grainIntensity: 0.45 * scale,
      clarityMode,
    };
  }, [ps1Resolution, crtPreset, clarityMode]);

  // Start subterranean cellar ambience in 3D mode on first interaction
  useEffect(() => {
    if (viewMode !== '3d' || muted) {
      soundEngine.stopCellarAmbience();
      return;
    }
    const startOnGesture = () => {
      soundEngine.startCellarAmbience();
    };
    window.addEventListener('pointerdown', startOnGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', startOnGesture);
      soundEngine.stopCellarAmbience();
    };
  }, [viewMode, muted]);

  // Keyboard shortcut: Esc closes menu / clears focus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen((v) => !v);
        setFocusedRivalId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const is3D = viewMode === '3d';
  const focusedRival = focusedRivalId
    ? gameState.players.find((p) => p.id === focusedRivalId) ?? null
    : null;
  const canAccuseFocusedRival = Boolean(
    focusedRival &&
      focusedRival.id !== playerId &&
      !gameState.variants.seriousEurogamer &&
      !gameState.drunkAccusedThisTurn &&
      !room.activeVote &&
      focusedRival.activeDrunkCardId
  );

  return (
    <div
      className={[
        'h-dvh flex flex-col overflow-hidden',
        is3D ? 'bg-[#080605]' : 'bg-[#18120D]',
        performanceMode ? 'perf-mode' : '',
      ].join(' ')}
    >
      {/* 1. Thin Top Bar (40px in 3D CRT mode / 48px in 2D mode) */}
      <header
        className={
          is3D
            ? 'h-10 shrink-0 z-30 border-b-2 border-[#352a20] bg-[#0e0b09] px-3 flex items-center justify-between gap-2'
            : 'h-12 shrink-0 z-30 border-b border-[var(--mesa-borde)] bg-[#22160F] px-3 sm:px-4 flex items-center justify-between gap-2'
        }
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {is3D && (
            <span
              title="Conectado al sótano"
              className="w-2.5 h-2.5 bg-[#5BFF7A] border border-[#193d1f] shrink-0"
            />
          )}
          <span
            className={
              is3D
                ? 'font-pixel text-xs sm:text-sm text-[#e0d2b0] truncate uppercase'
                : 'font-titulo text-lg font-bold text-[var(--pergamino)] truncate'
            }
          >
            Dungeons &amp; Drinks
          </span>
          <span
            className={
              is3D
                ? 'font-crt text-lg tracking-widest text-[#84f293] tabular-nums'
                : 'font-titulo text-sm font-bold tracking-[0.14em] text-[var(--pergamino-2)] tabular-nums'
            }
          >
            {is3D ? `[${room.code}]` : room.code}
          </span>
          {is3D ? (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="crt-btn px-2 py-0.5 text-[10px] cursor-pointer"
            >
              {copied ? 'OK' : 'COPIAR'}
            </button>
          ) : (
            <Boton variante="fantasma" tamano="sm" onClick={handleCopyInvite}>
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">{copied ? 'Copiado' : 'Copiar'}</span>
            </Boton>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {is3D ? (
            <>
              <button
                type="button"
                onClick={() => setGuideOpen((v) => !v)}
                title="Guía rápida (tecla G)"
                className={`crt-btn px-2 py-1 text-[10px] cursor-pointer ${guideOpen ? 'crt-btn-green' : ''}`}
              >
                {guidePinned ? '[*] ' : '[G] '}GUÍA
              </button>
              <button
                type="button"
                onClick={() => setDiarioOpen((v) => !v)}
                className={`crt-btn px-2 py-1 text-[10px] cursor-pointer ${diarioOpen ? 'crt-btn-green' : ''}`}
              >
                DIARIO
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('2d');
                  localStorage.setItem('dnd_view_mode', '2d');
                }}
                title="Cambiar a modo 2D de emergencia"
                className="crt-btn px-2 py-1 text-[10px] cursor-pointer hidden sm:inline-block"
              >
                2D
              </button>
            </>
          ) : (
            <>
              <Boton
                variante={guideOpen ? 'laton' : 'fantasma'}
                tamano="sm"
                onClick={() => setGuideOpen((v) => !v)}
                title="Guía rápida (tecla G)"
              >
                {guidePinned ? <Pin className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
                <span>Guía</span>
              </Boton>

              <Boton
                variante={diarioOpen ? 'laton' : 'fantasma'}
                tamano="sm"
                onClick={() => setDiarioOpen((v) => !v)}
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Diario</span>
              </Boton>

              <Boton
                variante="laton"
                tamano="sm"
                onClick={() => {
                  setViewMode('3d');
                  localStorage.setItem('dnd_view_mode', '3d');
                }}
                title="Volver a la mesa 3D sobre el hombro"
              >
                <span>3D</span>
              </Boton>
            </>
          )}

          <div className="relative">
            {is3D ? (
              <button
                type="button"
                aria-expanded={menuOpen}
                onClick={() => {
                  setMenuOpen((v) => !v);
                  setConfirmMenuAction(null);
                }}
                className="crt-btn px-2 py-1 text-[10px] cursor-pointer"
              >
                [ESC] MENÚ
              </button>
            ) : (
              <Boton
                variante="fantasma"
                tamano="sm"
                aria-expanded={menuOpen}
                onClick={() => {
                  setMenuOpen((v) => !v);
                  setConfirmMenuAction(null);
                }}
              >
                <Menu className="w-4 h-4" />
                <span className="hidden sm:inline">Menú</span>
              </Boton>
            )}

            {menuOpen && (
              <div
                className={
                  is3D
                    ? 'crt-panel absolute right-0 top-10 z-50 w-72 p-2.5 space-y-2 text-xs font-mono'
                    : 'surface-pergamino absolute right-0 top-11 z-50 w-64 rounded-[6px] border-2 border-[var(--tinta)] p-2 shadow-[0_4px_0_rgba(0,0,0,0.45)] space-y-1 text-sm text-[var(--tinta)]'
                }
              >
                {is3D && (
                  <div className="border-b border-[#3a2f25] pb-2 space-y-1.5">
                    <div className="font-pixel text-[10px] text-[#84f293]">AJUSTES 3D / PS1</div>
                    <div className="flex items-center justify-between gap-2">
                      <span>RESOLUCIÓN</span>
                      <div className="flex gap-1">
                        {(['270p', '360p', '480p', '720p'] as Ps1Resolution[]).map((res) => (
                          <button
                            key={res}
                            type="button"
                            onClick={() => {
                              setPs1Resolution(res);
                              localStorage.setItem('dnd_ps1_res', res);
                            }}
                            className={`crt-btn px-1.5 py-0.5 text-[9px] cursor-pointer ${ps1Resolution === res ? 'crt-btn-green' : ''}`}
                          >
                            {res}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>CRT / DITHER</span>
                      <div className="flex gap-1">
                        {(['low', 'med', 'high'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => {
                              setCrtPreset(lvl);
                              localStorage.setItem('dnd_crt_preset', lvl);
                            }}
                            className={`crt-btn px-1.5 py-0.5 text-[9px] cursor-pointer ${crtPreset === lvl ? 'crt-btn-green' : ''}`}
                          >
                            {lvl === 'low' ? 'BAJO' : lvl === 'med' ? 'MED' : 'ALTO'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !clarityMode;
                        setClarityMode(next);
                        localStorage.setItem('dnd_clarity', next ? '1' : '0');
                      }}
                      className="w-full text-left px-2 py-1 hover:bg-[#221b15] cursor-pointer flex justify-between"
                    >
                      <span>MODO CLARIDAD</span>
                      <span className="text-[#84f293]">{clarityMode ? 'ON' : 'OFF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !cameraSway;
                        setCameraSway(next);
                        localStorage.setItem('dnd_cam_sway', next ? '1' : '0');
                      }}
                      className="w-full text-left px-2 py-1 hover:bg-[#221b15] cursor-pointer flex justify-between"
                    >
                      <span>BALANCEO CÁMARA</span>
                      <span className="text-[#84f293]">{cameraSway ? 'ON' : 'OFF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !disablePhotos;
                        setDisablePhotos(next);
                        localStorage.setItem('dnd_disable_photos', next ? '1' : '0');
                      }}
                      className="w-full text-left px-2 py-1 hover:bg-[#221b15] cursor-pointer flex justify-between"
                    >
                      <span>FOTOS DE CARA</span>
                      <span className="text-[#84f293]">{disablePhotos ? 'MÁSCARA' : 'ACTIVAS'}</span>
                    </button>
                    <div className="px-2 space-y-1">
                      <label className="flex items-center justify-between text-[10px]">
                        <span>EFECTOS</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={sfxVol}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setSfxVol(v);
                            soundEngine.setSfxVolume(v);
                          }}
                          className="w-28 accent-[#84f293]"
                        />
                      </label>
                      <label className="flex items-center justify-between text-[10px]">
                        <span>AMBIENTE</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={ambVol}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setAmbVol(v);
                            soundEngine.setAmbienceVolume(v);
                          }}
                          className="w-28 accent-[#84f293]"
                        />
                      </label>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const next = viewMode === '3d' ? '2d' : '3d';
                    setViewMode(next);
                    localStorage.setItem('dnd_view_mode', next);
                    setMenuOpen(false);
                  }}
                  className="w-full rounded-[4px] px-3 py-1.5 text-left font-semibold hover:bg-[rgba(255,255,255,0.08)] cursor-pointer"
                >
                  Vista: {viewMode === '3d' ? '3D Sótano (cambiar a 2D)' : '2D Emergencia (volver a 3D)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenRules();
                  }}
                  className="w-full rounded-[4px] px-3 py-2 text-left font-ui font-semibold hover:bg-[var(--pergamino-2)] cursor-pointer"
                >
                  Reglas completas
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !muted;
                    soundEngine.setMuted(next);
                    setMuted(next);
                  }}
                  className="w-full rounded-[4px] px-3 py-2 text-left font-ui font-semibold hover:bg-[var(--pergamino-2)] cursor-pointer"
                >
                  Sonido: {muted ? 'Silenciado' : 'Activado'}
                </button>
                <button
                  type="button"
                  onClick={() => setSkipAnimations((v) => !v)}
                  className="w-full rounded-[4px] px-3 py-2 text-left font-ui font-semibold hover:bg-[var(--pergamino-2)] cursor-pointer"
                >
                  Saltar animaciones: {skipAnimations ? 'Sí' : 'No'}
                </button>
                <button
                  type="button"
                  onClick={togglePerformanceMode}
                  className="w-full rounded-[4px] px-3 py-2 text-left font-ui font-semibold hover:bg-[var(--pergamino-2)] cursor-pointer"
                >
                  Modo Rendimiento: {performanceMode ? 'Activado' : 'Normal'}
                </button>
                <button
                  type="button"
                  onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
                  className="w-full rounded-[4px] px-3 py-2 text-left font-ui font-semibold hover:bg-[var(--pergamino-2)] cursor-pointer"
                >
                  Idioma: {lang === 'es' ? 'Español' : 'English'}
                </button>

                {isHost && gameState.phase !== 'GAME_OVER' && (
                  <div className="border-t border-[rgba(42,30,20,0.18)] pt-1">
                    {confirmMenuAction !== 'skip' ? (
                      <button
                        type="button"
                        onClick={() => setConfirmMenuAction('skip')}
                        className="w-full rounded-[4px] px-3 py-2 text-left font-ui font-semibold text-[var(--sello)] hover:bg-[var(--pergamino-2)] cursor-pointer"
                      >
                        Forzar saltar turno
                      </button>
                    ) : (
                      <div className="p-2 space-y-2 bg-[var(--pergamino-2)] rounded-[4px]">
                        <div className="font-ui text-xs font-semibold">
                          ¿Saltar turno de {activePlayer.name}?
                        </div>
                        <div className="flex gap-2">
                          <Boton
                            variante="peligro"
                            tamano="sm"
                            onClick={() => {
                              setMenuOpen(false);
                              setConfirmMenuAction(null);
                              void onHostSkipTurn();
                            }}
                            className="flex-1"
                          >
                            Sí
                          </Boton>
                          <Boton
                            variante="secundario"
                            tamano="sm"
                            onClick={() => setConfirmMenuAction(null)}
                          >
                            No
                          </Boton>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="border-t border-[rgba(42,30,20,0.18)] pt-1">
                  {confirmMenuAction !== 'leave' ? (
                    <button
                      type="button"
                      onClick={() => setConfirmMenuAction('leave')}
                      className="w-full rounded-[4px] px-3 py-2 text-left font-ui font-semibold text-[var(--sello)] hover:bg-[var(--pergamino-2)] cursor-pointer"
                    >
                      Salir de la sala
                    </button>
                  ) : (
                    <div className="p-2 space-y-2 bg-[var(--pergamino-2)] rounded-[4px]">
                      <div className="font-ui text-xs font-semibold">¿Abandonar la partida?</div>
                      <div className="flex gap-2">
                        <Boton
                          variante="peligro"
                          tamano="sm"
                          onClick={() => {
                            setMenuOpen(false);
                            onLeaveRoom();
                          }}
                          className="flex-1"
                        >
                          Salir
                        </Boton>
                        <Boton
                          variante="secundario"
                          tamano="sm"
                          onClick={() => setConfirmMenuAction(null)}
                        >
                          No
                        </Boton>
                      </div>
                    </div>
                  )}
                </div>

                {gameState.variants.drinkingMode && (
                  <p className="border-t border-[rgba(42,30,20,0.18)] px-3 pt-2 pb-1 text-[11px] text-[var(--tinta-suave)]">
                    Juego responsable: bebe con moderación o sustituye por bebida sin alcohol.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <Toast notice={toast} onDismiss={() => setToast(null)} />
      <DefeatEffectLayer defeat={defeatAnim} skipAnimations={skipAnimations} />
      <SpellAnnouncementOverlay
        announcement={spellAnnouncement}
        onDismiss={() => setSpellAnnouncement(null)}
      />

      {/* Mobile portrait recommendation */}
      {!dismissPortraitHint && (
        <div className="sm:hidden bg-[#2A1E14] border-b border-[var(--laton)] px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-[var(--pergamino)] z-20">
          <span className="inline-flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-[var(--laton)]" />
            Orientación horizontal recomendada para el campo.
          </span>
          <button
            type="button"
            onClick={() => setDismissPortraitHint(true)}
            aria-label="Cerrar aviso"
            className="text-[var(--pergamino-2)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Workspace: Pinnable Guía (left) + Full Battle Scene (center) + Collapsible Diario (right) */}
      <div className="relative flex flex-1 min-h-0 min-w-0 overflow-hidden">
        <GuiaPanel
          open={guideOpen}
          pinned={guidePinned}
          onClose={() => setGuideOpen(false)}
          onTogglePin={toggleGuidePin}
          phase={gameState.phase}
          isMyTurn={isMyTurn}
          attacksRemaining={gameState.attacksRemaining}
          drinkingMode={gameState.variants.drinkingMode}
        />

        {/* FULL-SCREEN BATTLE SCENE (3D Over-the-Shoulder Cellar default, or 2D Emergency Fallback) */}
        <main className="relative flex-1 min-w-0 min-h-0 flex flex-col justify-between overflow-hidden">
          {is3D ? (
            <div className="absolute inset-0 z-0">
              <TableScene3D
                gameState={gameState}
                room={room}
                myPlayerId={playerId}
                theme={sceneTheme}
                selectedEnemyId={stagedEnemyId ?? gameState.selectedTargetInstanceId}
                selectedHandIdx={selectedHandIdx}
                playableHandIndices={playableHandIndices}
                attackingPlayerId={attackingPlayerId}
                bossDramatic={bossDramatic}
                screenShake={screenShake}
                chatBubbles={chatBubbles}
                postSettings={ps1PostSettings}
                cameraSway={cameraSway}
                reduceMotion={skipAnimations || performanceMode}
                disablePhotos={disablePhotos}
                locallyHiddenPhotos={locallyHiddenPhotos}
                lookAtHand={showFullHand}
                onSelectEnemy={(instanceId) => {
                  const reason = dungeonBlockReasons.get(instanceId) ?? null;
                  if (
                    isMyTurn &&
                    gameState.phase === 'ATTACK_TARGET' &&
                    gameState.attacksRemaining > 0 &&
                    reason === null
                  ) {
                    setStagedEnemyId((prev) => (prev === instanceId ? null : instanceId));
                  } else {
                    const slot = gameState.dungeon.find((d) => d.instanceId === instanceId);
                    if (slot) setInspectedEnemy(slot);
                  }
                }}
                onInspectEnemy={(instanceId) => {
                  const slot = gameState.dungeon.find((d) => d.instanceId === instanceId);
                  if (slot) setInspectedEnemy(slot);
                }}
                onSelectCard={(handIndex) => {
                  setSelectedHandIdx((prev) => (prev === handIndex ? null : handIndex));
                  setHandExpandedManually(true);
                  setHandCollapsedManually(false);
                }}
                onRingBell={() => {
                  if (gameState.phase === 'SPELL_WINDOW' && !hasPassedWindow) {
                    soundEngine.playBellDing();
                    void onAction({ type: 'PASS_SPELL_WINDOW' });
                  }
                }}
                onSelectRival={(rivalId) => setFocusedRivalId(rivalId)}
                onWebglFailed={() => {
                  setViewMode('2d');
                  localStorage.setItem('dnd_view_mode', '2d');
                }}
              />
            </div>
          ) : (
            <>
              {/* Parallax Layered Background (2D Emergency Mode) */}
              <EscenaFondo
                theme={sceneTheme}
                bossPresent={bossPresent}
                bossDramatic={bossDramatic}
                performanceMode={performanceMode}
                screenShake={screenShake}
              />

              {/* Unified PS1 / Machine Party CRT Scanline + Gritty Vignette Atmosphere */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[15]"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 1px, transparent 1px, transparent 3px)',
                  boxShadow: 'inset 0 0 90px rgba(8, 5, 3, 0.58)',
                }}
              />
            </>
          )}

          {/* Floating Quick Reactions */}
          {reactions.length > 0 && (
            <div className="pointer-events-none absolute right-4 top-3 z-30 flex flex-col gap-1.5">
              {reactions.map((r) => (
                <div
                  key={r.id}
                  className={
                    is3D
                      ? 'crt-panel px-2.5 py-1 font-crt text-lg text-[#e8dbb8]'
                      : 'surface-pergamino rounded-[4px] border border-[var(--tinta)] px-2.5 py-1 font-ui text-sm font-semibold text-[var(--tinta)] shadow-[0_2px_0_rgba(0,0,0,0.35)]'
                  }
                >
                  {r.playerName} {r.emoji}
                </div>
              ))}
            </div>
          )}

          {/* 3D Spacer + Dwarf/Halfling Booster Cushion + Rival Accusation Chip, OR 2D Battlefield */}
          {is3D ? (
            <div className="pointer-events-none relative z-10 flex-1 min-h-0 flex flex-col justify-end items-start gap-1.5 px-3 pb-1">
              {(() => {
                const myLobbyPlayer = room.players.find((rp) => rp.id === playerId);
                const myApp = myLobbyPlayer?.appearance;
                const isShortRace = myApp?.body === 'enano' || myApp?.body === 'mediano';
                if (!isShortRace || !myApp) return null;
                const hasCushion = Boolean(myApp.seatCushion);
                return (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playDraw();
                      void onUpdateCharacter({
                        ...myApp,
                        seatCushion: !hasCushion,
                      });
                    }}
                    className={`pointer-events-auto crt-btn px-2.5 py-1 text-[10px] cursor-pointer ${
                      hasCushion ? 'crt-btn-green' : ''
                    }`}
                  >
                    {hasCushion ? 'QUITAR ALMOHADÓN' : 'SUBIR ALTURA (ALMOHADÓN)'}
                  </button>
                );
              })()}
              {canAccuseFocusedRival && focusedRival && (
                <div className="pointer-events-auto crt-panel px-2.5 py-1.5 flex items-center gap-2">
                  <span className="font-crt text-base text-[#e4d6b5]">
                    {focusedRival.name.toUpperCase()} TIENE BORRACHO
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = focusedRival.id;
                      setFocusedRivalId(null);
                      void onAccuseDrunk(targetId);
                    }}
                    className="crt-btn crt-btn-danger px-2 py-0.5 text-[10px] cursor-pointer"
                  >
                    ACUSAR (-1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusedRivalId(null)}
                    className="crt-btn px-1.5 py-0.5 text-[10px] cursor-pointer"
                  >
                    X
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between px-3 sm:px-6 lg:px-8 py-2 overflow-hidden">
            {/* UPPER-LEFT PLANE: Towering Creatures facing down-right toward the party */}
            <section
              aria-label="Criaturas en el campo"
              className="relative md:absolute md:top-2 md:left-4 lg:left-8 z-10 shrink-0 flex items-start justify-start gap-2 sm:gap-5 pt-1 pb-2"
            >
              {/* Stacked Monster Deck silhouette near the upper-left dungeon gate */}
              <div
                title={`Mazo de Monstruos: ${gameState.monsterDeckCount} · Hechizos: ${gameState.spellDeckCount}`}
                className="shrink-0 self-center pr-1 opacity-90 hidden sm:block"
              >
                <div className="relative w-[58px] h-[82px]">
                  <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-[5px] border border-[var(--mesa-borde)] bg-[#352318]" />
                  <div className="relative w-full h-full rounded-[5px] border-2 border-[var(--laton)] bg-[#2B1D14] flex flex-col items-center justify-center text-center shadow-[0_2px_0_rgba(0,0,0,0.45)]">
                    <span className="font-ui text-[10px] font-bold uppercase text-[var(--pergamino-2)]">
                      Mazo
                    </span>
                    <span className="font-titulo text-2xl font-bold text-[var(--pergamino)] tabular-nums">
                      {gameState.monsterDeckCount}
                    </span>
                  </div>
                </div>
              </div>

              {gameState.dungeon.map((slot, idx) => {
                const reason = dungeonBlockReasons.get(slot.instanceId) ?? null;
                const canSelect =
                  isMyTurn &&
                  gameState.phase === 'ATTACK_TARGET' &&
                  gameState.attacksRemaining > 0 &&
                  reason === null;
                const isSelected =
                  stagedEnemyId === slot.instanceId ||
                  gameState.selectedTargetInstanceId === slot.instanceId;

                return (
                  <div
                    key={slot.instanceId}
                    style={{
                      marginTop: `${idx * 10}px`,
                    }}
                  >
                    <Criatura
                      slot={slot}
                      selectable={canSelect}
                      selected={isSelected}
                      blockReason={isMyTurn && gameState.phase === 'ATTACK_TARGET' ? reason : null}
                      drinkingMode={gameState.variants.drinkingMode}
                      skipAnimations={skipAnimations}
                      onSelect={() =>
                        setStagedEnemyId((prev) =>
                          prev === slot.instanceId ? null : slot.instanceId
                        )
                      }
                      onInspect={() => setInspectedEnemy(slot)}
                    />
                  </div>
                );
              })}
            </section>

            {/* LOWER-RIGHT FOREGROUND PLANE: 3D Player Party in staggered JRPG formation facing up-left */}
            <section
              aria-label="Personajes de los jugadores"
              className="relative md:absolute md:bottom-1 md:right-4 lg:right-8 z-20 shrink-0 flex items-end justify-end gap-2 sm:gap-3 pt-2 pb-1"
            >
              {gameState.players.map((p, idx) => {
                const lobbyP = room.players.find((lp) => lp.id === p.id);
                // Classic Suikoden staggered 2-row depth offset on desktop
                const staggerY = idx % 2 === 0 ? 0 : -14;
                return (
                  <div
                    key={p.id}
                    style={{ transform: `translateY(${staggerY}px)` }}
                    className="shrink-0"
                  >
                    <PersonajeJugador
                      player={p}
                      appearance={lobbyP?.appearance ?? FALLBACK_APPEARANCE}
                      facePhotoDataUrl={lobbyP?.facePhotoDataUrl ?? null}
                      isTurn={idx === gameState.activePlayerIndex}
                      isMe={p.id === playerId}
                      isHostPlayer={room.hostId === p.id}
                      viewerIsHost={isHost}
                      showDrunkSlot={!gameState.variants.seriousEurogamer}
                      canAccuseDrunk={
                        p.id !== playerId &&
                        !gameState.drunkAccusedThisTurn &&
                        !room.activeVote &&
                        Boolean(p.activeDrunkCardId)
                      }
                      sceneTint={SCENE_LIGHT_TINT[sceneTheme]}
                      chatBubble={chatBubbles[p.id] ?? null}
                      isAttacking={attackingPlayerId === p.id}
                      justScoredStars={
                        scoredBanner?.playerId === p.id ? scoredBanner.stars : null
                      }
                      locallyHiddenPhoto={Boolean(locallyHiddenPhotos[p.id])}
                      onAccuseDrunk={() => void onAccuseDrunk(p.id)}
                      onToggleLocalHidePhoto={() =>
                        setLocallyHiddenPhotos((prev) => ({
                          ...prev,
                          [p.id]: !prev[p.id],
                        }))
                      }
                      onHostHidePhoto={() =>
                        void onHostHidePhoto(p.id, !lobbyP?.facePhotoHiddenByHost)
                      }
                      onKickPlayer={() => void onHostKick(p.id)}
                    />
                  </div>
                );
              })}
            </section>
          </div>
          )}

          {/* BOTTOM OVERLAY: CRT Turn Monitor (3D) or Turn Ribbon (2D) + Compact Hand Dock */}
          <div className="relative z-20 shrink-0 px-3 sm:px-4 pb-2 space-y-1.5">
            {is3D ? (
              <section
                aria-live="polite"
                className="crt-panel px-3 py-1.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2 h-2 shrink-0 ${
                      isMyTurn ? 'bg-[#5BFF7A]' : 'bg-[#C9983A]'
                    }`}
                  />
                  <span className="font-crt text-xl sm:text-2xl leading-none uppercase text-[#84f293] truncate">
                    {gameState.phase === 'ATTACK_TARGET'
                      ? !isMyTurn
                        ? `TURNO DE ${activePlayer.name} — ESPERANDO ATAQUE`
                        : stagedEnemyName
                          ? `OBJETIVO: ${stagedEnemyName} — CONFIRMA ATAQUE`
                          : 'TU TURNO — SEÑALA UN ENEMIGO EN EL FOSO'
                      : gameState.phase === 'SPELL_WINDOW'
                        ? `VENTANA DE HECHIZOS${spellSecondsLeft !== null ? ` [${spellSecondsLeft}S]` : ''} — ${
                            hasPassedWindow ? 'ESPERANDO RIVALES' : 'JUEGA HECHIZO O TOCA LA CAMPANA'
                          }`
                        : gameState.phase === 'DISCARD_EXCESS'
                          ? isMyTurn
                            ? `DESCARTA HASTA TENER 3 CARTAS (TIENES ${myHand.length})`
                            : `${activePlayer.name} DESCARTA EXCESO`
                          : 'FIN DE PARTIDA'}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {stagedEnemySlot && isMyTurn && gameState.phase === 'ATTACK_TARGET' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const id = stagedEnemySlot.instanceId;
                          setStagedEnemyId(null);
                          soundEngine.playTableSlam();
                          void onAction({ type: 'SELECT_ATTACK_TARGET', enemyInstanceId: id });
                        }}
                        className="crt-btn crt-btn-danger px-3 py-1 text-[11px] cursor-pointer"
                      >
                        ATACAR {stagedEnemyName}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStagedEnemyId(null)}
                        className="crt-btn px-2 py-1 text-[10px] cursor-pointer"
                      >
                        CANCELAR
                      </button>
                    </>
                  )}
                  {isMyTurn &&
                    gameState.phase === 'ATTACK_TARGET' &&
                    (!hasAttackableTargets || gameState.attacksRemaining <= 0) && (
                      <button
                        type="button"
                        onClick={() => void onAction({ type: 'SKIP_ATTACK' })}
                        className="crt-btn px-3 py-1 text-[11px] cursor-pointer"
                      >
                        PASAR TURNO
                      </button>
                    )}
                  {gameState.phase === 'SPELL_WINDOW' && !hasPassedWindow && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playBellDing();
                        void onAction({ type: 'PASS_SPELL_WINDOW' });
                      }}
                      className="crt-btn crt-btn-green px-3 py-1 text-[11px] cursor-pointer"
                    >
                      LISTO (CAMPANA)
                    </button>
                  )}
                  {me && (
                    <span
                      title="Tu puntuación"
                      className="font-crt text-lg text-[#e0c178] border border-[#4d3f31] bg-[#0b0907] px-2 py-0.5 tabular-nums"
                    >
                      PTS:{String(me.currentPoints).padStart(2, '0')}
                    </span>
                  )}
                </div>
              </section>
            ) : (
              <FranjaTurno
                phase={gameState.phase}
                activePlayerName={activePlayer.name}
                isMyTurn={isMyTurn}
                attacksRemaining={gameState.attacksRemaining}
                hasAttackableTargets={hasAttackableTargets}
                stagedEnemyName={stagedEnemyName}
                spellTargetEnemyName={spellTargetEnemyName}
                spellSecondsLeft={spellSecondsLeft}
                totalSpellSeconds={gameState.variants.spellWindowSeconds}
                hasPassedWindow={hasPassedWindow}
                myHandCount={myHand.length}
                onConfirmAttack={
                  stagedEnemySlot
                    ? () => {
                        const id = stagedEnemySlot.instanceId;
                        setStagedEnemyId(null);
                        soundEngine.playTableSlam();
                        void onAction({ type: 'SELECT_ATTACK_TARGET', enemyInstanceId: id });
                      }
                    : undefined
                }
                onCancelStagedAttack={() => setStagedEnemyId(null)}
                onSkipTurn={() => void onAction({ type: 'SKIP_ATTACK' })}
                onPassWindow={() => {
                  soundEngine.playBellDing();
                  void onAction({ type: 'PASS_SPELL_WINDOW' });
                }}
              />
            )}

            {/* Visible Spell Stack pill line during SPELL_WINDOW */}
            {gameState.phase === 'SPELL_WINDOW' && gameState.spellStack.length > 0 && (
              <div
                className={
                  is3D
                    ? 'crt-panel px-3 py-1 flex flex-wrap items-center gap-2 font-mono text-xs'
                    : 'surface-pergamino rounded-[4px] border border-[var(--azul-tinta)] px-3 py-1 flex flex-wrap items-center gap-2 text-xs'
                }
              >
                <span className={is3D ? 'font-pixel text-[10px] text-[#84f293]' : 'font-ui font-bold uppercase text-[var(--azul-tinta)]'}>
                  PILA:
                </span>
                {gameState.spellStack.map((sp, i) => {
                  const caster = gameState.players.find((p) => p.id === sp.casterId);
                  const spell = getSpellById(sp.cardId);
                  return (
                    <span
                      key={sp.instanceId}
                      className={
                        sp.cancelled
                          ? 'line-through text-[#d94d3f] font-semibold'
                          : is3D
                            ? 'text-[#e4d6b5]'
                            : 'font-semibold text-[var(--tinta)]'
                      }
                    >
                      {i + 1}. {cardName(spell)} ({caster?.name})
                    </span>
                  );
                })}
              </div>
            )}

            {/* Hand Dock: auto-collapses when NO spell is playable; styled as CRT bar in 3D mode */}
            <section
              aria-label="Mi mano secreta"
              className={
                is3D
                  ? 'crt-panel px-3 py-1.5 transition-all duration-200'
                  : 'rounded-[6px] border border-[rgba(233,221,192,0.25)] bg-[rgba(22,14,9,0.84)] px-3 py-1.5 transition-all duration-200'
              }
            >
              {!showFullHand ? (
                <div className="flex items-center justify-between gap-3 min-h-[34px] sm:pr-44">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center" aria-hidden="true">
                      {Array.from({ length: Math.min(myHand.length, 4) }).map((_, i) => (
                        <span
                          key={i}
                          style={{ marginLeft: i === 0 ? 0 : '-5px' }}
                          className="inline-block w-3.5 h-5 rounded-[2px] border border-[var(--laton)] bg-[var(--azul-tinta)]"
                        />
                      ))}
                    </div>
                    <span className="font-titulo text-sm font-bold text-[var(--pergamino)]">
                      Tu mano ({myHand.length})
                    </span>
                    <Boton
                      variante="laton"
                      tamano="sm"
                      onClick={() => {
                        setHandExpandedManually(true);
                        setHandCollapsedManually(false);
                      }}
                    >
                      <ChevronUp className="w-3.5 h-3.5" /> Ver cartas
                    </Boton>
                    <span className="font-ui text-xs text-[var(--pergamino-2)] hidden md:inline">
                      {gameState.phase === 'SPELL_WINDOW'
                        ? 'Sin hechizos jugables — pasando automáticamente…'
                        : 'Ningún hechizo jugable ahora'}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 mb-1 sm:pr-44">
                    <span className="font-titulo text-sm font-bold text-[var(--pergamino)]">
                      Tu mano ({myHand.length})
                    </span>
                    <div className="min-h-[34px] flex items-center gap-2">
                      {selectedSpellDef && !getSpellDisabledReason(selectedSpellDef) && (
                        <>
                          <Boton variante="primario" tamano="sm" onClick={handlePlaySelectedSpell}>
                            Jugar {cardName(selectedSpellDef)}
                          </Boton>
                          <Boton
                            variante="fantasma"
                            tamano="sm"
                            onClick={() => setSelectedHandIdx(null)}
                          >
                            Cancelar
                          </Boton>
                        </>
                      )}
                      <Boton
                        variante="fantasma"
                        tamano="sm"
                        onClick={() => {
                          setSelectedHandIdx(null);
                          setHandExpandedManually(false);
                          setHandCollapsedManually(true);
                        }}
                      >
                        <ChevronDown className="w-3.5 h-3.5" /> Ocultar
                      </Boton>
                    </div>
                  </div>

                  <div className="flex items-end gap-2 overflow-x-auto pt-3 pb-0.5">
                    {myHand.map((cardId, idx) => {
                      const spell = getSpellById(cardId);
                      const disabledReason = getSpellDisabledReason(spell);
                      const playable = !disabledReason;
                      const pulseFast =
                        !isMyTurn &&
                        gameState.phase === 'SPELL_WINDOW' &&
                        spell.speed === 'fast' &&
                        playable;

                      return (
                        <CartaHechizo
                          key={`${cardId}_${idx}`}
                          cardId={cardId}
                          playable={playable}
                          selected={selectedHandIdx === idx}
                          pulseFast={pulseFast}
                          disabledReason={disabledReason}
                          onClick={() =>
                            setSelectedHandIdx((prev) => (prev === idx ? null : idx))
                          }
                        />
                      );
                    })}
                    {myHand.length === 0 && (
                      <p className="text-sm text-[var(--pergamino-2)] py-4">Sin cartas en mano.</p>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        </main>

        {/* Right Collapsible Diario Panel */}
        <DiarioPanel
          events={gameState.events}
          chat={room.chat}
          silenced={Boolean(me?.silencedUntilNextTurn)}
          open={diarioOpen}
          onToggle={() => setDiarioOpen((v) => !v)}
          onSendChat={onSendChat}
          onSendReaction={onSendReaction}
        />
      </div>

      {/* Enemy Detail Inspection Modal (opened by clicking 'i' on a Creature) */}
      <Modal
        open={Boolean(inspectedEnemy)}
        onClose={() => setInspectedEnemy(null)}
        title={inspectedEnemy ? cardName(getEnemyById(inspectedEnemy.cardId)) : ''}
        maxWidthClass="max-w-sm"
      >
        {inspectedEnemy && (
          <div className="flex justify-center">
            <CartaEnemigo
              slot={inspectedEnemy}
              selectable={false}
              selected={false}
              drinkingMode={gameState.variants.drinkingMode}
            />
          </div>
        )}
      </Modal>

      {/* Discard Excess Modal */}
      <Modal
        open={gameState.phase === 'DISCARD_EXCESS' && isMyTurn}
        title={`Descarta hasta tener 3 hechizos (tienes ${myHand.length})`}
        maxWidthClass="max-w-3xl"
      >
        <p className="text-sm text-[var(--tinta-suave)] mb-4">
          Elige una carta de tu mano para enviarla al descarte.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          {myHand.map((cardId, idx) => (
            <CartaHechizo
              key={`disc_${cardId}_${idx}`}
              cardId={cardId}
              playable
              discardMode
              onClick={() => void onAction({ type: 'DISCARD_SPELL', cardId })}
            />
          ))}
        </div>
      </Modal>

      {/* Spell Target Picker Modal */}
      <Modal
        open={Boolean(pendingSpellTarget)}
        onClose={() => setPendingSpellTarget(null)}
        title={pendingSpellTarget ? `Elegir objetivo — ${cardName(pendingSpellTarget)}` : ''}
        maxWidthClass="max-w-md"
      >
        {pendingSpellTarget && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--tinta)]">{cardText(pendingSpellTarget)}</p>
            <div className="space-y-2">
              {pendingSpellTarget.targetType === 'other_player' &&
                gameState.players
                  .filter((p) => p.id !== playerId)
                  .map((p) => (
                    <Boton
                      key={p.id}
                      variante="secundario"
                      className="w-full justify-between"
                      onClick={() => submitTargetedSpell({ targetPlayerId: p.id })}
                    >
                      <span>{p.name}</span>
                      <span className="text-xs text-[var(--tinta-suave)] tabular-nums">
                        {p.spellCount} cartas
                      </span>
                    </Boton>
                  ))}

              {(pendingSpellTarget.targetType === 'dungeon_enemy' ||
                pendingSpellTarget.targetType === 'dungeon_monster') &&
                gameState.dungeon
                  .filter((d) => {
                    if (isEnemyImmuneToSpells(d)) return false;
                    if (pendingSpellTarget.targetType === 'dungeon_monster') {
                      return getEnemyById(d.cardId).type === 'monster';
                    }
                    return true;
                  })
                  .map((d) => {
                    const def = getEnemyById(d.cardId);
                    return (
                      <Boton
                        key={d.instanceId}
                        variante="secundario"
                        className="w-full justify-between"
                        onClick={() =>
                          submitTargetedSpell({ targetEnemyInstanceId: d.instanceId })
                        }
                      >
                        <span>{cardName(def)}</span>
                        <span className="text-xs text-[var(--tinta-suave)]">
                          {def.type === 'boss' ? 'Jefe' : 'Monstruo'}
                        </span>
                      </Boton>
                    );
                  })}

              {pendingSpellTarget.targetType === 'stack_spell' &&
                gameState.spellStack
                  .filter((s) => !s.cancelled)
                  .map((sp) => {
                    const caster = gameState.players.find((p) => p.id === sp.casterId);
                    const sDef = getSpellById(sp.cardId);
                    return (
                      <Boton
                        key={sp.instanceId}
                        variante="secundario"
                        className="w-full justify-between"
                        onClick={() =>
                          submitTargetedSpell({ targetSpellInstanceId: sp.instanceId })
                        }
                      >
                        <span>{cardName(sDef)}</span>
                        <span className="text-xs text-[var(--tinta-suave)]">
                          de {caster?.name}
                        </span>
                      </Boton>
                    );
                  })}
            </div>
          </div>
        )}
      </Modal>

      {/* Drunk Accusation Vote Modal */}
      <Modal
        open={Boolean(room.activeVote)}
        title={`Acusación de carta Borracho · ${voteSecondsLeft ?? 0}s`}
        maxWidthClass="max-w-md"
      >
        {room.activeVote && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--tinta)]">
              Se acusa a{' '}
              <strong>
                {gameState.players.find((p) => p.id === room.activeVote!.targetPlayerId)?.name}
              </strong>{' '}
              de incumplir su regla:
            </p>
            <div className="rounded-[6px] border-2 border-[var(--violeta)] bg-[#F0E6EC] p-3 text-sm font-semibold text-[var(--tinta)]">
              «{cardText(getDrunkById(room.activeVote.drunkCardId))}»
            </div>

            {room.activeVote.targetPlayerId === playerId ? (
              <p className="text-sm text-[var(--tinta-suave)]">
                La mesa está votando tu veredicto…
              </p>
            ) : room.variants.accusationMode === 'host' && !isHost ? (
              <p className="text-sm text-[var(--tinta-suave)]">
                El anfitrión (árbitro) está decidiendo…
              </p>
            ) : playerId in room.activeVote.votes ? (
              <p className="font-ui text-sm font-semibold text-[var(--bosque)]">
                Voto registrado. Esperando al resto…
              </p>
            ) : (
              <div className="flex gap-3">
                <Boton
                  variante="peligro"
                  className="flex-1"
                  onClick={() => void onVoteDrunk(true)}
                >
                  Culpable (−1 pt)
                </Boton>
                <Boton
                  variante="primario"
                  className="flex-1"
                  onClick={() => void onVoteDrunk(false)}
                >
                  Inocente
                </Boton>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Game Over Screen */}
      <GameOverModal
        gameState={gameState}
        isHost={isHost}
        onRematch={() => void onStartRematch()}
        onLeave={onLeaveRoom}
      />
    </div>
  );
}
