import { useState } from 'react';
import { getDrunkById } from '@dnd/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { Boton } from './Boton.js';
import { WoodcutArt } from './WoodcutArt.js';

interface CartaBorrachoProps {
  cardId: string | null;
  failedCount: number;
  canAccuse: boolean;
  onAccuse?: () => void;
}

export function CartaBorracho({
  cardId,
  failedCount,
  canAccuse,
  onAccuse,
}: CartaBorrachoProps) {
  const { cardName, cardText } = useI18n();
  const [confirming, setConfirming] = useState(false);

  if (!cardId && failedCount === 0) return null;

  const def = cardId ? getDrunkById(cardId) : null;

  return (
    <div className="relative rounded-[6px] border-2 border-[var(--violeta)] bg-[#F0E6EC] p-2.5 text-[var(--tinta)] shadow-[0_2px_0_rgba(0,0,0,0.3)]">
      {failedCount > 0 && (
        <span
          title={`${failedCount} carta(s) Borracho incumplida(s)`}
          className="absolute -top-2 -right-2 inline-flex items-center justify-center rounded-full bg-[var(--sello)] border-2 border-[#F7F1E3] px-2 py-0.5 font-ui text-xs font-bold text-[#F7F1E3] tabular-nums shadow-xs"
        >
          −{failedCount}
        </span>
      )}

      {def ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 shrink-0 rounded-[4px] border border-[rgba(91,62,107,0.35)] bg-[#E4D5DF] p-0.5">
              <WoodcutArt cardId={def.id} type="drunk" />
            </div>
            <div className="font-ui text-xs font-bold uppercase tracking-wider text-[var(--violeta)]">
              Borracho · {cardName(def)}
            </div>
          </div>

          <p className="text-[14px] leading-snug text-[var(--tinta)]">{cardText(def)}</p>

          {canAccuse && onAccuse && (
            <div className="pt-1">
              {!confirming ? (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="font-ui text-xs font-semibold text-[var(--sello)] underline underline-offset-2 hover:text-[#6B1C16] cursor-pointer"
                >
                  ¿No cumple? Acusar
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <Boton
                    variante="peligro"
                    tamano="sm"
                    onClick={() => {
                      setConfirming(false);
                      onAccuse();
                    }}
                  >
                    Confirmar acusación
                  </Boton>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="font-ui text-xs text-[var(--tinta-suave)] hover:text-[var(--tinta)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="text-[14px] text-[var(--tinta-suave)] italic">
          Sin carta Borracho activa hasta su próximo turno.
        </div>
      )}
    </div>
  );
}
