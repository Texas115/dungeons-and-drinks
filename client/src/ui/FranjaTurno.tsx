import type { GamePhase } from '@dnd/shared';
import { Boton } from './Boton.js';

interface FranjaTurnoProps {
  phase: GamePhase;
  activePlayerName: string;
  isMyTurn: boolean;
  attacksRemaining: number;
  hasAttackableTargets: boolean;
  stagedEnemyName: string | null;
  spellTargetEnemyName: string | null;
  spellSecondsLeft: number | null;
  totalSpellSeconds: number;
  hasPassedWindow: boolean;
  myHandCount: number;
  onConfirmAttack?: () => void;
  onCancelStagedAttack?: () => void;
  onSkipTurn?: () => void;
  onPassWindow?: () => void;
}

export function FranjaTurno({
  phase,
  activePlayerName,
  isMyTurn,
  attacksRemaining,
  hasAttackableTargets,
  stagedEnemyName,
  spellTargetEnemyName,
  spellSecondsLeft,
  totalSpellSeconds,
  hasPassedWindow,
  myHandCount,
  onConfirmAttack,
  onCancelStagedAttack,
  onSkipTurn,
  onPassWindow,
}: FranjaTurnoProps) {
  const stepIndex = phase === 'DISCARD_EXCESS' ? 2 : 1; // 0: Inicio, 1: Ataque, 2: Fin

  let promptText = '';
  if (phase === 'ATTACK_TARGET') {
    if (!isMyTurn) {
      promptText = `Turno de ${activePlayerName} — esperando su ataque.`;
    } else if (attacksRemaining <= 0) {
      promptText = 'Visión borrosa te impide atacar este turno.';
    } else if (!hasAttackableTargets) {
      promptText = 'No hay enemigos atacables este turno.';
    } else if (stagedEnemyName) {
      promptText = `Objetivo elegido: ${stagedEnemyName}. Confirma para lanzar el ataque.`;
    } else {
      promptText = 'Tu turno — Elige un enemigo para atacar.';
    }
  } else if (phase === 'SPELL_WINDOW') {
    const targetPhrase = spellTargetEnemyName
      ? `${activePlayerName} ataca a ${spellTargetEnemyName}.`
      : `${activePlayerName} lanza un hechizo.`;
    promptText = `${targetPhrase} ${
      isMyTurn ? 'Juega un hechizo o pulsa «Listo».' : 'Juega un hechizo rápido o pulsa «Listo».'
    }`;
  } else if (phase === 'DISCARD_EXCESS') {
    promptText = isMyTurn
      ? `Descarta hasta tener 3 hechizos (tienes ${myHandCount}).`
      : `${activePlayerName} descarta exceso de hechizos.`;
  } else if (phase === 'GAME_OVER') {
    promptText = 'La partida ha terminado.';
  }

  const ratio =
    spellSecondsLeft !== null && totalSpellSeconds > 0
      ? Math.max(0, Math.min(1, spellSecondsLeft / totalSpellSeconds))
      : 0;
  const circumference = 2 * Math.PI * 16;

  return (
    <section
      aria-live="polite"
      className="surface-pergamino rounded-[6px] border-2 border-[var(--laton)] px-3.5 py-2 shadow-[0_2px_0_rgba(0,0,0,0.35)] flex flex-wrap items-center justify-between gap-2"
    >
      <div className="space-y-1">
        {/* Small 3-step phase indicator */}
        <div className="flex items-center gap-2 font-ui text-xs font-semibold text-[var(--tinta-suave)]">
          {['Inicio', 'Ataque', 'Fin'].map((step, idx) => (
            <span key={step} className="inline-flex items-center gap-2">
              <span
                className={
                  idx === stepIndex
                    ? 'font-bold text-[var(--tinta)] underline decoration-2 decoration-[var(--laton)] underline-offset-4'
                    : ''
                }
              >
                {step}
              </span>
              {idx < 2 && <span aria-hidden="true">·</span>}
            </span>
          ))}
        </div>

        <p className="font-titulo text-xl sm:text-2xl font-bold text-[var(--tinta)] leading-snug">
          {promptText}
        </p>
      </div>

      {/* Contextual single action area */}
      <div className="flex flex-wrap items-center gap-2.5">
        {phase === 'ATTACK_TARGET' && isMyTurn && stagedEnemyName && onConfirmAttack && (
          <>
            <Boton variante="primario" onClick={onConfirmAttack}>
              Atacar a {stagedEnemyName}
            </Boton>
            {onCancelStagedAttack && (
              <Boton variante="secundario" onClick={onCancelStagedAttack}>
                Cancelar
              </Boton>
            )}
          </>
        )}

        {phase === 'ATTACK_TARGET' &&
          isMyTurn &&
          (attacksRemaining <= 0 || !hasAttackableTargets) &&
          onSkipTurn && (
            <Boton variante="laton" onClick={onSkipTurn}>
              Pasar turno
            </Boton>
          )}

        {phase === 'SPELL_WINDOW' && (
          <div className="flex items-center gap-3">
            {spellSecondsLeft !== null && (
              <div
                className="relative w-10 h-10 flex items-center justify-center tabular-nums"
                aria-label={`${spellSecondsLeft} segundos restantes`}
              >
                <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="rgba(42,30,20,0.18)"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="var(--azul-tinta)"
                    strokeWidth="3.5"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - ratio)}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute font-ui text-xs font-bold text-[var(--tinta)]">
                  {spellSecondsLeft}
                </span>
              </div>
            )}

            {onPassWindow && (
              <Boton
                variante={hasPassedWindow ? 'secundario' : 'primario'}
                disabled={hasPassedWindow}
                onClick={onPassWindow}
              >
                {hasPassedWindow ? 'Listo' : 'Listo'}
              </Boton>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
