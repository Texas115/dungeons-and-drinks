import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createSeededRng,
  getEnemyById,
  MONSTER_DECK_SIZE_BY_PLAYERS,
  projectStateForPlayer,
  validateAction,
  validateCardCatalog,
  type DungeonEnemy,
  type GameState,
  type SetupPlayerInput,
} from '../../index.js';

function makePlayers(count: number): SetupPlayerInput[] {
  const colors = ['amber', 'crimson', 'emerald', 'cobalt', 'violet', 'teal'] as const;
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Jugador ${i + 1}`,
    color: colors[i],
  }));
}

function makeDungeonSlot(instanceId: string, cardId: string, damage = 0): DungeonEnemy {
  return {
    instanceId,
    cardId,
    damage,
    protectedThisTurn: false,
    attacksThisTurn: 0,
    lastAttackedTurn: null,
    attackStreak: 0,
  };
}

describe('Card catalog validation', () => {
  it('validates all cards have matching hpColors and unique ids', () => {
    expect(validateCardCatalog()).toEqual([]);
  });
});

describe('Setup by player count', () => {
  it.each([
    [2, 8],
    [3, 10],
    [4, 12],
    [5, 14],
    [6, 16],
  ])('for %i players uses %i monsters + 1 boss at bottom', (count, expectedMonsters) => {
    const rng = createSeededRng(100 + count);
    const state = createInitialGameState(makePlayers(count), {}, rng);

    expect(MONSTER_DECK_SIZE_BY_PLAYERS[count]).toBe(expectedMonsters);
    // 3 cards revealed into dungeon from monsterDeck -> remaining = expectedMonsters + 1 (boss) - 3
    expect(state.dungeon).toHaveLength(3);
    expect(state.monsterDeck).toHaveLength(expectedMonsters + 1 - 3);

    // Bottom card in monsterDeck must be a boss
    const bottomId = state.monsterDeck[state.monsterDeck.length - 1];
    expect(getEnemyById(bottomId).type).toBe('boss');

    // Every player starts with 3 spells, active player drew at least 1 more for Turn 1 (plus any onReveal draws)
    state.players.forEach((p, idx) => {
      if (idx === state.activePlayerIndex) {
        expect(p.hand.length).toBeGreaterThanOrEqual(4);
      } else {
        expect(p.hand).toHaveLength(3);
      }
      expect(p.activeDrunkCardId).not.toBeNull();
    });
  });
});

describe('Turn structure, spells, and stack resolution', () => {
  it('rejects SLOW spells out of turn and BONUS spells anytime', () => {
    const rng = createSeededRng(42);
    const state = createInitialGameState(makePlayers(2), {}, rng);
    const active = state.players[state.activePlayerIndex];
    const other = state.players[(state.activePlayerIndex + 1) % 2];

    active.hand = ['spell_designated_driver_1', 'spell_bitter_shot_1'];
    other.hand = ['spell_bitter_shot_2', 'spell_vip_1'];

    // Bonus cannot be played
    expect(
      validateAction(state, {
        type: 'PLAY_SPELL',
        playerId: active.id,
        cardId: 'spell_designated_driver_1',
      }).valid
    ).toBe(false);

    // Active declares attack -> enters SPELL_WINDOW
    const afterTarget = applyAction(
      state,
      {
        type: 'SELECT_ATTACK_TARGET',
        playerId: active.id,
        enemyInstanceId: state.dungeon[0].instanceId,
      },
      rng
    );
    expect(afterTarget.phase).toBe('SPELL_WINDOW');

    // Other player cannot play SLOW spell
    expect(
      validateAction(afterTarget, {
        type: 'PLAY_SPELL',
        playerId: other.id,
        cardId: 'spell_bitter_shot_2',
      }).valid
    ).toBe(false);

    // Other player CAN play FAST spell (VIP)
    expect(
      validateAction(afterTarget, {
        type: 'PLAY_SPELL',
        playerId: other.id,
        cardId: 'spell_vip_1',
        targetEnemyInstanceId: afterTarget.dungeon[0].instanceId,
      }).valid
    ).toBe(true);
  });

  it('combines Bitter Shot (+1) + After Office (x2) for 4 total damage', () => {
    const rng = createSeededRng(7);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [makeDungeonSlot('e1', 'monster_bourbon_golem')]; // 4 HP
    const active = state.players[state.activePlayerIndex];
    const other = state.players[(state.activePlayerIndex + 1) % 2];
    active.hand = ['spell_bitter_shot_1', 'spell_after_office_1'];

    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: 'e1' },
      rng
    );
    state = applyAction(
      state,
      { type: 'PLAY_SPELL', playerId: active.id, cardId: 'spell_bitter_shot_1', timestamp: 100 },
      rng
    );
    state = applyAction(
      state,
      { type: 'PLAY_SPELL', playerId: active.id, cardId: 'spell_after_office_1', timestamp: 200 },
      rng
    );
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: active.id }, rng);
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: other.id }, rng);

    // 4 HP Bourbon Golem should be defeated in one 4-damage hit!
    expect(active.id).toBe(state.players.find((p) => p.defeatedEnemies.includes('monster_bourbon_golem'))?.id);
  });

  it('resolves spells in timestamp arrival order and Alcoholemia cancels target spell', () => {
    const rng = createSeededRng(9);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [makeDungeonSlot('e1', 'monster_orc_bartender')]; // 3 HP
    const active = state.players[state.activePlayerIndex];
    const other = state.players[(state.activePlayerIndex + 1) % 2];

    active.hand = ['spell_bitter_shot_1'];
    other.hand = ['spell_blood_alcohol_1'];

    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: 'e1' },
      rng
    );
    state = applyAction(
      state,
      { type: 'PLAY_SPELL', playerId: active.id, cardId: 'spell_bitter_shot_1', timestamp: 100 },
      rng
    );
    const pendingId = state.spellStack[0].instanceId;
    state = applyAction(
      state,
      {
        type: 'PLAY_SPELL',
        playerId: other.id,
        cardId: 'spell_blood_alcohol_1',
        targetSpellInstanceId: pendingId,
        timestamp: 200,
      },
      rng
    );
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: active.id }, rng);
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: other.id }, rng);

    // Cancelled Bitter Shot -> only 1 base damage dealt
    expect(state.dungeon[0].damage).toBe(1);
  });

  it('handles VIP protection making declared attack fail (0 damage)', () => {
    const rng = createSeededRng(11);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [makeDungeonSlot('e1', 'monster_goblin_tonic')]; // 1 HP
    const active = state.players[state.activePlayerIndex];
    const other = state.players[(state.activePlayerIndex + 1) % 2];
    other.hand = ['spell_vip_1'];

    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: 'e1' },
      rng
    );
    state = applyAction(
      state,
      {
        type: 'PLAY_SPELL',
        playerId: other.id,
        cardId: 'spell_vip_1',
        targetEnemyInstanceId: 'e1',
        timestamp: 150,
      },
      rng
    );
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: active.id }, rng);
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: other.id }, rng);

    // Goblin Tonic should survive with 0 damage because VIP protected it
    expect(state.dungeon.find((d) => d.instanceId === 'e1')?.damage).toBe(0);
  });

  it('handles Blurred Vision skipping next attack and Cheers stealing a card', () => {
    const rng = createSeededRng(13);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [makeDungeonSlot('e1', 'monster_bourbon_golem')];
    const pA = state.players[state.activePlayerIndex];
    const pB = state.players[(state.activePlayerIndex + 1) % 2];

    pA.hand = ['spell_blurred_vision_1', 'spell_cheers_1'];
    pB.hand = ['spell_vip_1', 'spell_after_office_1'];

    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: pA.id, enemyInstanceId: 'e1' },
      rng
    );
    state = applyAction(
      state,
      {
        type: 'PLAY_SPELL',
        playerId: pA.id,
        cardId: 'spell_blurred_vision_1',
        targetPlayerId: pB.id,
        timestamp: 100,
      },
      rng
    );
    state = applyAction(
      state,
      {
        type: 'PLAY_SPELL',
        playerId: pA.id,
        cardId: 'spell_cheers_1',
        targetPlayerId: pB.id,
        timestamp: 200,
      },
      rng
    );
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: pA.id }, rng);
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: pB.id }, rng);

    // pA stole 1 card from pB (pB had 2 -> 1 left), and now it is pB's turn with 0 attacksRemaining
    const pBAfter = state.players.find((p) => p.id === pB.id)!;
    expect(pBAfter.hand).toHaveLength(2); // 1 left + 1 drawn at turn start
    expect(state.attacksRemaining).toBe(0);
    expect(
      validateAction(state, {
        type: 'SELECT_ATTACK_TARGET',
        playerId: pB.id,
        enemyInstanceId: 'e1',
      }).valid
    ).toBe(false);
    expect(
      validateAction(state, {
        type: 'SKIP_ATTACK',
        playerId: pB.id,
      }).valid
    ).toBe(true);
  });

  it('handles Bacchanal replacing a Monster from the box', () => {
    const rng = createSeededRng(17);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [makeDungeonSlot('e1', 'monster_goblin_tonic')];
    const active = state.players[state.activePlayerIndex];
    active.hand = ['spell_bacchanal_1'];

    state = applyAction(
      state,
      {
        type: 'PLAY_SPELL',
        playerId: active.id,
        cardId: 'spell_bacchanal_1',
        targetEnemyInstanceId: 'e1',
      },
      rng
    );
    const other = state.players[(state.activePlayerIndex + 1) % 2];
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: active.id }, rng);
    state = applyAction(state, { type: 'PASS_SPELL_WINDOW', playerId: other.id }, rng);

    expect(state.dungeon[0].cardId).not.toBe('monster_goblin_tonic');
    expect(state.boxRemoved).toContain('monster_goblin_tonic');
    expect(state.phase).toBe('ATTACK_TARGET');
  });
});

describe('Known Monster & Boss abilities', () => {
  it('Sirentini draws 1 spell on death; Witchsky silences killer until next turn', () => {
    const rng = createSeededRng(21);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [
      makeDungeonSlot('s1', 'monster_sirentini', 1), // 2 HP, 1 dmg -> dies on next hit
      makeDungeonSlot('w1', 'monster_witchsky', 1), // 2 HP, 1 dmg
    ];
    const p1 = state.players[state.activePlayerIndex];
    const p2 = state.players[(state.activePlayerIndex + 1) % 2];
    p1.hand = [];

    // Kill Sirentini
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: p1.id, enemyInstanceId: 's1' },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);

    expect(state.players.find((p) => p.id === p1.id)!.hand).toHaveLength(1); // drew 1 from Sirentini

    // p2's turn: kill Witchsky
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: p2.id, enemyInstanceId: 'w1' },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);

    expect(state.players.find((p) => p.id === p2.id)!.silencedUntilNextTurn).toBe(true);
  });

  it('Jelly Shot restricts target to lowest-score player(s); Birra Barbara doubles lowest-score damage', () => {
    const rng = createSeededRng(23);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [
      makeDungeonSlot('j1', 'monster_jelly_shot'),
      makeDungeonSlot('b1', 'monster_birra_barbara'),
    ];
    const p1 = state.players[state.activePlayerIndex];
    const p2 = state.players[(state.activePlayerIndex + 1) % 2];
    p1.hand = ['spell_vip_1'];
    p1.defeatedEnemies = ['monster_sirentini']; // 1 star
    p2.defeatedEnemies = []; // 0 stars -> p2 is lowest

    expect(
      validateAction(state, {
        type: 'SELECT_ATTACK_TARGET',
        playerId: p1.id,
        enemyInstanceId: 'j1',
      }).valid
    ).toBe(false);

    // p1 attacks Birra Barbara -> not lowest, deals 1 damage
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: p1.id, enemyInstanceId: 'b1' },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
    expect(state.dungeon.find((d) => d.instanceId === 'b1')!.damage).toBe(1);

    // Now p2's turn: p2 IS lowest -> can attack Jelly Shot, AND deals 2 dmg to Birra Barbara!
    expect(
      validateAction(state, {
        type: 'SELECT_ATTACK_TARGET',
        playerId: p2.id,
        enemyInstanceId: 'j1',
      }).valid
    ).toBe(true);
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: p2.id, enemyInstanceId: 'b1' },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
    // 1 + 2 = 3 HP -> Birra Barbara defeated!
    expect(state.players.find((p) => p.id === p2.id)!.defeatedEnemies).toContain(
      'monster_birra_barbara'
    );
  });

  it('Daiquirombie doubles damage on consecutive turns (1 -> 2 -> 4)', () => {
    const rng = createSeededRng(25);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [
      makeDungeonSlot('d1', 'monster_daiquirombie'), // 4 HP
      makeDungeonSlot('g1', 'monster_bourbon_golem'),
    ];

    // Turn 1: hit Daiquirombie -> 1 damage
    let active = state.players[state.activePlayerIndex];
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: 'd1' },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
    if (state.phase === 'DISCARD_EXCESS') {
      state = applyAction(
        state,
        { type: 'DISCARD_SPELL', playerId: active.id, cardId: state.players[state.activePlayerIndex].hand[0] },
        rng
      );
    }
    expect(state.dungeon.find((d) => d.instanceId === 'd1')!.damage).toBe(1);

    // Turn 2 (consecutive): hit Daiquirombie -> +2 damage (total 3)
    active = state.players[state.activePlayerIndex];
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: 'd1' },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
    expect(state.dungeon.find((d) => d.instanceId === 'd1')!.damage).toBe(3);
  });

  it('Ghoula Libre is immune to spells and takes max 1 damage per attack', () => {
    const rng = createSeededRng(27);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [makeDungeonSlot('gh1', 'monster_ghoula_libre')]; // 3 HP
    const active = state.players[state.activePlayerIndex];
    active.hand = ['spell_after_office_1', 'spell_bitter_shot_1', 'spell_vip_1'];

    // Cannot target Ghoula Libre with VIP
    expect(
      validateAction(state, {
        type: 'PLAY_SPELL',
        playerId: active.id,
        cardId: 'spell_vip_1',
        targetEnemyInstanceId: 'gh1',
      }).valid
    ).toBe(false);

    // Play After Office + Bitter Shot -> Ghoula Libre STILL takes only 1 damage
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: 'gh1' },
      rng
    );
    state = applyAction(
      state,
      { type: 'PLAY_SPELL', playerId: active.id, cardId: 'spell_after_office_1', timestamp: 10 },
      rng
    );
    state = applyAction(
      state,
      { type: 'PLAY_SPELL', playerId: active.id, cardId: 'spell_bitter_shot_1', timestamp: 20 },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);

    expect(state.dungeon[0].damage).toBe(1);
  });

  it('Demonhatten passes hands right; Champangel heals other Monsters but not Bosses', () => {
    const rng = createSeededRng(31);
    let state = createInitialGameState(makePlayers(3), {}, rng);
    state.players[0].hand = ['spell_vip_1'];
    state.players[1].hand = ['spell_cheers_1'];
    state.players[2].hand = ['spell_bitter_shot_1'];

    // Set up dungeon with 1 damaged monster, 1 damaged boss (for Triple Boss check), and Demonhatten + Champangel next in deck
    state.dungeon = [
      makeDungeonSlot('m1', 'monster_bourbon_golem', 3),
      makeDungeonSlot('b_other', 'boss_kraken_rum', 2),
    ];
    state.monsterDeck = ['boss_champangel', 'boss_demonhatten'];
    state.variants.tripleBoss = false;

    // Advance turn to trigger replenishDungeon on Turn Start
    const active = state.players[state.activePlayerIndex];
    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: active.id, enemyInstanceId: 'm1' },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
    // m1 was at 3 damage + 1 = 4 -> defeated! Dungeon now has 1 card (b_other), so replenish draws 2: Champangel & Demonhatten!
    // Champangel heals all Monsters (none left) and NOT b_other (still 2 damage)
    expect(state.dungeon.find((d) => d.instanceId === 'b_other')!.damage).toBe(2);

    // Wait: let's test Demonhatten passing hands right cleanly in isolation too
    const state2: GameState = createInitialGameState(makePlayers(3), {}, rng);
    state2.players[0].hand = ['spell_vip_1'];
    state2.players[1].hand = ['spell_cheers_1'];
    state2.players[2].hand = ['spell_bitter_shot_1'];
    state2.dungeon = [
      makeDungeonSlot('m1', 'monster_goblin_tonic', 0),
      makeDungeonSlot('m2', 'monster_gin_gremlin', 0),
    ];
    state2.monsterDeck = ['boss_demonhatten'];
    // Force active player to be p1 (index 0) and kill m1
    state2.activePlayerIndex = 0;
    let s2 = applyAction(
      state2,
      { type: 'SELECT_ATTACK_TARGET', playerId: 'p1', enemyInstanceId: 'm1' },
      rng
    );
    s2 = applyAction(s2, { type: 'RESOLVE_SPELL_WINDOW' }, rng);
    // Now turn advances to p2 (index 1), replenish reveals Demonhatten -> hands pass right (p0->p2, p1->p0, p2->p1), then p2 draws 1 spell!
    expect(s2.players[0].hand).toContain('spell_cheers_1');
    expect(s2.players[2].hand).toContain('spell_vip_1');
    expect(s2.players[1].hand).toContain('spell_bitter_shot_1');
  });
});

describe('Boss defeat, final scoring, and secret hand projection', () => {
  it('ends game immediately when Boss is defeated and computes accurate scores', () => {
    const rng = createSeededRng(99);
    let state = createInitialGameState(makePlayers(2), {}, rng);
    state.dungeon = [
      makeDungeonSlot('boss1', 'boss_champangel', 4), // 5 HP -> dies on 1 dmg
      makeDungeonSlot('m1', 'monster_bourbon_golem', 0),
    ];
    const p1 = state.players[state.activePlayerIndex];
    const p2 = state.players[(state.activePlayerIndex + 1) % 2];
    p1.defeatedEnemies = ['monster_sirentini']; // 1 star
    p1.hand = ['spell_designated_driver_1']; // +1 bonus
    p1.failedDrunkCards = ['drunk_lisp']; // -1 penalty

    p2.defeatedEnemies = ['monster_orc_bartender']; // 2 stars
    p2.hand = ['spell_lost_driver_1']; // -1 bonus
    p2.failedDrunkCards = [];

    state = applyAction(
      state,
      { type: 'SELECT_ATTACK_TARGET', playerId: p1.id, enemyInstanceId: 'boss1' },
      rng
    );
    state = applyAction(state, { type: 'RESOLVE_SPELL_WINDOW' }, rng);

    expect(state.phase).toBe('GAME_OVER');
    expect(state.dungeon).toHaveLength(0);
    // p1: 1 (sirentini) + 5 (champangel) + 1 (designated driver) - 1 (failed drunk) = 6
    // p2: 2 (orc) - 1 (lost driver) = 1
    const p1Score = state.scores!.find((s) => s.playerId === p1.id)!;
    const p2Score = state.scores!.find((s) => s.playerId === p2.id)!;
    expect(p1Score.total).toBe(6);
    expect(p2Score.total).toBe(1);
    expect(state.winnerIds).toEqual([p1.id]);

    // Projection hides p1 hand from p2 and hides monsterDeck
    const viewForP2 = projectStateForPlayer(state, p2.id);
    const p1Public = viewForP2.players.find((p) => p.id === p1.id)!;
    const p2Public = viewForP2.players.find((p) => p.id === p2.id)!;
    expect(p1Public.hand).toBeNull();
    expect(p1Public.spellCount).toBe(1);
    expect(p2Public.hand).toEqual(['spell_lost_driver_1']);
  });
});
