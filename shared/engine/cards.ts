import cardsJson from '../data/cards.json' with { type: 'json' };
import type {
  AnyCardDef,
  CardCatalog,
  DrunkCardDef,
  EnemyCardDef,
  SpellCardDef,
} from './types.js';

const catalog: CardCatalog = cardsJson as CardCatalog;

const cardById = new Map<string, AnyCardDef>();
const monsterById = new Map<string, EnemyCardDef>();
const bossById = new Map<string, EnemyCardDef>();
const spellById = new Map<string, SpellCardDef>();
const drunkById = new Map<string, DrunkCardDef>();

for (const m of catalog.monsters) {
  cardById.set(m.id, m);
  monsterById.set(m.id, m);
}
for (const b of catalog.bosses) {
  cardById.set(b.id, b);
  bossById.set(b.id, b);
}
for (const s of catalog.spells) {
  cardById.set(s.id, s);
  spellById.set(s.id, s);
}
for (const d of catalog.drunks) {
  cardById.set(d.id, d);
  drunkById.set(d.id, d);
}

export function getCardCatalog(): CardCatalog {
  return catalog;
}

export function getCardById(id: string): AnyCardDef {
  const card = cardById.get(id);
  if (!card) {
    throw new Error(`Unknown card id: ${id}`);
  }
  return card;
}

export function getEnemyById(id: string): EnemyCardDef {
  const card = monsterById.get(id) ?? bossById.get(id);
  if (!card) {
    throw new Error(`Unknown enemy card id: ${id}`);
  }
  return card;
}

export function getSpellById(id: string): SpellCardDef {
  const card = spellById.get(id);
  if (!card) {
    throw new Error(`Unknown spell card id: ${id}`);
  }
  return card;
}

export function getDrunkById(id: string): DrunkCardDef {
  const card = drunkById.get(id);
  if (!card) {
    throw new Error(`Unknown drunk card id: ${id}`);
  }
  return card;
}

export function validateCardCatalog(cat: CardCatalog = catalog): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const enemy of [...cat.monsters, ...cat.bosses]) {
    if (seen.has(enemy.id)) errors.push(`Duplicate id: ${enemy.id}`);
    seen.add(enemy.id);
    if (enemy.hp <= 0) errors.push(`Enemy ${enemy.id} must have hp > 0`);
    if (enemy.hpColors.length !== enemy.hp) {
      errors.push(`Enemy ${enemy.id} hpColors length (${enemy.hpColors.length}) != hp (${enemy.hp})`);
    }
  }

  for (const spell of cat.spells) {
    if (seen.has(spell.id)) errors.push(`Duplicate id: ${spell.id}`);
    seen.add(spell.id);
  }

  for (const drunk of cat.drunks) {
    if (seen.has(drunk.id)) errors.push(`Duplicate id: ${drunk.id}`);
    seen.add(drunk.id);
  }

  return errors;
}
