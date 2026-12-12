import { getEnemyById, getSpellById } from './cards.js';
import type { Rng } from './rng.js';
import { getLowestScorePlayerIds } from './scoring.js';
import type {
  DrinkPromptEvent,
  DungeonEnemy,
  EffectDescriptor,
  GameEvent,
  GameState,
  PendingSpell,
  PlayerState,
} from './types.js';

export function pushEvent(
  state: GameState,
  partial: Omit<GameEvent, 'id' | 'turn'>
): void {
  state.nextInstanceSeq += 1;
  state.events.push({
    id: `ev_${state.turnNumber}_${state.nextInstanceSeq}`,
    turn: state.turnNumber,
    ...partial,
  });
  if (state.events.length > 120) {
    state.events.splice(0, state.events.length - 120);
  }
}

export function canPlayerAttackEnemy(
  state: GameState,
  playerId: string,
  enemy: DungeonEnemy
): boolean {
  return getAttackBlockReason(state, playerId, enemy) === null;
}

export function getAttackBlockReason(
  state: GameState,
  playerId: string,
  enemy: DungeonEnemy
): string | null {
  if (enemy.protectedThisTurn) {
    return 'Protegido por VIP este turno';
  }
  const def = getEnemyById(enemy.cardId);
  for (const eff of def.effects) {
    if (eff.kind === 'restrict_attacker_lowest_score') {
      const lowest = getLowestScorePlayerIds(state.players);
      if (!lowest.has(playerId)) {
        return 'Solo puede atacarlo el jugador con menos puntos';
      }
    }
    if (eff.kind === 'ghoula_immunity') {
      if (enemy.attacksThisTurn >= 1) {
        return 'Ghoula Libre solo puede ser atacada 1 vez por turno';
      }
    }
  }
  return null;
}

export function isEnemyImmuneToSpells(enemy: DungeonEnemy): boolean {
  const def = getEnemyById(enemy.cardId);
  return def.effects.some((e) => e.kind === 'ghoula_immunity');
}

export function drawSpells(
  state: GameState,
  playerId: string,
  count: number,
  rng: Rng
): number {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return 0;

  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (state.spellDeck.length === 0 && state.spellDiscard.length > 0) {
      state.spellDeck = rng.shuffle(state.spellDiscard);
      state.spellDiscard = [];
    }
    const cardId = state.spellDeck.shift();
    if (!cardId) break;
    player.hand.push(cardId);
    drawn += 1;
  }

  if (drawn > 0) {
    pushEvent(state, {
      type: 'SPELL_DRAWN',
      actorId: player.id,
      messageKey: 'events.spellDrawn',
      params: { player: player.name, count: drawn },
    });
  }
  return drawn;
}

export function drawDrunkCardForPlayer(
  state: GameState,
  playerId: string,
  rng: Rng,
  discardExisting: boolean
): void {
  if (state.variants.seriousEurogamer) return;
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return;

  if (discardExisting && player.activeDrunkCardId) {
    state.drunkDiscard.push(player.activeDrunkCardId);
    player.activeDrunkCardId = null;
  }

  if (player.activeDrunkCardId !== null) return;

  if (state.drunkDeck.length === 0 && state.drunkDiscard.length > 0) {
    state.drunkDeck = rng.shuffle(state.drunkDiscard);
    state.drunkDiscard = [];
  }
  const nextDrunk = state.drunkDeck.shift() ?? null;
  player.activeDrunkCardId = nextDrunk;
  if (nextDrunk) {
    pushEvent(state, {
      type: 'DRUNK_DRAWN',
      actorId: player.id,
      messageKey: 'events.drunkDrawn',
      params: { player: player.name, cardId: nextDrunk },
    });
  }
}

export function passAllHands(
  state: GameState,
  direction: 'right' | 'left'
): void {
  const n = state.players.length;
  if (n <= 1) return;
  const snapshot = state.players.map((p) => [...p.hand]);
  for (let i = 0; i < n; i++) {
    // Turn order is clockwise (+1 = left). Passing right is -1; passing left is +1.
    const targetIdx = direction === 'right' ? (i - 1 + n) % n : (i + 1) % n;
    state.players[targetIdx].hand = snapshot[i];
  }
}

export function applyHealDungeon(
  state: GameState,
  sourceInstanceId: string | null,
  target: 'other_monsters' | 'all_monsters' | 'self',
  amount: number | 'all'
): void {
  for (const enemy of state.dungeon) {
    const def = getEnemyById(enemy.cardId);
    if (target === 'self') {
      if (enemy.instanceId !== sourceInstanceId) continue;
    } else if (target === 'other_monsters') {
      if (enemy.instanceId === sourceInstanceId) continue;
      if (def.type !== 'monster') continue;
    } else if (target === 'all_monsters') {
      if (def.type !== 'monster') continue;
    }

    if (amount === 'all') {
      enemy.damage = 0;
    } else {
      enemy.damage = Math.max(0, enemy.damage - amount);
    }
  }
}

export function replenishDungeon(state: GameState, rng: Rng): void {
  const activePlayer = state.players[state.activePlayerIndex];
  const newlyRevealed: DungeonEnemy[] = [];

  while (state.dungeon.length < 3 && state.monsterDeck.length > 0) {
    const nextCardId = state.monsterDeck.shift()!;
    const def = getEnemyById(nextCardId);

    if (
      def.type === 'boss' &&
      state.variants.tripleBoss &&
      state.bossReserve.length > 0
    ) {
      // Discard all living monsters in the Dungeon
      const livingMonsters = state.dungeon.filter(
        (d) => getEnemyById(d.cardId).type === 'monster'
      );
      for (const m of livingMonsters) {
        state.boxRemoved.push(m.cardId);
      }
      state.dungeon = state.dungeon.filter(
        (d) => getEnemyById(d.cardId).type === 'boss'
      );

      const bossIdsToAdd = [nextCardId, ...state.bossReserve];
      state.bossReserve = [];

      pushEvent(state, {
        type: 'TRIPLE_BOSS_TRIGGERED',
        messageKey: 'events.tripleBossTriggered',
      });

      for (const bId of bossIdsToAdd) {
        if (state.dungeon.length >= 3) break;
        state.nextInstanceSeq += 1;
        const bossSlot: DungeonEnemy = {
          instanceId: `en_${state.nextInstanceSeq}`,
          cardId: bId,
          damage: 0,
          protectedThisTurn: false,
          attacksThisTurn: 0,
          lastAttackedTurn: null,
          attackStreak: 0,
        };
        state.dungeon.push(bossSlot);
        newlyRevealed.push(bossSlot);
      }
      break;
    }

    state.nextInstanceSeq += 1;
    const slot: DungeonEnemy = {
      instanceId: `en_${state.nextInstanceSeq}`,
      cardId: nextCardId,
      damage: 0,
      protectedThisTurn: false,
      attacksThisTurn: 0,
      lastAttackedTurn: null,
      attackStreak: 0,
    };
    state.dungeon.push(slot);
    newlyRevealed.push(slot);
  }

  for (const enemy of newlyRevealed) {
    const def = getEnemyById(enemy.cardId);
    pushEvent(state, {
      type: 'ENEMY_REVEALED',
      messageKey: 'events.enemyRevealed',
      params: { enemy: def.name, isBoss: def.type === 'boss' ? 1 : 0 },
    });

    if (def.trigger === 'onReveal') {
      for (const eff of def.effects) {
        executeEnemyTriggerEffect(state, eff, enemy, activePlayer?.id ?? null, rng);
      }
    }
  }
}

function executeEnemyTriggerEffect(
  state: GameState,
  eff: EffectDescriptor,
  sourceEnemy: DungeonEnemy,
  playerId: string | null,
  rng: Rng
): void {
  switch (eff.kind) {
    case 'draw_spells': {
      const targetId =
        eff.target === 'killer' || eff.target === 'active_player'
          ? playerId
          : playerId;
      if (targetId) {
        drawSpells(state, targetId, eff.count, rng);
      }
      break;
    }
    case 'heal_dungeon': {
      applyHealDungeon(state, sourceEnemy.instanceId, eff.target, eff.amount);
      break;
    }
    case 'pass_hands': {
      passAllHands(state, eff.direction);
      break;
    }
    case 'silence_killer': {
      if (playerId) {
        const killer = state.players.find((p) => p.id === playerId);
        if (killer) killer.silencedUntilNextTurn = true;
      }
      break;
    }
    case 'damage_dungeon': {
      if (eff.target === 'all_monsters') {
        const targets = state.dungeon
          .filter((d) => getEnemyById(d.cardId).type === 'monster')
          .map((d) => d.instanceId);
        for (const tId of targets) {
          const targetSlot = state.dungeon.find((d) => d.instanceId === tId);
          if (!targetSlot || isEnemyImmuneToSpells(targetSlot)) continue;
          applyDamageToEnemy(state, targetSlot, eff.amount, playerId, false, rng);
        }
      }
      break;
    }
    default:
      break;
  }
}

export function applyDamageToEnemy(
  state: GameState,
  enemy: DungeonEnemy,
  amount: number,
  attackerId: string | null,
  triggerDrinkPrompt: boolean,
  rng: Rng
): boolean {
  if (amount <= 0) return false;
  const def = getEnemyById(enemy.cardId);
  const prevDamage = enemy.damage;
  enemy.damage += amount;

  const actor = attackerId
    ? state.players.find((p) => p.id === attackerId)
    : undefined;

  pushEvent(state, {
    type: 'DAMAGE_DEALT',
    actorId: attackerId ?? undefined,
    messageKey: 'events.damageDealt',
    params: {
      player: actor?.name ?? '',
      enemy: def.name,
      amount,
    },
  });

  if (triggerDrinkPrompt && state.variants.drinkingMode && actor) {
    const startIdx = prevDamage;
    const endIdx = Math.min(def.hp, enemy.damage);
    const items: DrinkPromptEvent['items'] = [];
    for (let k = startIdx; k < endIdx; k++) {
      // HP is counted right-to-left
      const color = def.hpColors[def.hp - 1 - k];
      const rule = state.variants.drinkConfig[color];
      if (rule && rule.sips > 0) {
        items.push({
          color,
          drinkName: state.variants.drinkConfig.nonAlcoholic
            ? `${rule.drinkName} (sin alcohol)`
            : rule.drinkName,
          sips: rule.sips,
        });
      }
    }
    if (items.length > 0) {
      pushEvent(state, {
        type: 'DRINK_PROMPT',
        actorId: actor.id,
        messageKey: 'events.drinkPrompt',
        params: { player: actor.name, enemy: def.name },
        drinkPrompt: {
          playerId: actor.id,
          playerName: actor.name,
          enemyName: def.name,
          items,
        },
      });
    }
  }

  if (enemy.damage >= def.hp) {
    handleEnemyDefeated(state, enemy, attackerId, rng);
    return true;
  }
  return false;
}

export function handleEnemyDefeated(
  state: GameState,
  enemy: DungeonEnemy,
  killerId: string | null,
  rng: Rng
): void {
  const idx = state.dungeon.findIndex((d) => d.instanceId === enemy.instanceId);
  if (idx === -1) return;
  state.dungeon.splice(idx, 1);

  const def = getEnemyById(enemy.cardId);
  const killer: PlayerState | undefined = killerId
    ? state.players.find((p) => p.id === killerId)
    : state.players[state.activePlayerIndex];

  if (killer) {
    killer.defeatedEnemies.push(enemy.cardId);
  }

  if (def.type === 'boss') {
    pushEvent(state, {
      type: 'BOSS_DEFEATED',
      actorId: killer?.id,
      messageKey: 'events.bossDefeated',
      params: { player: killer?.name ?? '', boss: def.name, stars: def.stars, cardId: def.id },
    });
  } else {
    pushEvent(state, {
      type: 'ENEMY_DEFEATED',
      actorId: killer?.id,
      messageKey: 'events.enemyDefeated',
      params: { player: killer?.name ?? '', enemy: def.name, stars: def.stars, cardId: def.id },
    });
  }

  // Cycle killer's Drunk card
  if (killer && !state.variants.seriousEurogamer) {
    drawDrunkCardForPlayer(state, killer.id, rng, true);
  }

  // Activate onDeath abilities
  if (def.trigger === 'onDeath') {
    for (const eff of def.effects) {
      executeEnemyTriggerEffect(state, eff, enemy, killer?.id ?? null, rng);
    }
  }

  // Check if Boss defeat ends the game
  if (def.type === 'boss') {
    const remainingBossesInDungeon = state.dungeon.some(
      (d) => getEnemyById(d.cardId).type === 'boss'
    );
    const remainingBossesInDeck = state.monsterDeck.some(
      (id) => getEnemyById(id).type === 'boss'
    );
    const remainingBossReserve = state.bossReserve.length > 0;

    if (
      !state.variants.tripleBoss ||
      (!remainingBossesInDungeon && !remainingBossesInDeck && !remainingBossReserve)
    ) {
      // Return remaining monsters in Dungeon to box
      for (const rem of state.dungeon) {
        if (getEnemyById(rem.cardId).type === 'monster') {
          state.boxRemoved.push(rem.cardId);
        }
      }
      state.dungeon = [];
      state.phase = 'GAME_OVER';
    }
  }
}

export function resolvePendingSpell(
  state: GameState,
  pending: PendingSpell,
  rng: Rng
): void {
  const spell = getSpellById(pending.cardId);
  const caster = state.players.find((p) => p.id === pending.casterId);
  if (!caster) return;

  if (pending.cancelled) {
    pushEvent(state, {
      type: 'SPELL_CANCELLED',
      actorId: caster.id,
      messageKey: 'events.spellCancelled',
      params: { spell: spell.name, player: caster.name },
    });
    return;
  }

  for (const eff of spell.effects) {
    switch (eff.kind) {
      case 'draw_spells': {
        drawSpells(state, caster.id, eff.count, rng);
        break;
      }
      case 'modify_attack_damage': {
        state.damageMods.push({
          casterId: caster.id,
          kind: 'add',
          value: eff.delta,
          expiresAt: 'end_of_turn',
        });
        break;
      }
      case 'multiply_attack_damage': {
        state.damageMods.push({
          casterId: caster.id,
          kind: 'multiply',
          value: eff.factor,
          expiresAt: eff.scope === 'until_caster_next_turn' ? 'until_caster_next_turn' : 'end_of_turn',
        });
        break;
      }
      case 'skip_next_attack': {
        const target = state.players.find((p) => p.id === pending.targetPlayerId);
        if (target && target.id !== caster.id) {
          target.cannotAttackNextTurn = true;
        }
        break;
      }
      case 'steal_random_spell': {
        const victim = state.players.find((p) => p.id === pending.targetPlayerId);
        if (victim && victim.id !== caster.id && victim.hand.length > 0) {
          const idx = rng.int(victim.hand.length);
          const [stolen] = victim.hand.splice(idx, 1);
          caster.hand.push(stolen);
        }
        break;
      }
      case 'cancel_stack_spell': {
        const targetPending = state.spellStack.find(
          (s) => s.instanceId === pending.targetSpellInstanceId && !s.cancelled
        );
        if (targetPending) {
          targetPending.cancelled = true;
        }
        break;
      }
      case 'replace_dungeon_monster': {
        const slotIdx = state.dungeon.findIndex(
          (d) => d.instanceId === pending.targetEnemyInstanceId
        );
        if (slotIdx !== -1) {
          const targetSlot = state.dungeon[slotIdx];
          const targetDef = getEnemyById(targetSlot.cardId);
          if (
            targetDef.type === 'monster' &&
            !isEnemyImmuneToSpells(targetSlot) &&
            state.boxRemoved.length > 0
          ) {
            const pickIdx = rng.int(state.boxRemoved.length);
            const [replacementId] = state.boxRemoved.splice(pickIdx, 1);
            state.boxRemoved.push(targetSlot.cardId);
            state.nextInstanceSeq += 1;
            const newEnemy: DungeonEnemy = {
              instanceId: `en_${state.nextInstanceSeq}`,
              cardId: replacementId,
              damage: 0,
              protectedThisTurn: false,
              attacksThisTurn: 0,
              lastAttackedTurn: null,
              attackStreak: 0,
            };
            state.dungeon[slotIdx] = newEnemy;
            const repDef = getEnemyById(replacementId);
            pushEvent(state, {
              type: 'ENEMY_REVEALED',
              messageKey: 'events.enemyReplaced',
              params: { oldEnemy: targetDef.name, newEnemy: repDef.name },
            });
            if (repDef.trigger === 'onReveal') {
              const active = state.players[state.activePlayerIndex];
              for (const rEff of repDef.effects) {
                executeEnemyTriggerEffect(state, rEff, newEnemy, active?.id ?? null, rng);
              }
            }
          }
        }
        break;
      }
      case 'protect_enemy_this_turn': {
        const slot = state.dungeon.find(
          (d) => d.instanceId === pending.targetEnemyInstanceId
        );
        if (slot && !isEnemyImmuneToSpells(slot)) {
          slot.protectedThisTurn = true;
        }
        break;
      }
      case 'extra_attack': {
        if (state.players[state.activePlayerIndex]?.id === caster.id) {
          state.attacksRemaining += eff.count;
        }
        break;
      }
      case 'damage_dungeon': {
        if (eff.target === 'chosen_monster' || eff.target === 'chosen_enemy') {
          const slot = state.dungeon.find(
            (d) => d.instanceId === pending.targetEnemyInstanceId
          );
          if (slot && !isEnemyImmuneToSpells(slot)) {
            const def = getEnemyById(slot.cardId);
            if (eff.target === 'chosen_enemy' || def.type === 'monster') {
              applyDamageToEnemy(state, slot, eff.amount, caster.id, false, rng);
            }
          }
        } else if (eff.target === 'all_monsters') {
          const ids = state.dungeon
            .filter((d) => getEnemyById(d.cardId).type === 'monster')
            .map((d) => d.instanceId);
          for (const id of ids) {
            const slot = state.dungeon.find((d) => d.instanceId === id);
            if (slot && !isEnemyImmuneToSpells(slot)) {
              applyDamageToEnemy(state, slot, eff.amount, caster.id, false, rng);
            }
          }
        }
        break;
      }
      case 'heal_dungeon': {
        if (eff.target === 'all_monsters' || eff.target === 'other_monsters') {
          applyHealDungeon(state, null, eff.target, eff.amount);
        }
        break;
      }
      default:
        break;
    }
  }

  pushEvent(state, {
    type: 'SPELL_RESOLVED',
    actorId: caster.id,
    messageKey: 'events.spellResolved',
    params: { spell: spell.name, player: caster.name },
  });
}
