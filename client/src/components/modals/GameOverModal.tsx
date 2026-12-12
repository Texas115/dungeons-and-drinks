import { getEnemyById, type ProjectedGameState } from '@dnd/shared';
import { useI18n } from '../../i18n/I18nContext.js';
import { PLAYER_TOKEN_META } from '../../types/socket.js';
import { Boton } from '../../ui/Boton.js';
import { Modal } from '../../ui/Modal.js';

interface GameOverModalProps {
  gameState: ProjectedGameState;
  isHost: boolean;
  onRematch: () => void;
  onLeave: () => void;
}

export function GameOverModal({
  gameState,
  isHost,
  onRematch,
  onLeave,
}: GameOverModalProps) {
  const { cardName } = useI18n();
  if (gameState.phase !== 'GAME_OVER' || !gameState.scores) return null;

  const podium = gameState.scores.slice(0, 3);

  return (
    <Modal open title="Fin de la partida — Puntuación final" maxWidthClass="max-w-3xl">
      <div className="space-y-6">
        {/* Podium */}
        <div className="grid gap-3 sm:grid-cols-3">
          {podium.map((s) => {
            const meta = PLAYER_TOKEN_META[s.color];
            const isWinner = gameState.winnerIds.includes(s.playerId);
            return (
              <div
                key={s.playerId}
                className={[
                  'rounded-[6px] border-2 p-3 text-center',
                  isWinner
                    ? 'border-[var(--laton)] bg-[var(--pergamino-2)]'
                    : 'border-[rgba(42,30,20,0.25)] bg-[#F5EDD9]',
                ].join(' ')}
              >
                <div className="font-ui text-xs font-bold uppercase tracking-wider text-[var(--tinta-suave)]">
                  {s.rank}º puesto
                </div>
                <div className="my-2 flex justify-center">
                  <span
                    style={{ backgroundColor: meta.hex, color: meta.textHex }}
                    className="w-11 h-11 rounded-full border-2 border-[var(--laton)] inline-flex flex-col items-center justify-center"
                  >
                    <span className="font-titulo text-sm leading-none font-bold">
                      {s.playerName.charAt(0).toUpperCase()}
                    </span>
                    <span className="text-[10px] leading-none mt-0.5">{meta.shape}</span>
                  </span>
                </div>
                <div className="font-titulo text-lg font-bold text-[var(--tinta)]">
                  {s.playerName}
                </div>
                <div className="font-titulo text-2xl font-bold text-[var(--tinta)] tabular-nums">
                  {s.total} pts
                </div>
              </div>
            );
          })}
        </div>

        {/* Line-by-line breakdown table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-[var(--tinta)] border-collapse">
            <thead>
              <tr className="border-b-2 border-[var(--tinta)] font-ui text-xs uppercase tracking-wider text-[var(--tinta-suave)]">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">Jugador</th>
                <th className="py-2 px-2 text-right">Estrellas</th>
                <th className="py-2 px-2 text-right">+Bonus</th>
                <th className="py-2 px-2 text-right">−Bonus</th>
                <th className="py-2 px-2 text-right">−Borrachos</th>
                <th className="py-2 pl-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(42,30,20,0.18)] tabular-nums">
              {gameState.scores.map((s) => {
                const player = gameState.players.find((p) => p.id === s.playerId);
                return (
                  <tr key={s.playerId}>
                    <td className="py-2.5 pr-2 font-ui font-bold">{s.rank}º</td>
                    <td className="py-2.5 pr-2">
                      <div className="font-bold">{s.playerName}</div>
                      {player && player.defeatedEnemies.length > 0 && (
                        <div className="text-xs text-[var(--tinta-suave)]">
                          Trofeos:{' '}
                          {player.defeatedEnemies
                            .map((id) => {
                              const en = getEnemyById(id);
                              return `${cardName(en)} (${en.stars}★)`;
                            })
                            .join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right font-semibold">+{s.enemyStars}</td>
                    <td className="py-2.5 px-2 text-right text-[var(--bosque)] font-semibold">
                      +{s.bonusPositive}
                    </td>
                    <td className="py-2.5 px-2 text-right text-[var(--sello)] font-semibold">
                      −{s.bonusNegative}
                    </td>
                    <td className="py-2.5 px-2 text-right text-[var(--sello)] font-semibold">
                      −{s.failedDrunks}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-titulo text-lg font-bold">
                      {s.total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap justify-end gap-3 border-t border-[rgba(42,30,20,0.2)] pt-4">
          <Boton variante="secundario" onClick={onLeave}>
            Salir
          </Boton>
          {isHost && (
            <Boton variante="primario" onClick={onRematch}>
              Revancha
            </Boton>
          )}
        </div>
      </div>
    </Modal>
  );
}
