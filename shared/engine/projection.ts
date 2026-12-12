import { getCurrentPublicPoints } from './scoring.js';
import type { GameState, ProjectedGameState, PublicPlayerView } from './types.js';

export function projectStateForPlayer(
  state: GameState,
  viewerPlayerId: string | null
): ProjectedGameState {
  const players: PublicPlayerView[] = state.players.map((p) => {
    const isSelf = viewerPlayerId !== null && p.id === viewerPlayerId;
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      spellCount: p.hand.length,
      hand: isSelf ? [...p.hand] : null,
      defeatedEnemies: [...p.defeatedEnemies],
      activeDrunkCardId: p.activeDrunkCardId,
      failedDrunkCount: p.failedDrunkCards.length,
      failedDrunkCards: isSelf ? [...p.failedDrunkCards] : [],
      cannotAttackNextTurn: p.cannotAttackNextTurn,
      silencedUntilNextTurn: p.silencedUntilNextTurn,
      connected: p.connected,
      currentPoints: getCurrentPublicPoints(p),
    };
  });

  return {
    phase: state.phase,
    turnNumber: state.turnNumber,
    startingPlayerIndex: state.startingPlayerIndex,
    activePlayerIndex: state.activePlayerIndex,
    variants: state.variants,
    players,
    monsterDeckCount: state.monsterDeck.length,
    spellDeckCount: state.spellDeck.length,
    spellDiscardCount: state.spellDiscard.length,
    drunkDeckCount: state.drunkDeck.length,
    dungeon: state.dungeon.map((d) => ({ ...d })),
    attacksRemaining: state.attacksRemaining,
    selectedTargetInstanceId: state.selectedTargetInstanceId,
    spellStack: state.spellStack.map((s) => ({ ...s })),
    spellWindowPassedBy: [...state.spellWindowPassedBy],
    drunkAccusedThisTurn: state.drunkAccusedThisTurn,
    events: state.events.slice(-60),
    scores: state.scores ? state.scores.map((s) => ({ ...s })) : null,
    winnerIds: [...state.winnerIds],
    viewerPlayerId,
  };
}
