import { useState } from 'react';
import { MoreHorizontal, Star } from 'lucide-react';
import {
  getDrunkById,
  getEnemyById,
  type CharacterAppearance,
  type PublicPlayerView,
} from '@dnd/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { PLAYER_TOKEN_META } from '../types/socket.js';
import { Boton } from '../ui/Boton.js';
import { Character3D } from './Character3D.js';

interface PersonajeJugadorProps {
  player: PublicPlayerView;
  appearance: CharacterAppearance;
  facePhotoDataUrl: string | null;
  isTurn: boolean;
  isMe: boolean;
  isHostPlayer: boolean;
  viewerIsHost: boolean;
  showDrunkSlot: boolean;
  canAccuseDrunk: boolean;
  sceneTint?: string;
  chatBubble?: string | null;
  isAttacking?: boolean;
  justScoredStars?: number | null;
  locallyHiddenPhoto?: boolean;
  onAccuseDrunk?: () => void;
  onToggleLocalHidePhoto?: () => void;
  onHostHidePhoto?: () => void;
  onKickPlayer?: () => void;
}

export function PersonajeJugador({
  player,
  appearance,
  facePhotoDataUrl,
  isTurn,
  isMe,
  isHostPlayer,
  viewerIsHost,
  showDrunkSlot,
  canAccuseDrunk,
  sceneTint,
  chatBubble,
  isAttacking = false,
  justScoredStars = null,
  locallyHiddenPhoto = false,
  onAccuseDrunk,
  onToggleLocalHidePhoto,
  onHostHidePhoto,
  onKickPlayer,
}: PersonajeJugadorProps) {
  const { cardName, cardText } = useI18n();
  const [drunkOpen, setDrunkOpen] = useState(false);
  const [confirmAccuse, setConfirmAccuse] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const meta = PLAYER_TOKEN_META[player.color];
  const drunkDef = player.activeDrunkCardId ? getDrunkById(player.activeDrunkCardId) : null;
  const visiblePhoto = locallyHiddenPhoto ? null : facePhotoDataUrl;

  const reaction = player.silencedUntilNextTurn
    ? 'silenced'
    : player.cannotAttackNextTurn
      ? 'drunk'
      : isTurn
        ? 'turn'
        : 'idle';

  const trophyTooltip =
    player.defeatedEnemies.length > 0
      ? player.defeatedEnemies
          .map((id) => {
            const en = getEnemyById(id);
            return `${cardName(en)} (${en.stars}★)`;
          })
          .join(' · ')
      : 'Sin trofeos';

  return (
    <div
      className={[
        'relative flex flex-col items-center shrink-0 w-[132px] sm:w-[152px] transition-transform duration-200',
        isTurn ? '-translate-y-2' : '',
        isAttacking ? '-translate-x-5 -translate-y-5 scale-105' : '',
      ].join(' ')}
    >
      {/* Floating +Stars Score Gain Popup */}
      {justScoredStars !== null && justScoredStars > 0 && (
        <div
          role="status"
          className="pointer-events-none absolute -top-9 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[var(--laton)] border-2 border-[#FFF4D6] px-3 py-0.5 font-titulo text-base font-extrabold text-[var(--tinta)] shadow-[0_3px_0_rgba(0,0,0,0.45)] whitespace-nowrap animate-bounce"
        >
          +{justScoredStars} ★
        </div>
      )}

      {/* Floating 4s Chat Bubble over Character's Head */}
      {chatBubble && (
        <div
          role="status"
          className="surface-pergamino absolute -top-7 left-1/2 z-30 -translate-x-1/2 w-max max-w-[168px] rounded-[6px] border border-[var(--tinta)] px-2.5 py-1 text-xs font-semibold text-[var(--tinta)] shadow-[0_2px_0_rgba(0,0,0,0.35)] text-center"
        >
          {chatBubble}
        </div>
      )}

      {/* Standing Character Sprite */}
      <div className="relative flex flex-col items-center">
        {/* Turn spotlight disc under feet */}
        <div
          aria-hidden="true"
          className={[
            'absolute bottom-0 w-24 h-5 rounded-full transition-all',
            isTurn
              ? 'bg-[rgba(176,133,47,0.48)] ring-2 ring-[var(--laton)]'
              : 'bg-[rgba(10,6,3,0.52)]',
          ].join(' ')}
        />

        <Character3D
          appearance={appearance}
          facePhotoDataUrl={visiblePhoto}
          reaction={reaction}
          facingAngle={-0.62}
          isAttacking={isAttacking}
          className="relative z-10 w-[100px] h-[108px] sm:w-[116px] sm:h-[124px]"
        />
      </div>

      {/* Wooden Plinth (Peana) with Emblem, Name, Score, Card-backs & Trophies */}
      <div
        style={{ borderTop: `3px solid ${meta.hex}` }}
        className={[
          'surface-pergamino relative z-10 -mt-1 w-full rounded-[6px] border border-[var(--tinta)] px-2 py-1.5 shadow-[0_3px_0_rgba(0,0,0,0.45)] transition-all',
          isTurn || justScoredStars ? 'ring-2 ring-[var(--laton)]' : '',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <span
              style={{ backgroundColor: meta.hex, color: meta.textHex }}
              className="w-5 h-5 shrink-0 rounded-full border border-[var(--laton)] inline-flex items-center justify-center text-[10px] font-bold"
              title={meta.label}
            >
              {meta.shape}
            </span>
            <span className="font-titulo text-xs sm:text-sm font-bold text-[var(--tinta)] truncate">
              {player.name}
            </span>
          </div>

          <span
            className="font-titulo text-base font-bold text-[var(--tinta)] tabular-nums shrink-0"
            title={`${player.currentPoints} puntos`}
          >
            {player.currentPoints}
          </span>
        </div>

        {/* Mini card-backs, trophies & subtle options */}
        <div className="mt-1 flex items-center justify-between gap-1 text-[11px] font-ui text-[var(--tinta-suave)]">
          <div className="flex items-center gap-1" title={`${player.spellCount} cartas en mano`}>
            <div className="flex items-center">
              {Array.from({ length: Math.min(player.spellCount, 4) }).map((_, i) => (
                <span
                  key={i}
                  style={{ marginLeft: i === 0 ? 0 : '-5px' }}
                  className="inline-block w-2.5 h-3.5 rounded-[1px] border border-[var(--tinta)] bg-[var(--azul-tinta)]"
                />
              ))}
            </div>
            <span className="tabular-nums font-semibold">{player.spellCount}</span>
          </div>

          <div
            className="inline-flex items-center gap-0.5 font-semibold text-[var(--tinta)] cursor-help"
            title={trophyTooltip}
          >
            <Star className="w-3 h-3 fill-[var(--laton)] text-[var(--tinta)]" />
            <span className="tabular-nums">{player.defeatedEnemies.length}</span>
          </div>

          {(isMe || isHostPlayer || (!isMe && (facePhotoDataUrl || viewerIsHost))) && (
            <div className="relative">
              {!isMe && (facePhotoDataUrl || viewerIsHost) ? (
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label={`Opciones de ${player.name}`}
                  className="rounded p-0.5 hover:bg-[var(--pergamino-2)] cursor-pointer"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>
              ) : (
                <span className="font-bold text-[10px] text-[var(--tinta)]">
                  {isTurn ? 'TURNO' : isMe ? 'Tú' : ''}
                </span>
              )}

              {menuOpen && (
                <div className="surface-pergamino absolute bottom-6 right-0 z-40 w-44 rounded-[4px] border border-[var(--tinta)] p-1.5 shadow-[0_3px_0_rgba(0,0,0,0.4)] space-y-1 text-xs">
                  {facePhotoDataUrl && onToggleLocalHidePhoto && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onToggleLocalHidePhoto();
                      }}
                      className="w-full rounded px-2 py-1 text-left font-semibold text-[var(--tinta)] hover:bg-[var(--pergamino-2)] cursor-pointer"
                    >
                      {locallyHiddenPhoto ? 'Mostrar foto' : 'Ocultar / Reportar foto'}
                    </button>
                  )}
                  {viewerIsHost && facePhotoDataUrl && onHostHidePhoto && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onHostHidePhoto();
                      }}
                      className="w-full rounded px-2 py-1 text-left font-semibold text-[var(--sello)] hover:bg-[var(--pergamino-2)] cursor-pointer"
                    >
                      Ocultar foto para todos
                    </button>
                  )}
                  {viewerIsHost && onKickPlayer && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onKickPlayer();
                      }}
                      className="w-full rounded px-2 py-1 text-left font-semibold text-[var(--sello)] hover:bg-[var(--pergamino-2)] cursor-pointer"
                    >
                      Expulsar jugador
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Compact Purple Goblet Drunk Tag (always visible; click to expand & accuse) */}
        {showDrunkSlot && (drunkDef || player.failedDrunkCount > 0) && (
          <div className="mt-1.5 relative">
            <button
              type="button"
              onClick={() => {
                setDrunkOpen((v) => !v);
                setConfirmAccuse(false);
              }}
              className="w-full rounded-[4px] border border-[var(--violeta)] bg-[#EFE4EB] px-1.5 py-0.5 text-left font-ui text-[11px] font-semibold text-[var(--violeta)] hover:bg-[#E5D3DF] flex items-center justify-between gap-1 cursor-pointer"
              title={drunkDef ? cardText(drunkDef) : 'Sin carta Borracho activa'}
            >
              <span className="truncate">
                {drunkDef ? cardName(drunkDef) : 'Sin Borracho'}
              </span>
              {player.failedDrunkCount > 0 && (
                <span className="rounded-full bg-[var(--sello)] px-1 text-[10px] text-white tabular-nums shrink-0">
                  −{player.failedDrunkCount}
                </span>
              )}
            </button>

            {drunkOpen && drunkDef && (
              <div className="surface-pergamino absolute bottom-8 left-1/2 z-40 w-56 -translate-x-1/2 rounded-[6px] border-2 border-[var(--violeta)] p-3 shadow-[0_4px_0_rgba(0,0,0,0.45)] space-y-2 text-left">
                <div className="font-ui text-xs font-bold uppercase text-[var(--violeta)]">
                  Borracho · {cardName(drunkDef)}
                </div>
                <p className="text-sm text-[var(--tinta)] leading-snug">{cardText(drunkDef)}</p>

                {canAccuseDrunk && onAccuseDrunk && (
                  <div className="pt-1 border-t border-[rgba(42,30,20,0.18)]">
                    {!confirmAccuse ? (
                      <button
                        type="button"
                        onClick={() => setConfirmAccuse(true)}
                        className="font-ui text-xs font-bold text-[var(--sello)] underline cursor-pointer"
                      >
                        ¿No cumple? Acusar
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <Boton
                          variante="peligro"
                          tamano="sm"
                          onClick={() => {
                            setDrunkOpen(false);
                            setConfirmAccuse(false);
                            onAccuseDrunk();
                          }}
                        >
                          Confirmar
                        </Boton>
                        <Boton
                          variante="secundario"
                          tamano="sm"
                          onClick={() => setConfirmAccuse(false)}
                        >
                          No
                        </Boton>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
