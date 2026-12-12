import { getCardCatalog } from './cards.js';
import { drawDrunkCardForPlayer, pushEvent, replenishDungeon } from './effects.js';
import { createCryptoRng, type Rng } from './rng.js';
import type {
  GameState,
  GameVariants,
  PlayerColor,
  PlayerState,
} from './types.js';

export const MONSTER_DECK_SIZE_BY_PLAYERS: Record<number, number> = {
  2: 8,
  3: 10,
  4: 12,
  5: 14,
  6: 16,
};

export const DEFAULT_VARIANTS: GameVariants = {
  drinkingMode: false,
  tripleBoss: false,
  seriousEurogamer: false,
  spellWindowSeconds: 20,
  accusationMode: 'vote',
  sceneTheme: 'bosque',
  disablePhotos: false,
  drinkConfig: {
    red: { drinkName: 'Chupito', sips: 1 },
    yellow: { drinkName: 'Cerveza / Copa', sips: 3 },
    green: { drinkName: 'Agua / Refresco', sips: 1 },
    nonAlcoholic: false,
  },
};

export interface SetupPlayerInput {
  id: string;
  name: string;
  color: PlayerColor;
}

export function createInitialGameState(
  playerInputs: SetupPlayerInput[],
  partialVariants: Partial<GameVariants> = {},
  rng: Rng = createCryptoRng()
): GameState {
  const playerCount = playerInputs.length;
  if (playerCount < 2 || playerCount > 6) {
    throw new Error(`Player count must be between 2 and 6, got ${playerCount}`);
  }

  const variants: GameVariants = {
    ...DEFAULT_VARIANTS,
    ...partialVariants,
    drinkConfig: {
      ...DEFAULT_VARIANTS.drinkConfig,
      ...(partialVariants.drinkConfig ?? {}),
    },
  };

  const catalog = getCardCatalog();
  const monsterDeckSize = MONSTER_DECK_SIZE_BY_PLAYERS[playerCount];

  const shuffledMonsters = rng.shuffle(catalog.monsters.map((m) => m.id));
  const selectedMonsters = shuffledMonsters.slice(0, monsterDeckSize);
  const boxRemoved = shuffledMonsters.slice(monsterDeckSize);

  const shuffledBosses = rng.shuffle(catalog.bosses.map((b) => b.id));
  const bossCount = variants.tripleBoss ? 3 : 1;
  if (shuffledBosses.length < bossCount) {
    throw new Error(`Not enough bosses in catalog for ${bossCount} bosses`);
  }

  const bottomBoss = shuffledBosses[0];
  const bossReserve = variants.tripleBoss ? shuffledBosses.slice(1, 3) : [];
  const monsterDeck = [...selectedMonsters, bottomBoss];

  const spellDeck = rng.shuffle(catalog.spells.map((s) => s.id));
  const drunkDeck = variants.seriousEurogamer
    ? []
    : rng.shuffle(catalog.drunks.map((d) => d.id));

  const players: PlayerState[] = playerInputs.map((input) => ({
    id: input.id,
    name: input.name,
    color: input.color,
    hand: [],
    defeatedEnemies: [],
    activeDrunkCardId: null,
    failedDrunkCards: [],
    cannotAttackNextTurn: false,
    silencedUntilNextTurn: false,
    connected: true,
  }));

  // Deal 3 secret spells to each player
  for (const player of players) {
    for (let i = 0; i < 3; i++) {
      const cardId = spellDeck.shift();
      if (cardId) player.hand.push(cardId);
    }
  }

  const startingPlayerIndex = rng.int(playerCount);

  const state: GameState = {
    phase: 'TURN_START',
    turnNumber: 1,
    startingPlayerIndex,
    activePlayerIndex: startingPlayerIndex,
    variants,
    players,
    monsterDeck,
    bossReserve,
    dungeon: [],
    spellDeck,
    spellDiscard: [],
    drunkDeck,
    drunkDiscard: [],
    boxRemoved,
    attacksRemaining: 1,
    selectedTargetInstanceId: null,
    spellStack: [],
    spellWindowPassedBy: [],
    damageMods: [],
    drunkAccusedThisTurn: false,
    events: [],
    scores: null,
    winnerIds: [],
    nextInstanceSeq: 0,
  };

  // Deal 1 visible drunk card to each player
  if (!variants.seriousEurogamer) {
    for (const player of players) {
      drawDrunkCardForPlayer(state, player.id, rng, false);
    }
  }

  pushEvent(state, {
    type: 'GAME_STARTED',
    actorId: players[startingPlayerIndex].id,
    messageKey: 'events.gameStarted',
    params: { starter: players[startingPlayerIndex].name },
  });

  // Reveal initial 3 Dungeon cards
  replenishDungeon(state, rng);

  // Start turn 1 (wait: setup already dealt 3 spells and revealed 3 dungeon cards;
  // does player 1 draw a 4th spell on Turn 1 Start Phase?
  // Let's check exact rules:
  // "Preparación: Cada jugador recibe 1 carta Borracho y 3 cartas de Hechizo. Revelar 3 cartas."
  // "Estructura del turno: Fase de Inicio -> Si Mazmorra < 3 reponer; Robar 1 carta de Hechizo; si no tiene Borracho, robar una."
  // Yes! Entering Turn 1 Fase de Inicio means player 1 draws 1 spell (having 4, will discard down to 3 in Fase Final if unplayed).
  // Let's invoke startTurnPhase directly so Turn 1 follows exact turn structure!)
  const activePlayer = state.players[state.activePlayerIndex];
  const topSpell = state.spellDeck.shift();
  if (topSpell) {
    activePlayer.hand.push(topSpell);
    pushEvent(state, {
      type: 'SPELL_DRAWN',
      actorId: activePlayer.id,
      messageKey: 'events.spellDrawn',
      params: { player: activePlayer.name, count: 1 },
    });
  }

  state.phase = 'ATTACK_TARGET';
  return state;
}
