import { describe, expect, it } from 'vitest';
import {
  applyAction,
  canPlayerAttackEnemy,
  createInitialGameState,
  createSeededRng,
  getCardCatalog,
  getEnemyById,
  getSpellById,
  isEnemyImmuneToSpells,
  validateAction,
  validateCardCatalog,
  type GameAction,
  type GameState,
  type GameVariants,
  type SetupPlayerInput,
} from '../../index.js';

function makePlayers(count: number): SetupPlayerInput[] {
  const colors = ['amber', 'crimson', 'emerald', 'cobalt', 'violet', 'teal'] as const;
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Bot ${i + 1}`,
    color: colors[i],
  }));
}

function runBotGame(
  playerCount: number,
  variants: Partial<GameVariants>,
  seed: number
): GameState {
  const rng = createSeededRng(seed);
  let state = createInitialGameState(makePlayers(playerCount), variants, rng);
  let steps = 0;

  while (state.phase !== 'GAME_OVER' && steps < 800) {
    steps += 1;
    const active = state.players[state.activePlayerIndex];

    if (state.phase === 'DISCARD_EXCESS') {
      const cardId = rng.pick(active.hand);
      state = applyAction(state, { type: 'DISCARD_SPELL', playerId: active.id, cardId }, rng);
      continue;
    }

    if (state.phase === 'ATTACK_TARGET') {
      // Optionally play 1 legal spell before attacking (25% chance)
      if (rng.next() < 0.25 && active.hand.length > 0) {
        const action = buildRandomSpellAction(state, active.id, rng);
        if (action && validateAction(state, action).valid) {
          state = applyAction(state, action, rng);
          continue;
        }
      }

      const legalTargets = state.dungeon.filter((e) =>
        canPlayerAttackEnemy(state, active.id, e)
      );
      if (state.attacksRemaining > 0 && legalTargets.length > 0) {
        const target = rng.pick(legalTargets);
        state = applyAction(
          state,
          {
            type: 'SELECT_ATTACK_TARGET',
            playerId: active.id,
            enemyInstanceId: target.instanceId,
          },
          rng
        );
      } else {
        state = applyAction(state, { type: 'SKIP_ATTACK', playerId: active.id }, rng);
      }
      continue;
    }

    if (state.phase === 'SPELL_WINDOW') {
      // Each player has a small chance to play a legal spell during window
      let playedSpell = false;
      for (const p of state.players) {
        if (rng.next() < 0.2 && p.hand.length > 0 && state.spellStack.length < 4) {
          const action = buildRandomSpellAction(state, p.id, rng);
          if (action && validateAction(state, action).valid) {
            state = applyAction(state, action, rng);
            playedSpell = true;
            break;
          }
        }
      }
      if (playedSpell) continue;

      // Otherwise pass for all players
      const unpassed = state.players.find(
        (p) => !state.spellWindowPassedBy.includes(p.id)
      );
      if (unpassed) {
        state = applyAction(
          state,
          { type: 'PASS_SPELL_WINDOW', playerId: unpassed.id },
          rng
        );
      } else {
        state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
      }
    }
  }

  return state;
}

function buildRandomSpellAction(
  state: GameState,
  playerId: string,
  rng: ReturnType<typeof createSeededRng>
): GameAction | null {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.hand.length === 0) return null;
  const active = state.players[state.activePlayerIndex];

  const shuffledHand = rng.shuffle(player.hand);
  for (const cardId of shuffledHand) {
    const def = getSpellById(cardId);
    if (def.speed === 'bonus') continue;
    if (def.speed === 'slow' && player.id !== active.id) continue;
    if (state.phase === 'ATTACK_TARGET' && player.id !== active.id) continue;

    if (def.targetType === 'none') {
      return { type: 'PLAY_SPELL', playerId, cardId, timestamp: rng.int(10000) };
    }
    if (def.targetType === 'other_player') {
      const others = state.players.filter((p) => p.id !== playerId);
      if (others.length === 0) continue;
      return {
        type: 'PLAY_SPELL',
        playerId,
        cardId,
        targetPlayerId: rng.pick(others).id,
        timestamp: rng.int(10000),
      };
    }
    if (def.targetType === 'dungeon_enemy') {
      const enemies = state.dungeon.filter((d) => !isEnemyImmuneToSpells(d));
      if (enemies.length === 0) continue;
      return {
        type: 'PLAY_SPELL',
        playerId,
        cardId,
        targetEnemyInstanceId: rng.pick(enemies).instanceId,
        timestamp: rng.int(10000),
      };
    }
    if (def.targetType === 'dungeon_monster') {
      const monsters = state.dungeon.filter(
        (d) => getEnemyById(d.cardId).type === 'monster' && !isEnemyImmuneToSpells(d)
      );
      if (monsters.length === 0) continue;
      return {
        type: 'PLAY_SPELL',
        playerId,
        cardId,
        targetEnemyInstanceId: rng.pick(monsters).instanceId,
        timestamp: rng.int(10000),
      };
    }
    if (def.targetType === 'stack_spell') {
      const pending = state.spellStack.filter((s) => !s.cancelled);
      if (pending.length === 0) continue;
      return {
        type: 'PLAY_SPELL',
        playerId,
        cardId,
        targetSpellInstanceId: rng.pick(pending).instanceId,
        timestamp: rng.int(10000),
      };
    }
  }
  return null;
}

describe('Full catalog counts & validity', () => {
  it('contains exact 30 monsters, 7 bosses, 38 spells (24 slow, 10 fast, 4 bonus), and 30 drunks', () => {
    const cat = getCardCatalog();
    expect(validateCardCatalog(cat)).toEqual([]);
    expect(cat.monsters).toHaveLength(30);
    expect(cat.bosses).toHaveLength(7);
    expect(cat.spells).toHaveLength(38);
    expect(cat.spells.filter((s) => s.speed === 'slow')).toHaveLength(24);
    expect(cat.spells.filter((s) => s.speed === 'fast')).toHaveLength(10);
    expect(cat.spells.filter((s) => s.speed === 'bonus')).toHaveLength(4);
    expect(cat.drunks).toHaveLength(30);
  });
});

describe('Game Variants', () => {
  it('Drinking Mode counts HP right-to-left and supports non-alcoholic option', () => {
    const rng = createSeededRng(501);
    let state = createInitialGameState(
      makePlayers(2),
      {
        drinkingMode: true,
        drinkConfig: {
          red: { drinkName: 'Chupito', sips: 1 },
          yellow: { drinkName: 'Cerveza', sips: 3 },
          green: { drinkName: 'Refresco', sips: 1 },
          nonAlcoholic: true,
        },
      },
      rng
    );

    // Jelly Shot has hpColors: ['red', 'yellow', 'green'] -> right-to-left 1st hit is 'green', 2nd is 'yellow'
    state.dungeon = [
      {
        instanceId: 'e1',
        cardId: 'monster_orc_bartender', // ['red', 'yellow', 'green']
        damage: 0,
        protectedThisTurn: false,
        attacksThisTurn: 0,
        lastAttackedTurn: null,
        attackStreak: 0,
      },
    ];
    const active = state.players[state.activePlayerIndex];
    active.hand = ['spell_bitter_shot_1']; // 2 damage -> hits 'green' (idx 2) and 'yellow' (idx 1)

    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: 'e1' },
      rng
    );
    state = applyAction(
      state,
      { type: 'PLAY_SPELL', playerId: active.id, cardId: 'spell_bitter_shot_1', timestamp: 10 },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);

    const drinkEv = state.events.find((e) => e.type === 'DRINK_PROMPT');
    expect(drinkEv?.drinkPrompt?.items).toEqual([
      { color: 'green', drinkName: 'Refresco (sin alcohol)', sips: 1 },
      { color: 'yellow', drinkName: 'Cerveza (sin alcohol)', sips: 3 },
    ]);
  });

  it('Triple Boss reveals all 3 bosses when first appears and only ends when all 3 die', () => {
    const rng = createSeededRng(777);
    let state = createInitialGameState(makePlayers(2), { tripleBoss: true }, rng);
    expect(state.bossReserve).toHaveLength(2);
    const firstBossId = state.monsterDeck[state.monsterDeck.length - 1];
    expect(getEnemyById(firstBossId).type).toBe('boss');

    // Fast-forward to last monster before boss
    state.monsterDeck = [firstBossId];
    state.dungeon = [
      {
        instanceId: 'm_last',
        cardId: 'monster_goblin_tonic',
        damage: 0,
        protectedThisTurn: false,
        attacksThisTurn: 0,
        lastAttackedTurn: null,
        attackStreak: 0,
      },
      {
        instanceId: 'm_alive',
        cardId: 'monster_bourbon_golem',
        damage: 0,
        protectedThisTurn: false,
        attacksThisTurn: 0,
        lastAttackedTurn: null,
        attackStreak: 0,
      },
    ];

    const p1 = state.players[state.activePlayerIndex];
    p1.hand = [];
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: p1.id, enemyInstanceId: 'm_last' },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);

    // On p2's turn start, dungeon replenished -> 1st boss revealed -> living monster discarded -> 3 bosses in dungeon!
    expect(state.dungeon).toHaveLength(3);
    expect(state.dungeon.every((d) => getEnemyById(d.cardId).type === 'boss')).toBe(true);
    expect(state.boxRemoved).toContain('monster_bourbon_golem');

    // Kill boss 1 -> game NOT over yet
    state.dungeon[0].damage = getEnemyById(state.dungeon[0].cardId).hp - 1;
    let active = state.players[state.activePlayerIndex];
    active.hand = [];
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: state.dungeon[0].instanceId },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
    expect(state.phase).not.toBe('GAME_OVER');
    expect(state.dungeon).toHaveLength(2);

    // Kill boss 2 -> still not over
    state.dungeon[0].damage = getEnemyById(state.dungeon[0].cardId).hp - 1;
    active = state.players[state.activePlayerIndex];
    active.hand = [];
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: state.dungeon[0].instanceId },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
    expect(state.phase).not.toBe('GAME_OVER');
    expect(state.dungeon).toHaveLength(1);

    // Kill boss 3 -> GAME_OVER!
    state.dungeon[0].damage = getEnemyById(state.dungeon[0].cardId).hp - 1;
    active = state.players[state.activePlayerIndex];
    active.hand = [];
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: state.dungeon[0].instanceId },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
    expect(state.phase).toBe('GAME_OVER');
  });

  it('Serious Eurogamer disables drunk cards and rejects drunk penalties', () => {
    const rng = createSeededRng(888);
    const state = createInitialGameState(makePlayers(3), { seriousEurogamer: true }, rng);
    for (const p of state.players) {
      expect(p.activeDrunkCardId).toBeNull();
    }
    expect(
      validateAction(state, { type: 'PENALIZE_DRUNK', targetPlayerId: 'p1' }).valid
    ).toBe(false);
  });
});

describe('Automated Random Bot Simulation (deadlock-free check)', () => {
  it(
    'completes 240 simulated games across 2-6 players and all variants without deadlocks',
    () => {
      const configs: Array<Partial<GameVariants>> = [
        {},
        { drinkingMode: true },
        { tripleBoss: true },
        { seriousEurogamer: true },
      ];

      let totalGames = 0;
      for (const playerCount of [2, 3, 4, 5, 6]) {
        for (const variant of configs) {
          for (let i = 0; i < 12; i++) {
            const finalState = runBotGame(playerCount, variant, 1000 + totalGames);
            expect(finalState.phase).toBe('GAME_OVER');
            expect(finalState.scores).not.toBeNull();
            expect(finalState.winnerIds.length).toBeGreaterThanOrEqual(1);
            totalGames += 1;
          }
        }
      }
      expect(totalGames).toBe(240);
    },
    30000
  );
});
