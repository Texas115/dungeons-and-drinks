import { Award, Sparkles, Zap } from 'lucide-react';
import { getSpellById, type SpellSpeed } from '@dnd/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { Carta } from './Carta.js';
import { WoodcutArt } from './WoodcutArt.js';

interface CartaHechizoProps {
  cardId: string;
  playable: boolean;
  selected?: boolean;
  discardMode?: boolean;
  pulseFast?: boolean;
  disabledReason?: string;
  onClick?: () => void;
}

const SPEED_META: Record<
  SpellSpeed,
  { label: string; borderHex: string; tagClass: string }
> = {
  slow: {
    label: 'LENTO',
    borderHex: 'border-[var(--hierro)]',
    tagClass: 'bg-[var(--hierro)] text-[#F7F1E3]',
  },
  fast: {
    label: 'RÁPIDO',
    borderHex: 'border-[var(--azul-tinta)]',
    tagClass: 'bg-[var(--azul-tinta)] text-[#F7F1E3]',
  },
  bonus: {
    label: 'BONUS',
    borderHex: 'border-[var(--violeta)]',
    tagClass: 'bg-[var(--violeta)] text-[#F7F1E3]',
  },
};

export function CartaHechizo({
  cardId,
  playable,
  selected = false,
  discardMode = false,
  pulseFast = false,
  disabledReason,
  onClick,
}: CartaHechizoProps) {
  const { cardName, cardText } = useI18n();
  const spell = getSpellById(cardId);
  const meta = SPEED_META[spell.speed];
  const interactive = (playable || discardMode) && Boolean(onClick);

  return (
    <button
      type="button"
      onClick={interactive ? onClick : undefined}
      disabled={!interactive}
      title={disabledReason ?? cardText(spell)}
      aria-pressed={selected}
      className={[
        'text-left transition-transform duration-150 shrink-0 focus-visible:outline-none',
        interactive ? 'cursor-pointer' : 'cursor-default opacity-65',
        selected ? '-translate-y-3' : interactive ? 'hover:-translate-y-1.5' : '',
      ].join(' ')}
    >
      <Carta
        className={[
          'w-[172px] min-h-[132px] p-2 justify-between',
          meta.borderHex,
          pulseFast ? 'spell-pulse-fast' : '',
          selected ? 'ring-3 ring-[var(--bosque)]' : '',
          discardMode ? 'ring-2 ring-[var(--sello)]' : '',
        ].join(' ')}
      >
        <div>
          <div className="flex items-center justify-between gap-1.5 mb-0.5">
            <span
              className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-ui text-[10px] font-bold uppercase tracking-wider ${meta.tagClass}`}
            >
              {spell.speed === 'fast' && <Zap className="w-3 h-3" />}
              {spell.speed === 'slow' && <Sparkles className="w-3 h-3" />}
              {spell.speed === 'bonus' && <Award className="w-3 h-3" />}
              {meta.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 my-1">
            <div className="w-8 h-8 shrink-0 rounded-[4px] border border-[rgba(42,30,20,0.25)] bg-[var(--pergamino-2)] p-0.5">
              <WoodcutArt cardId={spell.id} type="spell" speed={spell.speed} />
            </div>
            <h4 className="font-titulo text-[15px] leading-tight font-bold text-[var(--tinta)]">
              {cardName(spell)}
            </h4>
          </div>
        </div>

        <p className="text-[13px] leading-snug text-[var(--tinta)]">
          {cardText(spell)}
        </p>
      </Carta>
    </button>
  );
}
