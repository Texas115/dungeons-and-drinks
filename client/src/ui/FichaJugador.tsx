import { useState } from 'react';
import { MoreHorizontal, Star } from 'lucide-react';
import { getEnemyById, type PublicPlayerView } from '@dnd/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { PLAYER_TOKEN_META } from '../types/socket.js';
import { CartaBorracho } from './CartaBorracho.js';

interface FichaJugadorProps {
  player: PublicPlayerView;
  isTurn: boolean;
  isMe: boolean;
  isHostPlayer: boolean;
  viewerIsHost: boolean;
  canAccuseDrunk: boolean;
  showDrunkSlot: boolean;
  onAccuseDrunk?: () => void;
  onKickPlayer?: () => void;
}

export function FichaJugador({
  player,
  isTurn,
  isMe,
  isHostPlayer,
  viewerIsHost,
  canAccuseDrunk,
  showDrunkSlot,
  onAccuseDrunk,
  onKickPlayer,
}: FichaJugadorProps) {
  const { cardName } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmKick, setConfirmKick] = useState(false);

  const meta = PLAYER_TOKEN_META[player.color];
  const initial = player.name.trim().charAt(0).toUpperCase() || '?';
  const visibleBacks = Math.min(player.spellCount, 5);
  const trophyTooltip =
    player.defeatedEnemies.length > 0
      ? player.defeatedEnemies
          .map((id) => {
            const en = getEnemyById(id);
            return `${cardName(en)} (${en.stars}★)`;
          })
          .join(' · ')
      : 'Sin trofeos aún';

  return (
    <div
      style={{ borderTop: `3px solid ${meta.hex}` }}
      className={[
        'surface-pergamino relative rounded-[6px] border border-[var(--tinta)] p-3 flex flex-col gap-2.5 shadow-[0_2px_0_rgba(0,0,0,0.35)] transition-transform',
        isTurn ? '-translate-y-1 ring-2 ring-[var(--laton)]' : '',
      ].join(' ')}
    >
      {/* Header: Wooden/Brass Token Disc + Name + Points */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            style={{ backgroundColor: meta.hex, color: meta.textHex }}
            className="w-10 h-10 shrink-0 rounded-full border-2 border-[var(--laton)] flex flex-col items-center justify-center shadow-[0_2px_0_rgba(0,0,0,0.3)]"
            title={`${meta.label} (${meta.shape})`}
          >
            <span className="font-titulo text-sm leading-none font-bold">{initial}</span>
            <span className="text-[10px] leading-none mt-0.5">{meta.shape}</span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-titulo text-base font-bold text-[var(--tinta)] truncate">
                {player.name}
              </span>
              {isMe && (
                <span className="rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino-2)] px-1.5 py-0.5 font-ui text-[11px] font-bold text-[var(--tinta)]">
                  Tú
                </span>
              )}
              {isTurn && (
                <span className="rounded-[4px] bg-[var(--laton)] px-1.5 py-0.5 font-ui text-[11px] font-bold text-[var(--tinta)]">
                  TURNO
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 font-ui text-xs text-[var(--tinta-suave)]">
              {isHostPlayer && <span>Anfitrión</span>}
              {!player.connected && <span className="text-[var(--sello)] font-semibold">Desconectado</span>}
              {player.cannotAttackNextTurn && (
                <span className="text-[var(--sello)] font-semibold">Visión borrosa</span>
              )}
              {player.silencedUntilNextTurn && (
                <span className="text-[var(--violeta)] font-semibold">Silenciado</span>
              )}
            </div>
          </div>
        </div>

        {/* Score + Host ⋯ menu */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="text-right tabular-nums"
            aria-label={`${player.currentPoints} puntos`}
          >
            <div className="font-titulo text-2xl leading-none font-bold text-[var(--tinta)]">
              {player.currentPoints}
            </div>
            <div className="font-ui text-[11px] font-semibold text-[var(--tinta-suave)]">
              pts
            </div>
          </div>

          {viewerIsHost && !isMe && onKickPlayer && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen((v) => !v);
                  setConfirmKick(false);
                }}
                aria-label={`Opciones de ${player.name}`}
                className="rounded-[4px] p-1 text-[var(--tinta-suave)] hover:bg-[var(--pergamino-2)] hover:text-[var(--tinta)] cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div className="surface-pergamino absolute right-0 top-7 z-20 w-44 rounded-[4px] border border-[var(--tinta)] p-2 shadow-[0_3px_0_rgba(0,0,0,0.35)]">
                  {!confirmKick ? (
                    <button
                      type="button"
                      onClick={() => setConfirmKick(true)}
                      className="w-full rounded-[4px] px-2 py-1.5 text-left font-ui text-xs font-semibold text-[var(--sello)] hover:bg-[var(--pergamino-2)] cursor-pointer"
                    >
                      Expulsar jugador
                    </button>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="font-ui text-xs text-[var(--tinta)]">
                        ¿Expulsar a {player.name}?
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setConfirmKick(false);
                            onKickPlayer();
                          }}
                          className="flex-1 rounded-[4px] bg-[var(--sello)] px-2 py-1 font-ui text-xs font-semibold text-white cursor-pointer"
                        >
                          Sí
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenuOpen(false)}
                          className="flex-1 rounded-[4px] border border-[var(--tinta)] px-2 py-1 font-ui text-xs font-semibold text-[var(--tinta)] cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Hand card-backs & Trophies row */}
      <div className="flex items-center justify-between gap-2 border-t border-[rgba(42,30,20,0.18)] pt-2">
        {/* Mini card backs */}
        <div
          className="flex items-center gap-1.5"
          title={`${player.spellCount} carta(s) de hechizo en mano`}
        >
          <div className="flex items-center">
            {Array.from({ length: visibleBacks }).map((_, i) => (
              <span
                key={i}
                style={{ marginLeft: i === 0 ? 0 : '-6px' }}
                className="inline-block w-3.5 h-5 rounded-[2px] border border-[var(--tinta)] bg-[var(--azul-tinta)] shadow-[1px_1px_0_rgba(0,0,0,0.3)]"
              />
            ))}
            {player.spellCount === 0 && (
              <span className="font-ui text-xs text-[var(--tinta-suave)]">Sin mano</span>
            )}
          </div>
          {player.spellCount > 0 && (
            <span className="font-ui text-xs font-semibold text-[var(--tinta-suave)] tabular-nums">
              {player.spellCount}
            </span>
          )}
        </div>

        {/* Trophy miniatures stack */}
        <div
          className="flex items-center gap-1.5 font-ui text-xs font-semibold text-[var(--tinta)] tabular-nums cursor-help"
          title={trophyTooltip}
        >
          <span>Trofeos: {player.defeatedEnemies.length}</span>
          {player.defeatedEnemies.length > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[var(--laton)]">
              <Star className="w-3.5 h-3.5 fill-[var(--laton)] text-[var(--tinta)]" />
            </span>
          )}
        </div>
      </div>

      {/* Always visible Drunk card when active (unless Eurogamer serio) */}
      {showDrunkSlot && (
        <CartaBorracho
          cardId={player.activeDrunkCardId}
          failedCount={player.failedDrunkCount}
          canAccuse={canAccuseDrunk}
          onAccuse={onAccuseDrunk}
        />
      )}
    </div>
  );
}
