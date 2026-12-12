export type Language = 'es' | 'en';

export type HpColor = 'red' | 'yellow' | 'green';

export type CardType = 'monster' | 'boss' | 'spell' | 'drunk';

export type SpellSpeed = 'slow' | 'fast' | 'bonus';

export type EffectTrigger = 'onReveal' | 'onDeath' | 'permanent' | 'onPlay' | 'endGame';

export type SpellTargetType =
  | 'none'
  | 'dungeon_enemy'
  | 'dungeon_monster'
  | 'other_player'
  | 'any_player'
  | 'stack_spell';

export type EffectDescriptor =
  | { kind: 'draw_spells'; count: number; target: 'killer' | 'caster' | 'active_player' }
  | { kind: 'modify_attack_damage'; delta: number; scope: 'caster_turn' }
  | { kind: 'multiply_attack_damage'; factor: number; scope: 'until_caster_next_turn' | 'caster_turn' }
  | { kind: 'skip_next_attack'; target: 'chosen_player' }
  | { kind: 'steal_random_spell'; from: 'chosen_player' }
  | { kind: 'cancel_stack_spell' }
  | { kind: 'replace_dungeon_monster' }
  | { kind: 'protect_enemy_this_turn' }
  | { kind: 'extra_attack'; count: number }
  | { kind: 'heal_dungeon'; target: 'other_monsters' | 'all_monsters' | 'self'; amount: number | 'all' }
  | { kind: 'damage_dungeon'; target: 'chosen_enemy' | 'chosen_monster' | 'all_monsters'; amount: number }
  | { kind: 'pass_hands'; direction: 'right' | 'left' }
  | { kind: 'silence_killer' }
  | { kind: 'restrict_attacker_lowest_score' }
  | { kind: 'double_damage_if_lowest_score' }
  | { kind: 'consecutive_turn_double_damage' }
  | { kind: 'ghoula_immunity' }
  | { kind: 'bonus_points'; points: number };

export interface BaseCardDef {
  id: string;
  name: string;
  nameEn?: string;
  text: string;
  textEn?: string;
  type: CardType;
  official: boolean;
}

export interface EnemyCardDef extends BaseCardDef {
  type: 'monster' | 'boss';
  hp: number;
  hpColors: HpColor[];
  stars: number;
  trigger?: 'onReveal' | 'onDeath' | 'permanent';
  effects: EffectDescriptor[];
}

export interface SpellCardDef extends BaseCardDef {
  type: 'spell';
  speed: SpellSpeed;
  targetType: SpellTargetType;
  effects: EffectDescriptor[];
}

export interface DrunkCardDef extends BaseCardDef {
  type: 'drunk';
}

export type AnyCardDef = EnemyCardDef | SpellCardDef | DrunkCardDef;

export interface CardCatalog {
  monsters: EnemyCardDef[];
  bosses: EnemyCardDef[];
  spells: SpellCardDef[];
  drunks: DrunkCardDef[];
}

export type PlayerColor = 'amber' | 'crimson' | 'emerald' | 'cobalt' | 'violet' | 'teal';

export type SceneTheme = 'bosque' | 'cueva' | 'taberna';

export type CharacterBody = 'humano' | 'enano' | 'elfo' | 'mediano' | 'orco' | 'tiefling';

export type CharacterOutfit =
  | 'bardo'
  | 'mago'
  | 'guerrero'
  | 'picaro'
  | 'clerigo'
  | 'barbaro'
  | 'tabernero'
  | 'trovador';

export type CharacterPalette =
  | 'bosque'
  | 'carmesi'
  | 'marino'
  | 'ocre'
  | 'ciruela'
  | 'ceniza'
  | 'bronce'
  | 'musgo';

export type CharacterExtra =
  | 'ninguno'
  | 'barba'
  | 'cuernos'
  | 'trenza'
  | 'sombrero'
  | 'corona';

export type CharacterHandItem = 'jarra' | 'espada' | 'libro' | 'laud' | 'baston' | 'daga';

export type CharacterExpression = 'alegre' | 'serio' | 'picaro' | 'sorprendido';

export interface CharacterAppearance {
  body: CharacterBody;
  outfit: CharacterOutfit;
  palette: CharacterPalette;
  extra: CharacterExtra;
  handItem: CharacterHandItem;
  expression: CharacterExpression;
  seatCushion?: boolean;
}

export interface DrinkRule {
  drinkName: string;
  sips: number;
}

export interface DrinkConfig {
  red: DrinkRule;
  yellow: DrinkRule;
  green: DrinkRule;
  nonAlcoholic: boolean;
}

export type AccusationMode = 'vote' | 'host';

export interface GameVariants {
  drinkingMode: boolean;
  tripleBoss: boolean;
  seriousEurogamer: boolean;
  spellWindowSeconds: number;
  accusationMode: AccusationMode;
  drinkConfig: DrinkConfig;
  sceneTheme?: SceneTheme | 'azar';
  disablePhotos?: boolean;
}

export interface DungeonEnemy {
  instanceId: string;
  cardId: string;
  damage: number;
  protectedThisTurn: boolean;
  attacksThisTurn: number;
  lastAttackedTurn: number | null;
  attackStreak: number;
}

export interface PendingSpell {
  instanceId: string;
  cardId: string;
  casterId: string;
  targetEnemyInstanceId?: string;
  targetPlayerId?: string;
  targetSpellInstanceId?: string;
  timestamp: number;
  tieBreaker: number;
  cancelled: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  color: PlayerColor;
  hand: string[]; // spell cardIds (secret)
  defeatedEnemies: string[]; // monster/boss cardIds (public)
  activeDrunkCardId: string | null;
  failedDrunkCards: string[]; // face-down penalty cards (-1 each)
  cannotAttackNextTurn: boolean;
  silencedUntilNextTurn: boolean;
  connected: boolean;
}

export interface TurnDamageMod {
  casterId: string;
  kind: 'add' | 'multiply';
  value: number;
  expiresAt: 'end_of_turn' | 'until_caster_next_turn';
}

export type GamePhase =
  | 'TURN_START'
  | 'ATTACK_TARGET'
  | 'SPELL_WINDOW'
  | 'DISCARD_EXCESS'
  | 'GAME_OVER';

export interface DrinkPromptEvent {
  playerId: string;
  playerName: string;
  enemyName: string;
  items: Array<{
    color: HpColor;
    drinkName: string;
    sips: number;
  }>;
}

export interface GameEvent {
  id: string;
  turn: number;
  type:
    | 'GAME_STARTED'
    | 'ENEMY_REVEALED'
    | 'SPELL_DRAWN'
    | 'DRUNK_DRAWN'
    | 'ATTACK_DECLARED'
    | 'ATTACK_SKIPPED'
    | 'SPELL_PLAYED'
    | 'SPELL_CANCELLED'
    | 'SPELL_RESOLVED'
    | 'DAMAGE_DEALT'
    | 'ENEMY_DEFEATED'
    | 'BOSS_DEFEATED'
    | 'TRIPLE_BOSS_TRIGGERED'
    | 'DRINK_PROMPT'
    | 'DRUNK_PENALIZED'
    | 'TURN_ENDED'
    | 'GAME_ENDED';
  actorId?: string;
  messageKey: string;
  params?: Record<string, string | number>;
  drinkPrompt?: DrinkPromptEvent;
}

export interface ScoreBreakdown {
  playerId: string;
  playerName: string;
  color: PlayerColor;
  enemyStars: number;
  bonusPositive: number;
  bonusNegative: number;
  failedDrunks: number;
  total: number;
  rank: number;
}

export interface GameState {
  phase: GamePhase;
  turnNumber: number;
  startingPlayerIndex: number;
  activePlayerIndex: number;
  variants: GameVariants;
  players: PlayerState[];
  monsterDeck: string[]; // top is index 0
  bossReserve: string[]; // used in Triple Boss (other 2 bosses)
  dungeon: DungeonEnemy[];
  spellDeck: string[]; // top is index 0
  spellDiscard: string[];
  drunkDeck: string[]; // top is index 0
  drunkDiscard: string[];
  boxRemoved: string[]; // replaced/removed monsters
  // Turn-scoped state
  attacksRemaining: number;
  selectedTargetInstanceId: string | null;
  spellStack: PendingSpell[];
  spellWindowPassedBy: string[]; // playerIds who clicked Pass/Ready
  damageMods: TurnDamageMod[];
  drunkAccusedThisTurn: boolean;
  // History / output
  events: GameEvent[];
  scores: ScoreBreakdown[] | null;
  winnerIds: string[];
  nextInstanceSeq: number;
}

export type GameAction =
  | { type: 'SELECT_ATTACK_TARGET'; playerId: string; enemyInstanceId: string }
  | { type: 'SKIP_ATTACK'; playerId: string }
  | {
      type: 'PLAY_SPELL';
      playerId: string;
      cardId: string;
      targetEnemyInstanceId?: string;
      targetPlayerId?: string;
      targetSpellInstanceId?: string;
      timestamp?: number;
    }
  | { type: 'PASS_SPELL_WINDOW'; playerId: string }
  | { type: 'RESOLVE_SPELL_WINDOW' } // triggered by server when all pass or timer ends
  | { type: 'DISCARD_SPELL'; playerId: string; cardId: string }
  | { type: 'PENALIZE_DRUNK'; targetPlayerId: string }
  | { type: 'FORCE_SKIP_TURN'; actorId: string };

export interface PublicPlayerView {
  id: string;
  name: string;
  color: PlayerColor;
  spellCount: number;
  hand: string[] | null; // non-null ONLY for the viewing player
  defeatedEnemies: string[];
  activeDrunkCardId: string | null;
  failedDrunkCount: number;
  failedDrunkCards: string[];
  cannotAttackNextTurn: boolean;
  silencedUntilNextTurn: boolean;
  connected: boolean;
  currentPoints: number;
}

export interface ProjectedGameState {
  phase: GamePhase;
  turnNumber: number;
  startingPlayerIndex: number;
  activePlayerIndex: number;
  variants: GameVariants;
  players: PublicPlayerView[];
  monsterDeckCount: number;
  spellDeckCount: number;
  spellDiscardCount: number;
  drunkDeckCount: number;
  dungeon: DungeonEnemy[];
  attacksRemaining: number;
  selectedTargetInstanceId: string | null;
  spellStack: PendingSpell[];
  spellWindowPassedBy: string[];
  drunkAccusedThisTurn: boolean;
  events: GameEvent[];
  scores: ScoreBreakdown[] | null;
  winnerIds: string[];
  viewerPlayerId: string | null;
}

export interface ActionValidationResult {
  valid: boolean;
  reason?: string;
}
