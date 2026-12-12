import { getEnemyById, getSpellById } from './cards.js';
import {
  applyDamageToEnemy,
  canPlayerAttackEnemy,
  drawDrunkCardForPlayer,
  drawSpells,
  isEnemyImmuneToSpells,
  pushEvent,
  replenishDungeon,
  resolvePendingSpell,
} from './effects.js';
import { createCryptoRng, type Rng } from './rng.js';
import { calculateFinalScores, getLowestScorePlayerIds } from './scoring.js';
import type {
  ActionValidationResult,
  GameAction,
  GameState,
} from './types.js';

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function validateAction(
  state: GameState,
  action: GameAction
): ActionValidationResult {
  if (state.phase === 'GAME_OVER') {
    return { valid: false, reason: 'La partida ya ha terminado' };
  }

  const activePlayer = state.players[state.activePlayerIndex];

  switch (action.type) {
    case 'SELECT_ATTACK_TARGET': {
      if (state.phase !== 'ATTACK_TARGET') {
        return { valid: false, reason: 'No es la fase de selección de ataque' };
      }
      if (action.playerId !== activePlayer.id) {
        return { valid: false, reason: 'No es tu turno' };
      }
      if (state.attacksRemaining <= 0) {
        return { valid: false, reason: 'Visión borrosa te impide atacar este turno' };
      }
      const enemy = state.dungeon.find((d) => d.instanceId === action.enemyInstanceId);
      if (!enemy) {
        return { valid: false, reason: 'El enemigo no está en la Mazmorra' };
      }
      if (!canPlayerAttackEnemy(state, activePlayer.id, enemy)) {
        return { valid: false, reason: 'No puedes atacar a ese enemigo' };
      }
      return { valid: true };
    }

    case 'SKIP_ATTACK': {
      if (state.phase !== 'ATTACK_TARGET') {
        return { valid: false, reason: 'Solo puedes omitir el ataque en la fase de ataque' };
      }
      if (action.playerId !== activePlayer.id) {
        return { valid: false, reason: 'No es tu turno' };
      }
      const hasAnyTarget =
        state.attacksRemaining > 0 &&
        state.dungeon.some((e) => canPlayerAttackEnemy(state, activePlayer.id, e));
      if (hasAnyTarget) {
        return {
          valid: false,
          reason: 'El ataque es obligatorio cuando tienes objetivos disponibles',
        };
      }
      return { valid: true };
    }

    case 'PLAY_SPELL': {
      if (state.phase !== 'SPELL_WINDOW' && state.phase !== 'ATTACK_TARGET') {
        return { valid: false, reason: 'No se pueden jugar hechizos en esta fase' };
      }
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return { valid: false, reason: 'Jugador no encontrado' };
      if (!player.hand.includes(action.cardId)) {
        return { valid: false, reason: 'No tienes esa carta en tu mano' };
      }

      const spell = getSpellById(action.cardId);
      if (spell.speed === 'bonus') {
        return { valid: false, reason: 'Las cartas BONUS no se juegan' };
      }
      if (spell.speed === 'slow' && player.id !== activePlayer.id) {
        return {
          valid: false,
          reason: 'Fuera de tu turno solo puedes jugar hechizos RÁPIDOS',
        };
      }
      if (state.phase === 'ATTACK_TARGET' && player.id !== activePlayer.id) {
        return {
          valid: false,
          reason: 'Espera a que el jugador activo elija objetivo para jugar hechizos RÁPIDOS',
        };
      }

      // Target validation
      if (spell.targetType === 'other_player') {
        const target = state.players.find((p) => p.id === action.targetPlayerId);
        if (!target || target.id === player.id) {
          return { valid: false, reason: 'Debes elegir a otro jugador como objetivo' };
        }
      } else if (spell.targetType === 'dungeon_enemy') {
        const enemy = state.dungeon.find(
          (d) => d.instanceId === action.targetEnemyInstanceId
        );
        if (!enemy) return { valid: false, reason: 'Debes elegir un enemigo válido' };
        if (isEnemyImmuneToSpells(enemy)) {
          return { valid: false, reason: 'Ese enemigo es inmune a hechizos' };
        }
      } else if (spell.targetType === 'dungeon_monster') {
        const enemy = state.dungeon.find(
          (d) => d.instanceId === action.targetEnemyInstanceId
        );
        if (!enemy || getEnemyById(enemy.cardId).type !== 'monster') {
          return { valid: false, reason: 'Debes elegir un Monstruo (no Jefe)' };
        }
        if (isEnemyImmuneToSpells(enemy)) {
          return { valid: false, reason: 'Ese Monstruo es inmune a hechizos' };
        }
        if (
          spell.effects.some((e) => e.kind === 'replace_dungeon_monster') &&
          state.boxRemoved.length === 0
        ) {
          return { valid: false, reason: 'No quedan Monstruos en la caja para sustituir' };
        }
      } else if (spell.targetType === 'stack_spell') {
        const activePending = state.spellStack.filter((s) => !s.cancelled);
        if (activePending.length === 0) {
          return { valid: false, reason: 'No hay hechizos pendientes en la pila' };
        }
        if (action.targetSpellInstanceId) {
          const exists = activePending.some(
            (s) => s.instanceId === action.targetSpellInstanceId
          );
          if (!exists) {
            return { valid: false, reason: 'Hechizo objetivo no válido en la pila' };
          }
        }
      }

      return { valid: true };
    }

    case 'PASS_SPELL_WINDOW': {
      if (state.phase !== 'SPELL_WINDOW') {
        return { valid: false, reason: 'No hay ventana de hechizos abierta' };
      }
      const player = state.players.find((p) => p.id === action.playerId);
      if (!player) return { valid: false, reason: 'Jugador no encontrado' };
      return { valid: true };
    }

    case 'RESOLVE_SPELL_WINDOW': {
      if (state.phase !== 'SPELL_WINDOW') {
        return { valid: false, reason: 'No hay ventana de hechizos abierta' };
      }
      return { valid: true };
    }

    case 'DISCARD_SPELL': {
      if (state.phase !== 'DISCARD_EXCESS') {
        return { valid: false, reason: 'No estás en fase de descarte' };
      }
      if (action.playerId !== activePlayer.id) {
        return { valid: false, reason: 'No es tu turno' };
      }
      if (!activePlayer.hand.includes(action.cardId)) {
        return { valid: false, reason: 'No tienes esa carta en la mano' };
      }
      return { valid: true };
    }

    case 'PENALIZE_DRUNK': {
      if (state.variants.seriousEurogamer) {
        return { valid: false, reason: 'Modo Eurogamer serio no usa cartas Borracho' };
      }
      if (state.drunkAccusedThisTurn) {
        return { valid: false, reason: 'Ya hubo una acusación este turno' };
      }
      const target = state.players.find((p) => p.id === action.targetPlayerId);
      if (!target || !target.activeDrunkCardId) {
        return { valid: false, reason: 'El jugador no tiene carta Borracho activa' };
      }
      return { valid: true };
    }

    case 'FORCE_SKIP_TURN': {
      return { valid: true };
    }
  }
}

export function applyAction(
  currentState: GameState,
  action: GameAction,
  rng: Rng = createCryptoRng()
): GameState {
  const check = validateAction(currentState, action);
  if (!check.valid) {
    throw new Error(check.reason ?? 'Invalid action');
  }

  const state = cloneState(currentState);
  const activePlayer = state.players[state.activePlayerIndex];

  switch (action.type) {
    case 'SELECT_ATTACK_TARGET': {
      const enemy = state.dungeon.find((d) => d.instanceId === action.enemyInstanceId)!;
      const def = getEnemyById(enemy.cardId);
      state.selectedTargetInstanceId = enemy.instanceId;
      state.phase = 'SPELL_WINDOW';
      state.spellWindowPassedBy = [];

      pushEvent(state, {
        type: 'ATTACK_DECLARED',
        actorId: activePlayer.id,
        messageKey: 'events.attackDeclared',
        params: { player: activePlayer.name, enemy: def.name },
      });
      return state;
    }

    case 'SKIP_ATTACK': {
      pushEvent(state, {
        type: 'ATTACK_SKIPPED',
        actorId: activePlayer.id,
        messageKey: 'events.attackSkipped',
        params: { player: activePlayer.name },
      });
      state.attacksRemaining = 0;
      return finishTurnOrDiscard(state, rng);
    }

    case 'PLAY_SPELL': {
      const player = state.players.find((p) => p.id === action.playerId)!;
      const idx = player.hand.indexOf(action.cardId);
      player.hand.splice(idx, 1);

      const spell = getSpellById(action.cardId);

      // In ATTACK_TARGET (e.g., active player playing Bacanal or Cheers before picking target),
      // open SPELL_WINDOW with selectedTargetInstanceId = null so opponents can react with Alcoholemia.
      if (state.phase === 'ATTACK_TARGET') {
        state.phase = 'SPELL_WINDOW';
        state.selectedTargetInstanceId = null;
        state.spellWindowPassedBy = [];
      }

      // Push onto spellStack
      state.nextInstanceSeq += 1;
      let targetSpellId = action.targetSpellInstanceId;
      if (spell.targetType === 'stack_spell' && !targetSpellId) {
        const lastNonCancelled = [...state.spellStack]
          .reverse()
          .find((s) => !s.cancelled);
        targetSpellId = lastNonCancelled?.instanceId;
      }

      state.spellStack.push({
        instanceId: `sp_${state.nextInstanceSeq}`,
        cardId: action.cardId,
        casterId: player.id,
        targetEnemyInstanceId: action.targetEnemyInstanceId,
        targetPlayerId: action.targetPlayerId,
        targetSpellInstanceId: targetSpellId,
        timestamp: action.timestamp ?? Date.now(),
        tieBreaker: rng.next(),
        cancelled: false,
      });

      // Reset pass confirmations so players can react to the new spell
      state.spellWindowPassedBy = [];

      pushEvent(state, {
        type: 'SPELL_PLAYED',
        actorId: player.id,
        messageKey: 'events.spellPlayed',
        params: { player: player.name, spell: spell.name, cardId: spell.id },
      });
      return state;
    }

    case 'PASS_SPELL_WINDOW': {
      if (!state.spellWindowPassedBy.includes(action.playerId)) {
        state.spellWindowPassedBy.push(action.playerId);
      }
      const connectedPlayers = state.players.filter((p) => p.connected);
      const allPassed = connectedPlayers.every((p) =>
        state.spellWindowPassedBy.includes(p.id)
      );
      if (allPassed) {
        return resolveSpellWindowAndAttack(state, rng);
      }
      return state;
    }

    case 'RESOLVE_SPELL_WINDOW': {
      return resolveSpellWindowAndAttack(state, rng);
    }

    case 'DISCARD_SPELL': {
      const idx = activePlayer.hand.indexOf(action.cardId);
      activePlayer.hand.splice(idx, 1);
      state.spellDiscard.push(action.cardId);
      if (activePlayer.hand.length <= 3) {
        return advanceToNextPlayer(state, rng);
      }
      return state;
    }

    case 'PENALIZE_DRUNK': {
      const target = state.players.find((p) => p.id === action.targetPlayerId)!;
      const drunkId = target.activeDrunkCardId!;
      target.activeDrunkCardId = null;
      target.failedDrunkCards.push(drunkId);
      state.drunkAccusedThisTurn = true;
      pushEvent(state, {
        type: 'DRUNK_PENALIZED',
        actorId: target.id,
        messageKey: 'events.drunkPenalized',
        params: { player: target.name },
      });
      return state;
    }

    case 'FORCE_SKIP_TURN': {
      // Discard excess randomly if needed, then advance turn
      while (activePlayer.hand.length > 3) {
        const dropIdx = rng.int(activePlayer.hand.length);
        const [dropped] = activePlayer.hand.splice(dropIdx, 1);
        state.spellDiscard.push(dropped);
      }
      state.spellStack.forEach((s) => state.spellDiscard.push(s.cardId));
      state.spellStack = [];
      state.selectedTargetInstanceId = null;
      state.spellWindowPassedBy = [];
      return advanceToNextPlayer(state, rng);
    }
  }
}

function resolveSpellWindowAndAttack(state: GameState, rng: Rng): GameState {
  // Sort spellStack by timestamp ascending, tieBreaker ascending
  const ordered = [...state.spellStack].sort((a, b) => {
    if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
    return a.tieBreaker - b.tieBreaker;
  });

  // Note: Alcoholemia cancels its target BEFORE that target resolves if Alcoholemia ran first,
  // OR if Alcoholemia was played *after* a spell on the same stack (FIFO arrival order!),
  // wait: think carefully!
  // If Player A plays "Trago Amargo" at t=100, and Player B responds with "Alcoholemia" at t=200:
  // If we resolve in FIFO order (t=100 then t=200), Trago Amargo would ALREADY resolve before Alcoholemia runs!
  // Good catch!! Let's handle cancellations BEFORE resolving non-cancel spells (or resolve cancel_stack_spell pass first in reverse/FIFO)!
  // Specifically:
  // Pass 1: Process `cancel_stack_spell` spells in reverse stack order (so an Alcoholemia played later can cancel an earlier spell, AND a second Alcoholemia played even later can cancel the first Alcoholemia!).
  // Pass 2: Resolve all remaining non-cancelled spells in exact arrival order (timestamp ascending)!
  for (let i = ordered.length - 1; i >= 0; i--) {
    const pending = ordered[i];
    if (pending.cancelled) continue;
    const spell = getSpellById(pending.cardId);
    if (spell.effects.some((e) => e.kind === 'cancel_stack_spell')) {
      resolvePendingSpell(state, pending, rng);
      pending.cancelled = true; // mark itself consumed so pass 2 won't re-run it
    }
  }

  for (const pending of ordered) {
    const spell = getSpellById(pending.cardId);
    if (!spell.effects.some((e) => e.kind === 'cancel_stack_spell')) {
      resolvePendingSpell(state, pending, rng);
    }
    state.spellDiscard.push(pending.cardId);
    if (state.phase === 'GAME_OVER') {
      state.spellStack = [];
      state.spellWindowPassedBy = [];
      state.selectedTargetInstanceId = null;
      return finalizeGameOver(state);
    }
  }

  state.spellStack = [];
  state.spellWindowPassedBy = [];

  // Resolve attack only if a target was declared (pre-attack spell windows have targetId === null)
  const attacker = state.players[state.activePlayerIndex];
  const targetId = state.selectedTargetInstanceId;
  state.selectedTargetInstanceId = null;

  if (targetId !== null) {
    state.attacksRemaining = Math.max(0, state.attacksRemaining - 1);
    const targetEnemy = state.dungeon.find((d) => d.instanceId === targetId);

    if (!targetEnemy || !canPlayerAttackEnemy(state, attacker.id, targetEnemy)) {
      pushEvent(state, {
        type: 'ATTACK_SKIPPED',
        actorId: attacker.id,
        messageKey: 'events.attackFailed',
        params: { player: attacker.name },
      });
    } else {
      const def = getEnemyById(targetEnemy.cardId);
      let damage = 1;

      const isGhoula = def.effects.some((e) => e.kind === 'ghoula_immunity');
      if (!isGhoula) {
        // Additive modifiers first (only caster's own add modifiers)
        for (const mod of state.damageMods) {
          if (mod.kind === 'add' && mod.casterId === attacker.id) {
            damage += mod.value;
          }
        }

        // Daiquirombie consecutive turn doubling
        if (def.effects.some((e) => e.kind === 'consecutive_turn_double_damage')) {
          const isConsecutive =
            targetEnemy.lastAttackedTurn === state.turnNumber ||
            targetEnemy.lastAttackedTurn === state.turnNumber - 1;
          targetEnemy.attackStreak = isConsecutive ? targetEnemy.attackStreak + 1 : 1;
          targetEnemy.lastAttackedTurn = state.turnNumber;
          damage *= Math.pow(2, targetEnemy.attackStreak - 1);
        }

        // Multiplicative modifiers (e.g., After Office)
        for (const mod of state.damageMods) {
          if (mod.kind === 'multiply') {
            damage *= mod.value;
          }
        }

        // Permanent monster: double damage if attacker tied for lowest points
        if (def.effects.some((e) => e.kind === 'double_damage_if_lowest_score')) {
          if (getLowestScorePlayerIds(state.players).has(attacker.id)) {
            damage *= 2;
          }
        }
      }

      targetEnemy.attacksThisTurn += 1;
      applyDamageToEnemy(state, targetEnemy, Math.max(0, damage), attacker.id, true, rng);
    }
  }

  if (state.phase === 'GAME_OVER') {
    return finalizeGameOver(state);
  }

  // If extra attacks remain and legal targets exist, return to ATTACK_TARGET
  if (state.attacksRemaining > 0) {
    const hasLegal = state.dungeon.some((e) =>
      canPlayerAttackEnemy(state, attacker.id, e)
    );
    if (hasLegal) {
      state.phase = 'ATTACK_TARGET';
      return state;
    }
    state.attacksRemaining = 0;
  }

  return finishTurnOrDiscard(state, rng);
}

function finishTurnOrDiscard(state: GameState, rng: Rng): GameState {
  const activePlayer = state.players[state.activePlayerIndex];

  // End-of-turn cleanup for enemy protections & per-turn attack counters
  state.damageMods = state.damageMods.filter(
    (m) => m.expiresAt !== 'end_of_turn'
  );
  for (const enemy of state.dungeon) {
    enemy.protectedThisTurn = false;
    enemy.attacksThisTurn = 0;
  }

  if (activePlayer.hand.length > 3) {
    state.phase = 'DISCARD_EXCESS';
    return state;
  }

  return advanceToNextPlayer(state, rng);
}

function advanceToNextPlayer(state: GameState, rng: Rng): GameState {
  const prevPlayer = state.players[state.activePlayerIndex];
  pushEvent(state, {
    type: 'TURN_ENDED',
    actorId: prevPlayer.id,
    messageKey: 'events.turnEnded',
    params: { player: prevPlayer.name },
  });

  state.activePlayerIndex = (state.activePlayerIndex + 1) % state.players.length;
  state.turnNumber += 1;
  state.drunkAccusedThisTurn = false;
  state.selectedTargetInstanceId = null;
  state.spellStack = [];
  state.spellWindowPassedBy = [];

  const nextPlayer = state.players[state.activePlayerIndex];

  // Clear modifiers & statuses that expire at start of caster/player's next turn
  state.damageMods = state.damageMods.filter(
    (m) => !(m.expiresAt === 'until_caster_next_turn' && m.casterId === nextPlayer.id)
  );
  nextPlayer.silencedUntilNextTurn = false;

  state.attacksRemaining = nextPlayer.cannotAttackNextTurn ? 0 : 1;
  nextPlayer.cannotAttackNextTurn = false;

  // TURN_START Phase:
  // 1. Replenish Dungeon up to 3 & trigger onReveal
  replenishDungeon(state, rng);

  // 2. Draw 1 Spell card
  drawSpells(state, nextPlayer.id, 1, rng);

  // 3. If no active Drunk card (and not Eurogamer), draw 1
  if (!state.variants.seriousEurogamer && nextPlayer.activeDrunkCardId === null) {
    drawDrunkCardForPlayer(state, nextPlayer.id, rng, false);
  }

  state.phase = 'ATTACK_TARGET';
  return state;
}

function finalizeGameOver(state: GameState): GameState {
  const { scores, winnerIds } = calculateFinalScores(state.players);
  state.scores = scores;
  state.winnerIds = winnerIds;
  state.phase = 'GAME_OVER';
  pushEvent(state, {
    type: 'GAME_ENDED',
    messageKey: 'events.gameEnded',
    params: {
      winners: scores
        .filter((s) => winnerIds.includes(s.playerId))
        .map((s) => s.playerName)
        .join(', '),
    },
  });
  return state;
}
