import type { Language } from '@dnd/shared';

export interface GuideSection {
  id:
    | 'turno'
    | 'hechizos'
    | 'ventana'
    | 'enemigos'
    | 'borracho'
    | 'puntuacion'
    | 'bebida';
  title: Record<Language, string>;
  keywords: string[];
  bullets: Record<Language, string[]>;
}

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'turno',
    title: { es: 'Tu turno en 3 pasos', en: 'Your Turn in 3 Steps' },
    keywords: ['turno', 'inicio', 'ataque', 'fin', 'robar', 'descartar', 'turn'],
    bullets: {
      es: [
        '1. Inicio: la Mazmorra se repone a 3 enemigos (activan Al revelar), robas 1 Hechizo y, si no tienes Borracho, robas uno.',
        '2. Ataque (obligatorio): eliges una criatura y confirmas el ataque. Se abre la Ventana de hechizos y luego haces 1 daño base (+ modificadores).',
        '3. Fin: si tienes más de 3 hechizos en mano, descartas hasta 3 y pasa el turno a la izquierda.',
      ],
      en: [
        '1. Start: Dungeon refills to 3 enemies (triggers On Reveal), draw 1 Spell, and draw a Drunk card if you have none.',
        '2. Attack (mandatory): pick a creature and confirm. Spell Window opens, then you deal 1 base damage (+ modifiers).',
        '3. End: if holding > 3 spells, discard down to 3 and pass turn clockwise.',
      ],
    },
  },
  {
    id: 'hechizos',
    title: { es: 'Tipos de hechizo', en: 'Spell Types' },
    keywords: ['hechizo', 'lento', 'rapido', 'bonus', 'slow', 'fast', 'carta'],
    bullets: {
      es: [
        'LENTO (borde hierro): solo se juega en tu turno.',
        'RÁPIDO (borde azul tinta): se juega en cualquier Ventana de hechizos, incluso en turnos ajenos.',
        'BONUS (borde violeta): no se juega; suma o resta puntos al final si la conservas en mano.',
      ],
      en: [
        'SLOW (iron border): playable only on your turn.',
        'FAST (ink-blue border): playable in any Spell Window, including other players’ turns.',
        'BONUS (violet border): never played; adds or subtracts points at end of game if kept in hand.',
      ],
    },
  },
  {
    id: 'ventana',
    title: { es: 'Ventana de hechizos', en: 'Spell Window' },
    keywords: ['ventana', 'pila', 'stack', 'orden', 'listo', 'alcoholemia', 'cancelar'],
    bullets: {
      es: [
        'Al declarar un ataque, todos pueden jugar hechizos (fuera de turno solo Rápidos).',
        'Pulsa «Listo» cuando no quieras jugar más. Al confirmar todos o acabar el tiempo, todo se resuelve.',
        'Orden de resolución: el primero que llega a la mesa se resuelve primero (Alcoholemia cancela un hechizo pendiente).',
      ],
      en: [
        'When an attack is declared, everyone may play spells (out of turn: Fast only).',
        'Click «Ready» when done. Once everyone confirms or timer expires, the stack resolves.',
        'Resolution order: first played resolves first (Blood Alcohol cancels a pending spell).',
      ],
    },
  },
  {
    id: 'enemigos',
    title: { es: 'Enemigos y vida sin números', en: 'Enemies & Health Bars' },
    keywords: ['enemigo', 'monstruo', 'jefe', 'vida', 'hp', 'revelar', 'morir', 'permanente', 'boss'],
    bullets: {
      es: [
        'Vida sobre la cabeza: cada muesca o corazón rojo es 1 punto de vida; al recibir daño se rompe. En la última vida tiembla.',
        'Iconos: Flecha verde = Al revelar · Calavera = Al morir · Cuadrado rojo = Permanente. Pulsa el botón «i» para leer la carta completa.',
        'El Jefe (más grande y con aura dorada) espera al fondo del mazo: al morir el Jefe, la partida termina de inmediato.',
      ],
      en: [
        'Overhead health: each red notch or heart is 1 HP; taking damage cracks it. At 1 HP the creature trembles.',
        'Icons: Green arrow = On Reveal · Skull = On Death · Red square = Permanent. Click «i» to read the full card.',
        'The Boss (larger, golden aura) waits at the bottom of the deck: killing the Boss ends the game immediately.',
      ],
    },
  },
  {
    id: 'borracho',
    title: { es: 'Cartas Borracho', en: 'Drunk Cards' },
    keywords: ['borracho', 'acusar', 'votacion', 'penalizacion', 'social', 'drunk'],
    bullets: {
      es: [
        'Tu carta Borracho está visible en la peana de tu personaje y debes cumplir su regla al hablar o jugar.',
        'Cuando derrotas un enemigo, descartas tu carta Borracho y robas una nueva.',
        'Si alguien te pilla incumpliéndola y la mesa confirma la acusación, pierdes la carta boca abajo (−1 punto) hasta tu próximo Inicio.',
      ],
      en: [
        'Your Drunk card sits visible on your character plinth and must be obeyed while speaking or playing.',
        'Defeating an enemy replaces your Drunk card with a new one.',
        'If caught breaking it and confirmed by the table, it flips face down (−1 pt) until your next Start phase.',
      ],
    },
  },
  {
    id: 'puntuacion',
    title: { es: 'Puntuación final', en: 'Final Scoring' },
    keywords: ['puntos', 'estrellas', 'ganar', 'puntuacion', 'bonus', 'score'],
    bullets: {
      es: [
        '+1 punto por cada estrella de los Monstruos y Jefes derrotados bajo tu personaje.',
        '+1 / +2 por cada carta BONUS positiva en tu mano al terminar.',
        '−1 por cada carta BONUS negativa en mano y −1 por cada Borracho incumplido.',
      ],
      en: [
        '+1 point per star on Monsters and Bosses you defeated.',
        '+1 / +2 per positive BONUS card kept in hand at game end.',
        '−1 per negative BONUS card in hand and −1 per failed Drunk card.',
      ],
    },
  },
  {
    id: 'bebida',
    title: { es: 'Modo Bebida', en: 'Drinking Mode' },
    keywords: ['bebida', 'trago', 'sorbo', 'alcohol', 'responsable', 'color', 'drink'],
    bullets: {
      es: [
        'Los segmentos de vida se cuentan de derecha a izquierda: cada color y letra (C = Chupito, J = Jarra, V = Vaso) indica qué beber al dañar.',
        'Juego responsable: solo mayores de edad, bebe con moderación, sustituye por bebida sin alcohol cuando quieras y nunca conduzcas.',
      ],
      en: [
        'HP segments count right-to-left: each color & letter indicates what to drink when dealing damage.',
        'Drink responsibly: adults only, moderate pace, substitute non-alcoholic drinks anytime, and never drive.',
      ],
    },
  },
];
