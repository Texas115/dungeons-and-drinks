# Plan de Implementación — Dungeons & Drinks (Online Multijugador)

## 1. Arquitectura general

Monorepo TypeScript con **npm workspaces** (`shared`, `server`, `client`) donde el servidor es la única fuente de verdad y toda la lógica de reglas vive en un módulo puro compartido sin dependencias de UI ni red.

```text
dungeons-and-drinks/
├── package.json                 # Workspaces y scripts (dev, test, build)
├── tsconfig.base.json
├── README.md                    # Setup, despliegue, cartas oficiales vs originales, cómo añadir cartas
├── PLAN.md                      # Plan de arquitectura y fases
├── shared/
│   ├── data/cards.json          # 30 Monstruos, 7 Jefes, 38 Hechizos, 30 Borrachos
│   ├── i18n/{es,en}.json        # Textos en español + estructura i18n lista para inglés
│   └── engine/
│       ├── types.ts             # Estado, acciones, eventos, cartas, proyección
│       ├── rng.ts               # PRNG seedable (determinismo en tests y bots)
│       ├── cards.ts             # Carga y validación de cards.json
│       ├── effects.ts           # Handlers componibles (onReveal, onDeath, permanent, spell)
│       ├── setup.ts             # Preparación por nº jugadores (8/10/12/14/16) y variantes
│       ├── reducer.ts           # validateAction + applyAction (máquina de estados pura)
│       ├── scoring.ts           # Puntuación final y desglose
│       ├── projection.ts        # Vista sanitizada por jugador (oculta manos ajenas y mazo)
│       └── __tests__/           # Tests unitarios Vitest + simulador de bots aleatorios
├── server/
│   └── src/
│       ├── index.ts             # HTTP + Socket.IO + healthcheck
│       ├── roomManager.ts       # Salas en memoria con código 4-5 letras, TTL y reconexión
│       ├── gameController.ts    # Timers de ventana de hechizos, votaciones Borracho y turnos
│       └── socketHandlers.ts    # Validación Zod y emisión de estado proyectado por socket
└── client/
    └── src/
        ├── audio/               # Efectos sonoros Web Audio API + toggle silenciar
        ├── i18n/                # Hook de traducción (es/en)
        ├── components/
        │   ├── art/             # Arte SVG propio estilo taberna oscura de fantasía
        │   ├── lobby/           # Crear/unirse por código/enlace, color de ficha, variantes
        │   ├── board/           # Mazmorra (3 cartas), mazos, pila de hechizos, fichas jugadores
        │   ├── cards/           # Monstruo/Jefe (cuadrados HP de color), Hechizo, Borracho, tooltips
        │   ├── modals/          # Cómo jugar, votación Borracho, aviso Modo Bebida, fin de partida
        │   └── chat/            # Chat de texto y reacciones rápidas
        └── hooks/               # useSocket, useGameState, useSound
```

---

## 2. Motor de reglas (`/shared/engine`)

- **Máquina de estados pura:** `SETUP` → `TURN_START` → `ATTACK_TARGET` → `SPELL_WINDOW` → `SPELL_RESOLUTION` → `TURN_END` (con subestado `DISCARD_EXCESS` si hay > 3 hechizos) → siguiente jugador en sentido horario, o `GAME_OVER` al morir el Jefe (o los 3 Jefes en variante **Triple Jefe**).
- **Seguridad y privacidad:** `projectStateForPlayer(state, playerId)` filtra cualquier información oculta. Los demás jugadores solo ven el número de cartas de hechizo en tu mano (`spellCount`), nunca sus IDs ni el orden del mazo de Monstruos.
- **Sistema componible de efectos:** Cada carta declara un array de descriptores `{ kind, ...params }` en `cards.json` y se ejecuta mediante un registro tipado de handlers (`EFFECT_HANDLERS`), facilitando añadir cartas nuevas sin alterar la máquina de estados.
- **Pila visible de hechizos:** Los hechizos jugados durante `SPELL_WINDOW` se encolan en el servidor por timestamp de llegada (empate real resuelto con `rng`) y se muestran en tiempo real en la mesa antes de resolverse.

---

## 3. Multijugador y salas (`/server`)

- **Salas en memoria con TTL:** Códigos alfabéticos de 4–5 letras (sin `I/L/O/0`) y enlace directo `?room=CODIGO`. Limpieza automática tras inactividad.
- **Reconexión sin fricción:** Token de sesión (`sessionStorage`) por jugador en sala; al reconectar recupera su asiento, mano y ficha. El anfitrión puede **saltar turno** o **expulsar** a un jugador caído/AFK.
- **Validación server-side:** Validación de esquema (Zod) + validación de reglas del motor en cada acción; rechazo explícito si alguien intenta actuar fuera de turno, jugar hechizos lentos en turno ajeno o leer cartas secretas.

---

## 4. Contenido de cartas y variantes (`/shared/data/cards.json`)

- **30 Monstruos** (incluidos *Sirentini*, *Jelly Shot*, *Daiquirombie*, *Ghoula Libre*, *Witchsky* y el monstruo *Permanente* de doble daño al de menos puntos + originales con temática de cócteles/fantasía).
- **7 Jefes** (incluidos *Demonhatt…* y *Champangel* + 5 Jefes originales con borde dorado).
- **38 Hechizos** (~24 Lentos, ~10 Rápidos, 4 Bonus; incluidos todos los oficiales conocidos + originales).
- **30 Cartas Borracho** (las 3 conocidas + 27 retos sociales aptos para presencial o llamada).
- **Variantes configurables en el lobby:**
  1. **Modo "Bebida" (DRINKING):** Desactivado por defecto; bebidas y sorbos configurables por color de HP (rojo/amarillo/verde), contados de derecha a izquierda; aviso visual al atacante + botón "sin alcohol" + texto de juego responsable.
  2. **Triple Jefe:** 3 Jefes separados en el Setup; al aparecer el primero se descartan los Monstruos vivos y entran los otros 2 Jefes desde el fondo del mazo; la partida acaba al morir los 3.
  3. **Modo "Eurogamer serio":** Sin cartas Borracho (se omiten reglas que las mencionen).

---

## 5. Fases de implementación y verificación

1. **Fase 1 — Motor de juego (MVP) + Tests unitarios:**
   - Tipos, RNG determinista, carga de `cards.json` con **20 cartas MVP** (incluyendo todas las oficiales conocidas), máquina de estados completa, puntuación y proyección.
   - *Prueba:* Vitest cubriendo setup (2–6 jugadores), tabla de mazos, fases, orden de hechizos, cada monstruo/jefe conocido y puntuación.
2. **Fase 2 — Backend Socket.IO + Salas:**
   - `roomManager`, reconexión por token, timers de ventana de hechizos, acciones de anfitrión, validaciones server-side.
   - *Prueba:* Tests de integración socket-a-socket (partida completa, acciones ilegales rechazadas, manos secretas ocultas, reconexión).
3. **Fase 3 — Frontend MVP jugable:**
   - Estética de taberna oscura de fantasía, arte SVG propio, cuadrículas HP de color, animaciones Framer Motion, i18n (`es`), lobby, mesa responsiva (móvil primero + desktop), fin de partida y modal "Cómo jugar".
   - *Prueba:* Compilación limpia + partida completa E2E en local con múltiples pestañas.
4. **Fase 4 — Catálogo completo (30/7/38/30) + Variantes + Simulador de bots:**
   - Completar las 105 cartas en `cards.json`, activar las 3 variantes (Drinking, Triple Jefe, Eurogamer serio) y correr simulador automático de bots aleatorios.
   - *Prueba:* Vitest con 200+ partidas simuladas (2–6 jugadores y todas las variantes) sin deadlocks.
5. **Fase 5 — Pulido social, accesibilidad, audio y despliegue:**
   - Acusación y votación de cartas Borracho, chat y reacciones rápidas, audio Web Audio API con mute, accesibilidad por teclado/contraste y `README.md` (local + Render/Railway/Fly + Vercel/Netlify + tabla oficial vs original).
   - *Prueba:* Suite completa de tests + build de producción.

---

## 6. Decisiones de diseño confirmadas

1. **Hechizo *VIP*:** Hechizo **RÁPIDO** dirigido a **1 Enemigo en la Mazmorra** (Monstruo o Jefe): *"El enemigo elegido no puede ser atacado hasta el final de este turno."* Si se juega durante la ventana de hechizos sobre el objetivo ya elegido, ese ataque falla (0 daño). Si no quedan objetivos legales al inicio de la Fase de Ataque, el ataque se omite.
2. **Fallos de ataque / ataques omitidos:** El jugador sigue ejecutando Fase de Inicio (repone Mazmorra, roba 1 Hechizo, roba Borracho si no tiene) y Fase Final (descarta si > 3 y pasa turno). Si está bajo *Visión borrosa* o sin objetivos legales, salta directo a Fase Final. Si el objetivo elegido queda invalidado durante la ventana de hechizos (*VIP* o *Bacanal*), el ataque falla sin daño y los hechizos jugados se consumen.
3. **Cura de *Champangel*:** Afecta solo a **Monstruos** (no a otros Jefes en *Triple Jefe*). En Modo Bebida no se revierte bebida previa; si el monstruo vuelve a recibir daño en esos HP, se muestra de nuevo el aviso.
4. **Acusación de carta Borracho:** Configurable por el anfitrión en el lobby: votación por mayoría simple entre los demás jugadores (15 s, empate = absuelto, por defecto) o decisión del anfitrión/árbitro. Límite de 1 acusación por turno. Si se confirma, pasa boca abajo bajo el personaje (`−1 pt`) y roba nueva carta Borracho en su próxima Fase de Inicio.
5. **Pila de hechizos y *Alcoholemia*:** Los hechizos entran en la pila visible en orden de llegada al servidor (FIFO por timestamp; empate real aleatorio) y se resuelven al cerrar la ventana (20 s configurables, +5 s si alguien juega en los últimos 3 s). *Alcoholemia* permite cancelar cualquier hechizo pendiente en la pila antes de su resolución.
