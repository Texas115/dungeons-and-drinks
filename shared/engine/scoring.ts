import { getEnemyById, getSpellById } from './cards.js';
import type { PlayerState, ScoreBreakdown } from './types.js';

export function getCurrentPublicPoints(player: PlayerState): number {
  let enemyStars = 0;
  for (const enemyId of player.defeatedEnemies) {
    enemyStars += getEnemyById(enemyId).stars;
  }
  return enemyStars - player.failedDrunkCards.length;
}

export function getLowestScorePlayerIds(players: readonly PlayerState[]): Set<string> {
  let minScore = Infinity;
  const scores = players.map((p) => {
    const pts = getCurrentPublicPoints(p);
    if (pts < minScore) minScore = pts;
    return { id: p.id, pts };
  });
  return new Set(scores.filter((s) => s.pts === minScore).map((s) => s.id));
}

export function calculateFinalScores(players: readonly PlayerState[]): {
  scores: ScoreBreakdown[];
  winnerIds: string[];
} {
  const raw = players.map((player) => {
    let enemyStars = 0;
    for (const id of player.defeatedEnemies) {
      enemyStars += getEnemyById(id).stars;
    }

    let bonusPositive = 0;
    let bonusNegative = 0;
    for (const spellId of player.hand) {
      const spell = getSpellById(spellId);
      if (spell.speed !== 'bonus') continue;
      for (const eff of spell.effects) {
        if (eff.kind === 'bonus_points') {
          if (eff.points > 0) bonusPositive += eff.points;
          if (eff.points < 0) bonusNegative += Math.abs(eff.points);
        }
      }
    }

    const failedDrunks = player.failedDrunkCards.length;
    const total = enemyStars + bonusPositive - bonusNegative - failedDrunks;

    return {
      playerId: player.id,
      playerName: player.name,
      color: player.color,
      enemyStars,
      bonusPositive,
      bonusNegative,
      failedDrunks,
      total,
      rank: 1,
    };
  });

  const sorted = [...raw].sort((a, b) => b.total - a.total);
  let currentRank = 1;
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i].total < sorted[i - 1].total) {
      currentRank = i + 1;
    }
    sorted[i].rank = currentRank;
  }

  const maxScore = sorted.length > 0 ? sorted[0].total : 0;
  const winnerIds = sorted.filter((s) => s.total === maxScore).map((s) => s.playerId);

  return { scores: sorted, winnerIds };
}
