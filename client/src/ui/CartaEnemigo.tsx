import { ArrowDownCircle, Heart, Shield, Skull, Square, Star, Swords } from 'lucide-react';
import { getEnemyById, type DungeonEnemy, type HpColor } from '@dnd/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { Carta } from './Carta.js';
import { WoodcutArt } from './WoodcutArt.js';

interface CartaEnemigoProps {
  slot: DungeonEnemy;
  selectable: boolean;
  selected: boolean;
  blockReason?: string | null;
  drinkingMode?: boolean;
  rotacionDeg?: number;
  esMuertoPreview?: boolean;
  onSelect?: () => void;
}

const DRINK_BADGE: Record<HpColor, { bg: string; letter: string; label: string }> = {
  red: { bg: 'bg-[#8E2A22] text-[#F9EFE0]', letter: 'R', label: 'Rojo' },
  yellow: { bg: 'bg-[#B0852F] text-[#2A1E14]', letter: 'A', label: 'Amarillo' },
  green: { bg: 'bg-[#3F5B3A] text-[#F9EFE0]', letter: 'V', label: 'Verde' },
};

export function CartaEnemigo({
  slot,
  selectable,
  selected,
  blockReason,
  drinkingMode = false,
  rotacionDeg = 0,
  esMuertoPreview = false,
  onSelect,
}: CartaEnemigoProps) {
  const { cardName, cardText } = useI18n();
  const def = getEnemyById(slot.cardId);
  const isBoss = def.type === 'boss';
  const remainingHp = Math.max(0, def.hp - slot.damage);
  // Damage is counted right-to-left
  const damagedFromIdx = Math.max(0, def.hp - slot.damage);
  const interactive = selectable && Boolean(onSelect);

  return (
    <button
      type="button"
      onClick={interactive ? onSelect : undefined}
      disabled={!interactive}
      title={blockReason ?? cardText(def)}
      aria-pressed={selected}
      className={[
        'text-left transition-transform duration-200 focus-visible:outline-none',
        interactive ? 'cursor-pointer hover:-translate-y-1' : 'cursor-default',
        selected ? '-translate-y-1.5' : '',
        blockReason && !selectable ? 'opacity-65' : '',
        esMuertoPreview ? 'opacity-45 grayscale' : '',
      ].join(' ')}
    >
      <Carta
        esJefe={isBoss}
        rotacionDeg={selected ? 0 : rotacionDeg}
        className={[
          'w-[214px] sm:w-[222px] min-h-[272px] p-2.5 justify-between shrink-0',
          selected ? 'ring-3 ring-[var(--bosque)]' : '',
          selectable && !selected ? 'hover:ring-2 hover:ring-[var(--laton)]' : '',
        ].join(' ')}
      >
        {/* Top Row: Ribbon + Title + Stars */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span
              className={[
                'inline-block rounded-[4px] px-1.5 py-0.5 font-ui text-[11px] font-bold uppercase tracking-wider',
                isBoss
                  ? 'bg-[var(--laton)] text-[var(--tinta)]'
                  : 'bg-[var(--pergamino-2)] text-[var(--tinta-suave)] border border-[rgba(42,30,20,0.2)]',
              ].join(' ')}
            >
              {isBoss ? 'Jefe' : 'Monstruo'}
            </span>

            <span
              className="inline-flex items-center gap-0.5 rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino-2)] px-1.5 py-0.5 font-ui text-xs font-bold text-[var(--tinta)] tabular-nums"
              aria-label={`${def.stars} puntos`}
            >
              {def.stars}
              <Star className="w-3.5 h-3.5 fill-[var(--laton)] text-[var(--tinta)]" />
            </span>
          </div>

          <h3 className="font-titulo text-[20px] leading-tight font-bold text-[var(--tinta)]">
            {cardName(def)}
          </h3>
        </div>

        {/* Center Woodcut Frame */}
        <div className="my-2 relative flex items-center justify-center rounded-[4px] border border-[rgba(42,30,20,0.3)] bg-[var(--pergamino-2)] h-[78px] px-2">
          <WoodcutArt cardId={def.id} type={def.type} className="w-20 h-16" />

          {selected && (
            <span
              aria-label="Objetivo marcado"
              className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-[4px] bg-[var(--sello)] px-1.5 py-0.5 font-ui text-[11px] font-bold text-[#F9EFE0]"
            >
              <Swords className="w-3.5 h-3.5" /> Objetivo
            </span>
          )}

          {slot.protectedThisTurn && !selected && (
            <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-[4px] bg-[var(--azul-tinta)] px-1.5 py-0.5 font-ui text-[11px] font-bold text-[#F9EFE0]">
              <Shield className="w-3 h-3" /> VIP
            </span>
          )}
        </div>

        {/* HP Row: Heart/Drop + Physical Red Counters + Tabular VIDA X/Y */}
        <div className="mb-2 space-y-1">
          <div className="flex items-center justify-between font-ui text-xs font-bold text-[var(--tinta)]">
            <span className="tabular-nums">
              VIDA {remainingHp}/{def.hp}
            </span>
            {slot.damage > 0 && (
              <span className="text-[var(--sello)] tabular-nums">−{slot.damage} daño</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1" aria-label={`Vida ${remainingHp} de ${def.hp}`}>
            {def.hpColors.map((color, idx) => {
              const isDamaged = idx >= damagedFromIdx;
              return (
                <span
                  key={idx}
                  className={[
                    'relative inline-flex items-center justify-center w-6 h-6 rounded-[4px] border border-[rgba(42,30,20,0.45)] font-ui text-[11px] font-bold',
                    drinkingMode ? DRINK_BADGE[color].bg : 'bg-[var(--pergamino-2)] text-[var(--tinta)]',
                  ].join(' ')}
                  title={drinkingMode ? `Color ${DRINK_BADGE[color].label}` : undefined}
                >
                  {drinkingMode ? (
                    <span>{DRINK_BADGE[color].letter}</span>
                  ) : (
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        isDamaged ? 'text-[var(--tinta-suave)] opacity-35' : 'fill-[var(--sello)] text-[var(--tinta)]'
                      }`}
                    />
                  )}

                  {isDamaged && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[var(--sello)] border border-[#F9EFE0] shadow-xs"
                    />
                  )}
                </span>
              );
            })}
          </div>
        </div>

        {/* Ability / Effect Block (>= 14px, never truncated) */}
        <div className="border-t border-[rgba(42,30,20,0.22)] pt-2 space-y-1">
          {def.trigger && (
            <div className="flex items-center gap-1 font-ui text-[11px] font-bold uppercase tracking-wider">
              {def.trigger === 'onReveal' && (
                <span className="inline-flex items-center gap-1 text-[var(--bosque)]">
                  <ArrowDownCircle className="w-3.5 h-3.5" /> AL REVELAR
                </span>
              )}
              {def.trigger === 'onDeath' && (
                <span className="inline-flex items-center gap-1 text-[var(--tinta)]">
                  <Skull className="w-3.5 h-3.5" /> AL MORIR
                </span>
              )}
              {def.trigger === 'permanent' && (
                <span className="inline-flex items-center gap-1 text-[var(--sello)]">
                  <Square className="w-3 h-3 fill-[var(--sello)]" /> PERMANENTE
                </span>
              )}
            </div>
          )}

          <p className="text-[14px] leading-snug text-[var(--tinta)]">{cardText(def)}</p>

          {blockReason && (
            <p className="font-ui text-xs font-semibold text-[var(--sello)]">{blockReason}</p>
          )}
        </div>

        {selectable && !selected && (
          <div className="mt-2 rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino-2)] py-1 text-center font-ui text-xs font-bold uppercase tracking-wider text-[var(--tinta)]">
            Atacar
          </div>
        )}
      </Carta>
    </button>
  );
}
