import { useState } from 'react';
import { Modal } from '../../ui/Modal.js';
import { Pestanas } from '../../ui/Pestanas.js';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

const RULE_TABS = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'turno', label: 'Turno' },
  { id: 'cartas', label: 'Cartas' },
  { id: 'puntuacion', label: 'Puntuación' },
];

export function HowToPlayModal({ open, onClose }: HowToPlayModalProps) {
  const [tab, setTab] = useState('resumen');

  return (
    <Modal open={open} onClose={onClose} title="Cómo jugar — Dungeons & Drinks">
      <div className="space-y-4">
        <Pestanas tabs={RULE_TABS} activeId={tab} onChange={setTab} />

        <div className="min-h-[210px] space-y-3 text-[15px] leading-relaxed text-[var(--tinta)]">
          {tab === 'resumen' && (
            <>
              <p>
                De <strong>2 a 6 jugadores</strong> exploran una mazmorra de taberna llena de{' '}
                <strong>Monstruos</strong> que otorgan estrellas. En tu turno atacas a un enemigo, pero{' '}
                <strong>todos</strong> pueden lanzar hechizos para ayudarte o sabotearte.
              </p>
              <p>
                Bajo el mazo de Monstruos aguarda el <strong>Jefe</strong> (marco de latón con remaches).{' '}
                <strong>Cuando muere el Jefe, la partida termina de inmediato</strong> y gana quien tenga más puntos.
              </p>
              <p>
                Cada jugador tiene una <strong>carta Borracho</strong> pública que impone una regla de comportamiento al hablar o jugar.
              </p>
            </>
          )}

          {tab === 'turno' && (
            <ol className="list-decimal pl-5 space-y-2">
              <li>
                <strong>Inicio:</strong> Si hay menos de 3 enemigos en la Mazmorra, se repone desde el mazo (activando habilidades <em>Al revelar</em>). Robas 1 Hechizo y, si no tienes carta Borracho, robas una nueva.
              </li>
              <li>
                <strong>Ataque (obligatorio):</strong> Selecciona un enemigo y confirma el ataque. Se abre la <strong>Ventana de hechizos</strong>: cualquiera puede jugar hechizos <strong>Rápidos</strong> y el jugador activo también <strong>Lentos</strong>. Cuando todos pulsan «Listo» o acaba el tiempo, se resuelven por orden de llegada y luego el ataque (1 daño base + modificadores).
              </li>
              <li>
                <strong>Fin:</strong> Si tienes más de 3 hechizos en mano, descarta hasta quedarte con 3 y pasa el turno a la izquierda.
              </li>
            </ol>
          )}

          {tab === 'cartas' && (
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Hechizo Lento (borde hierro):</strong> Solo jugable en tu turno.
              </li>
              <li>
                <strong>Hechizo Rápido (borde azul tinta):</strong> Jugable en cualquier ventana de hechizos, incluso en turnos ajenos.
              </li>
              <li>
                <strong>Hechizo Bonus (borde violeta):</strong> No se juega; suma o resta puntos si permanece en tu mano al final.
              </li>
              <li>
                <strong>Habilidades de enemigos:</strong> <em>AL REVELAR</em> (al entrar en la Mazmorra), <em>AL MORIR</em> (al ser derrotado) y <em>PERMANENTE</em> (siempre activa en mesa).
              </li>
              <li>
                <strong>Cartas Borracho:</strong> Si incumples la regla de tu carta y la sala lo confirma tras una acusación, pasa boca abajo bajo tu ficha (−1 punto) y robas una nueva en tu próximo Inicio.
              </li>
            </ul>
          )}

          {tab === 'puntuacion' && (
            <>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>+1 punto</strong> por cada estrella de los enemigos derrotados bajo tu ficha.</li>
                <li><strong>+1 / +2 puntos</strong> por cada carta BONUS positiva en mano al terminar.</li>
                <li><strong>−1 punto</strong> por cada carta BONUS negativa en mano al terminar.</li>
                <li><strong>−1 punto</strong> por cada carta Borracho incumplida.</li>
              </ul>
              <p className="border-t border-[rgba(42,30,20,0.2)] pt-3 text-sm text-[var(--tinta-suave)]">
                Juego responsable (Modo Bebida opcional): solo para mayores de edad, bebe con moderación, sustituye siempre por bebidas sin alcohol si lo prefieres y nunca conduzcas tras beber.
              </p>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
