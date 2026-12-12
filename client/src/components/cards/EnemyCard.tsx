import { motion } from 'framer-motion';
import { ArrowDownCircle, Shield, Skull, Square, Star } from 'lucide-react';
import { getEnemyById, type DungeonEnemy, type HpColor } from '@dnd/shared';
import { useI18n } from '../../i18n/I18nContext.js';
import { CardArt } from '../art/CardArt.js';

interface EnemyCardProps {
  slot: DungeonEnemy;
  canAttack: boolean;
  isTargeted: boolean;
  onSelect?: () => void;
}

const HP_COLOR_CLASS: Record<HpColor, string> = {
  red: 'bg-rose-600 border-rose-300',
  yellow: 'bg-amber-400 border-amber-200',
  green: 'bg-emerald-500 border-emerald-200',
};

export function EnemyCard({ slot, canAttack, isTargeted, onSelect }: EnemyCardProps) {
  const { cardName, cardText } = useI18n();
  const def = getEnemyById(slot.cardId);
  const isBoss = def.type === 'boss';

  // HP squares are displayed left-to-right, and damage is counted right-to-left
  const damagedStartIndex = Math.max(0, def.hp - slot.damage);

  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={canAttack ? { y: -4 } : undefined}
      onClick={canAttack && onSelect ? onSelect : undefined}
      disabled={!canAttack || !onSelect}
      title={cardText(def)}
      className={[
        'group relative flex flex-col justify-between rounded-2xl p-3.5 text-left transition-all w-full',
        isBoss ? 'boss-gold-border bg-[#21150c]' : 'tavern-panel',
        canAttack && onSelect
          ? 'cursor-pointer hover:border-amber-400 hover:shadow-[0_0_24px_rgba(245,158,11,0.28)]'
          : 'cursor-default opacity-95',
        isTargeted ? 'ring-2 ring-rose-500 shadow-[0_0_25px_rgba(244,63,94,0.4)]' : '',
        slot.protectedThisTurn ? 'ring-2 ring-sky-400' : '',
      ].join(' ')}
    >
      {/* Top header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            {isBoss && (
              <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-400/40">
                Jefe
              </span>
            )}
            {slot.protectedThisTurn && (
              <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300 border border-sky-400/40">
                <Shield className="w-3 h-3" /> VIP
              </span>
            )}
          </div>
          <h3 className="font-tavern text-base font-bold text-amber-100 leading-tight mt-0.5">
            {cardName(def)}
          </h3>
        </div>

        {/* Stars */}
        <div
          className="flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 border border-amber-400/30 text-amber-300 text-xs font-bold shrink-0"
          aria-label={`${def.stars} estrellas`}
        >
          <span>{def.stars}</span>
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
        </div>
      </div>

      {/* Art + Trigger badge */}
      <div className="my-2.5 flex items-center gap-3">
        <CardArt cardId={def.id} type={def.type} className="w-14 h-14 shrink-0" />
        <div className="text-xs text-amber-100/80 leading-snug line-clamp-3">
          {cardText(def)}
        </div>
      </div>

      {/* Bottom: Trigger icon + HP squares */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-200/10">
        <div className="flex items-center gap-1 text-[11px]">
          {def.trigger === 'onReveal' && (
            <span className="inline-flex items-center gap-1 text-emerald-300 font-medium" title="Al revelar">
              <ArrowDownCircle className="w-3.5 h-3.5 text-emerald-400" /> Revelar
            </span>
          )}
          {def.trigger === 'onDeath' && (
            <span className="inline-flex items-center gap-1 text-stone-300 font-medium" title="Al morir">
              <Skull className="w-3.5 h-3.5 text-stone-200" /> Morir
            </span>
          )}
          {def.trigger === 'permanent' && (
            <span className="inline-flex items-center gap-1 text-rose-300 font-medium" title="Permanente">
              <Square className="w-3 h-3 fill-rose-500 text-rose-400" /> Perm.
            </span>
          )}
          {!def.trigger && <span className="text-stone-400">Normal</span>}
        </div>

        {/* Colored HP squares (counted right-to-left) */}
        <div className="flex items-center gap-1" aria-label={`HP ${Math.max(0, def.hp - slot.damage)}/${def.hp}`}>
          {def.hpColors.map((color, idx) => {
            const isDamaged = idx >= damagedStartIndex;
            return (
              <div
                key={idx}
                className={[
                  'w-5 h-5 rounded border flex items-center justify-center text-[10px] font-bold transition-all',
                  HP_COLOR_CLASS[color],
                  isDamaged ? 'opacity-35 ring-1 ring-white/50' : 'shadow-sm',
                ].join(' ')}
              >
                {isDamaged ? '✕' : ''}
              </div>
            );
          })}
        </div>
      </div>

      {canAttack && onSelect && (
        <div className="mt-2 text-center rounded-lg bg-amber-500/20 border border-amber-400/40 py-1 text-xs font-semibold text-amber-200 group-hover:bg-amber-500/30">
          Atacar objetivo
        </div>
      )}
    </motion.button>
  );
}
