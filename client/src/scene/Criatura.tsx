import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownCircle,
  Heart,
  Info,
  Lock,
  Shield,
  Skull,
  Square,
  Star,
  Swords,
} from 'lucide-react';
import { getEnemyById, type DungeonEnemy, type HpColor } from '@dnd/shared';
import { useI18n } from '../i18n/I18nContext.js';

function getCreatureSpriteUrl(cardId: string, isBoss: boolean): string {
  const id = cardId.toLowerCase();
  if (id.includes('champangel') || id.includes('overlord')) {
    return '/art/criaturas/boss_angel.png';
  }
  if (
    id.includes('demonhatten') ||
    id.includes('dracolada') ||
    id.includes('vampire') ||
    id.includes('ghoula') ||
    id.includes('imp') ||
    id.includes('manticore') ||
    id.includes('espressauron') ||
    isBoss
  ) {
    return '/art/criaturas/boss_demon.png';
  }
  if (
    id.includes('minotaur') ||
    id.includes('orc') ||
    id.includes('troll') ||
    id.includes('birra') ||
    id.includes('cyclops')
  ) {
    return '/art/criaturas/minotaur.png';
  }
  if (id.includes('barrel') || id.includes('mimic') || id.includes('golem')) {
    return '/art/criaturas/mimic_barrel.png';
  }
  if (
    id.includes('sirentini') ||
    id.includes('prosecco') ||
    id.includes('cider') ||
    id.includes('mojito') ||
    id.includes('aperol') ||
    id.includes('pixie')
  ) {
    return '/art/criaturas/cocktail_siren.png';
  }
  if (id.includes('jelly') || id.includes('slime')) {
    return '/art/criaturas/slime_jelly.png';
  }
  if (id.includes('daiquir') || id.includes('skeleton') || id.includes('lich') || id.includes('negroni')) {
    return '/art/criaturas/undead_daiquiri.png';
  }
  if (id.includes('witch') || id.includes('banshee') || id.includes('harpy') || id.includes('specter')) {
    return '/art/criaturas/witch_cauldron.png';
  }
  if (id.includes('kraken') || id.includes('hydra') || id.includes('serpent')) {
    return '/art/criaturas/kraken.png';
  }
  return '/art/criaturas/goblin_tavern.png';
}

interface CriaturaProps {
  slot: DungeonEnemy;
  selectable: boolean;
  selected: boolean;
  blockReason?: string | null;
  drinkingMode?: boolean;
  skipAnimations?: boolean;
  esMuertaPreview?: boolean;
  onSelect?: () => void;
  onInspect?: () => void;
}

const DRINK_SEGMENT_STYLE: Record<HpColor, { fill: string; border: string; symbol: string }> = {
  red: { fill: '#8E2A22', border: '#E9DDC0', symbol: 'C' }, // Chupito
  yellow: { fill: '#B0852F', border: '#2A1E14', symbol: 'J' }, // Jarra
  green: { fill: '#3F5B3A', border: '#E9DDC0', symbol: 'V' }, // Vaso
};

export function Criatura({
  slot,
  selectable,
  selected,
  blockReason,
  drinkingMode = false,
  skipAnimations = false,
  esMuertaPreview = false,
  onSelect,
  onInspect,
}: CriaturaProps) {
  const { cardName, cardText } = useI18n();
  const def = getEnemyById(slot.cardId);
  const isBoss = def.type === 'boss';
  const remainingHp = Math.max(0, def.hp - slot.damage);
  // Damage is applied right-to-left
  const damagedFromIdx = Math.max(0, def.hp - slot.damage);
  const isWounded = slot.damage > 0 && remainingHp > 0;
  const isLastHp = remainingHp === 1 && !esMuertaPreview;
  const interactive = selectable && Boolean(onSelect) && !esMuertaPreview;

  // Detect fresh damage to play a short hit shake
  const prevDamageRef = useRef(slot.damage);
  const [hitFlash, setHitFlash] = useState(false);

  useEffect(() => {
    if (slot.damage > prevDamageRef.current && !skipAnimations) {
      setHitFlash(true);
      const t = setTimeout(() => setHitFlash(false), 380);
      prevDamageRef.current = slot.damage;
      return () => clearTimeout(t);
    }
    prevDamageRef.current = slot.damage;
  }, [slot.damage, skipAnimations]);

  const hpAccessibleLabel = `Vida ${remainingHp} de ${def.hp}`;

  return (
    <div
      className={[
        'relative flex flex-col items-center justify-end select-none transition-transform duration-200',
        isBoss ? 'w-[184px] sm:w-[210px]' : 'w-[144px] sm:w-[164px]',
        esMuertaPreview ? 'opacity-40 grayscale' : '',
        blockReason && !selectable ? 'opacity-65' : '',
      ].join(' ')}
    >
      {/* Overhead Row: Ability Icon + Numberless Segmented HP Bar */}
      <div className="mb-1.5 flex flex-col items-center gap-1 w-full">
        {/* Ability Icon + Inspect Detail trigger */}
        <div className="flex items-center gap-1.5">
          {def.trigger === 'onReveal' && (
            <span
              title={`Al revelar: ${cardText(def)}`}
              aria-label="Habilidad Al revelar"
              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--pergamino)] border border-[var(--bosque)] text-[var(--bosque)] shadow-xs"
            >
              <ArrowDownCircle className="w-3.5 h-3.5" />
            </span>
          )}
          {def.trigger === 'onDeath' && (
            <span
              title={`Al morir: ${cardText(def)}`}
              aria-label="Habilidad Al morir"
              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--pergamino)] border border-[var(--tinta)] text-[var(--tinta)] shadow-xs"
            >
              <Skull className="w-3.5 h-3.5" />
            </span>
          )}
          {def.trigger === 'permanent' && (
            <span
              title={`Permanente: ${cardText(def)}`}
              aria-label="Habilidad Permanente"
              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--pergamino)] border border-[var(--sello)] text-[var(--sello)] shadow-xs"
            >
              <Square className="w-3 h-3 fill-[var(--sello)]" />
            </span>
          )}
          {slot.protectedThisTurn && (
            <span
              title="Protegido por VIP este turno"
              aria-label="Protegido por VIP"
              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--azul-tinta)] border border-[var(--pergamino)] text-[#F7F1E3]"
            >
              <Shield className="w-3.5 h-3.5" />
            </span>
          )}
          {onInspect && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspect();
              }}
              aria-label={`Ver detalles de ${cardName(def)}`}
              title="Ver carta completa"
              className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[var(--pergamino)] border border-[var(--tinta)] text-[var(--tinta)] hover:bg-[var(--pergamino-2)] cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Numberless Overhead HP Bar (exact count ONLY in aria-label & title tooltip) */}
        <div
          role="img"
          aria-label={hpAccessibleLabel}
          title={hpAccessibleLabel}
          className={[
            'flex items-center justify-center gap-1 rounded-[4px] bg-[rgba(20,13,9,0.82)] border px-2 py-1',
            isLastHp ? 'border-[var(--sello)] anim-last-hp' : 'border-[rgba(233,221,192,0.35)]',
          ].join(' ')}
        >
          {def.hp <= 3 && !drinkingMode ? (
            // Hearts / liqueur drops for low-HP creatures (no digits!)
            def.hpColors.map((_c, idx) => {
              const damaged = idx >= damagedFromIdx || esMuertaPreview;
              return (
                <Heart
                  key={idx}
                  className={[
                    'w-4 h-4 transition-all duration-300',
                    damaged
                      ? 'text-[rgba(233,221,192,0.28)] scale-75'
                      : 'fill-[var(--sello)] text-[#F7E5D5]',
                  ].join(' ')}
                />
              );
            })
          ) : (
            // Segmented bar for higher HP or Drinking Mode
            def.hpColors.map((color, idx) => {
              const damaged = idx >= damagedFromIdx || esMuertaPreview;
              const style = DRINK_SEGMENT_STYLE[color];
              return (
                <span
                  key={idx}
                  style={{
                    backgroundColor: damaged
                      ? 'rgba(42,30,20,0.45)'
                      : drinkingMode
                        ? style.fill
                        : '#9A2B22',
                    borderColor: damaged ? 'rgba(233,221,192,0.2)' : style.border,
                  }}
                  className={[
                    'inline-flex items-center justify-center h-3.5 rounded-[2px] border transition-all duration-300 font-ui text-[9px] font-bold text-[#F7F1E3]',
                    isBoss ? 'w-5' : 'w-4',
                    damaged ? 'opacity-40 translate-y-[1px]' : '',
                  ].join(' ')}
                >
                  {drinkingMode && !damaged ? style.symbol : ''}
                </span>
              );
            })
          )}
        </div>
      </div>

      {/* Interactive Standing Creature Body */}
      <button
        type="button"
        onClick={interactive ? onSelect : undefined}
        disabled={!interactive}
        aria-pressed={selected}
        title={blockReason ?? `${cardName(def)} — ${hpAccessibleLabel}`}
        className={[
          'group relative flex flex-col items-center justify-end w-full focus-visible:outline-none',
          interactive ? 'cursor-pointer' : 'cursor-default',
        ].join(' ')}
      >
        {/* Ground Contact Shadow + Selection / Boss Aura Ring */}
        <div
          aria-hidden="true"
          className={[
            'absolute bottom-1 rounded-full transition-all duration-200',
            isBoss ? 'w-40 h-9' : 'w-28 h-7',
            selected
              ? 'bg-[rgba(176,133,47,0.45)] ring-2 ring-[var(--laton)]'
              : interactive
                ? 'bg-[rgba(10,6,3,0.55)] group-hover:bg-[rgba(176,133,47,0.3)] group-hover:ring-2 group-hover:ring-[var(--laton)]'
                : 'bg-[rgba(10,6,3,0.55)]',
            isBoss && !selected ? 'ring-2 ring-[rgba(176,133,47,0.65)]' : '',
          ].join(' ')}
        />

        {/* Hand-Painted Detailed Creature Sprite Standing on the Battleground */}
        <div
          className={[
            'relative z-10 flex items-center justify-center transition-transform duration-200',
            isBoss ? 'w-36 h-36 sm:w-44 sm:h-44' : 'w-28 h-28 sm:w-36 sm:h-36',
            !skipAnimations && !esMuertaPreview
              ? isLastHp
                ? 'anim-tremble'
                : 'anim-breathe'
              : '',
            hitFlash ? 'anim-hit' : '',
            selected ? '-translate-y-2 scale-105' : interactive ? 'group-hover:-translate-y-1.5' : '',
          ].join(' ')}
        >
          <img
            src={getCreatureSpriteUrl(def.id, isBoss)}
            alt={cardName(def)}
            draggable={false}
            className={[
              'w-full h-full object-contain pointer-events-none select-none',
              'drop-shadow-[0_8px_6px_rgba(0,0,0,0.72)]',
              isWounded ? 'brightness-90 contrast-110' : '',
            ].join(' ')}
          />

          {/* Crimson wound slash overlay when damaged */}
          {isWounded && (
            <svg
              viewBox="0 0 100 100"
              className="pointer-events-none absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              <path
                d="M26 26 L72 74 M38 22 L78 62"
                stroke="#B8291E"
                strokeWidth="4.5"
                strokeLinecap="round"
                opacity="0.78"
              />
            </svg>
          )}

          {/* Selected Target Sword Marker */}
          {selected && (
            <span
              aria-label="Objetivo seleccionado"
              className="absolute top-1 right-1 inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--sello)] border-2 border-[var(--pergamino)] text-[#F7F1E3] shadow-md"
            >
              <Swords className="w-4 h-4" />
            </span>
          )}

          {/* Unattackable Padlock */}
          {blockReason && !selectable && !esMuertaPreview && (
            <span
              aria-label={blockReason}
              title={blockReason}
              className="absolute top-1 right-1 inline-flex items-center justify-center w-7 h-7 rounded-full bg-[var(--hierro)] border-2 border-[var(--pergamino)] text-[#F7F1E3]"
            >
              <Lock className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      </button>

      {/* Name Ribbon + Visual Stars under feet */}
      <div className="relative z-10 mt-1.5 flex flex-col items-center">
        <div
          className={[
            'surface-pergamino rounded-[4px] border px-2.5 py-0.5 shadow-[0_2px_0_rgba(0,0,0,0.45)] flex items-center gap-1.5',
            isBoss ? 'border-[var(--laton)] border-2' : 'border-[var(--tinta)]',
          ].join(' ')}
        >
          <span className="font-titulo text-sm sm:text-[15px] font-bold text-[var(--tinta)] whitespace-nowrap">
            {cardName(def)}
          </span>
          <span
            className="inline-flex items-center gap-0.5"
            aria-label={`${def.stars} estrellas`}
            title={`${def.stars} punto(s)`}
          >
            {Array.from({ length: Math.min(def.stars, 5) }).map((_, i) => (
              <Star
                key={i}
                className="w-3 h-3 fill-[var(--laton)] text-[var(--tinta)]"
              />
            ))}
            {def.stars > 5 && (
              <span className="font-ui text-[11px] font-bold text-[var(--tinta)] tabular-nums">
                +{def.stars - 5}
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
