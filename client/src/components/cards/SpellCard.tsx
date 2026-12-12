import { motion } from 'framer-motion';
import { Sparkles, Zap, Award } from 'lucide-react';
import { getSpellById } from '@dnd/shared';
import { useI18n } from '../../i18n/I18nContext.js';
import { CardArt } from '../art/CardArt.js';

interface SpellCardProps {
  cardId: string;
  playable: boolean;
  highlightDiscard?: boolean;
  onClick?: () => void;
}

export function SpellCard({
  cardId,
  playable,
  highlightDiscard,
  onClick,
}: SpellCardProps) {
  const { cardName, cardText } = useI18n();
  const spell = getSpellById(cardId);

  const badgeStyle =
    spell.speed === 'fast'
      ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
      : spell.speed === 'bonus'
        ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
        : 'bg-purple-500/20 text-purple-300 border-purple-400/40';

  const speedLabel =
    spell.speed === 'fast' ? 'RÁPIDO' : spell.speed === 'bonus' ? 'BONUS' : 'LENTO';

  return (
    <motion.button
      type="button"
      whileHover={playable || highlightDiscard ? { y: -6 } : undefined}
      onClick={(playable || highlightDiscard) && onClick ? onClick : undefined}
      disabled={(!playable && !highlightDiscard) || !onClick}
      title={cardText(spell)}
      className={[
        'tavern-panel rounded-xl p-3 text-left flex flex-col justify-between min-w-[165px] max-w-[200px] shrink-0 transition-all',
        playable
          ? 'cursor-pointer border-amber-400/60 hover:border-amber-300 hover:shadow-[0_0_18px_rgba(245,158,11,0.28)]'
          : highlightDiscard
            ? 'cursor-pointer border-rose-400/80 hover:border-rose-300 hover:shadow-[0_0_18px_rgba(244,63,94,0.3)]'
            : 'opacity-70 cursor-default',
      ].join(' ')}
    >
      <div className="flex items-center justify-between gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${badgeStyle}`}
        >
          {spell.speed === 'fast' && <Zap className="w-3 h-3" />}
          {spell.speed === 'slow' && <Sparkles className="w-3 h-3" />}
          {spell.speed === 'bonus' && <Award className="w-3 h-3" />}
          {speedLabel}
        </span>
      </div>

      <div className="my-2 flex items-center gap-2">
        <CardArt
          cardId={spell.id}
          type="spell"
          speed={spell.speed}
          className="w-10 h-10 shrink-0"
        />
        <div className="font-tavern text-sm font-bold text-amber-100 leading-tight">
          {cardName(spell)}
        </div>
      </div>

      <p className="text-[11px] text-stone-300 leading-snug line-clamp-3">
        {cardText(spell)}
      </p>

      {highlightDiscard && (
        <div className="mt-2 text-center rounded bg-rose-500/25 border border-rose-400/40 py-0.5 text-[11px] font-semibold text-rose-200">
          Descartar
        </div>
      )}
      {!highlightDiscard && playable && (
        <div className="mt-2 text-center rounded bg-amber-500/20 border border-amber-400/40 py-0.5 text-[11px] font-semibold text-amber-200">
          Jugar
        </div>
      )}
    </motion.button>
  );
}
