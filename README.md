# Dungeons & Drinks — Online Multijugador

Aplicación web multijugador en tiempo real (2 a 6 jugadores) que implementa el juego de cartas y taberna **Dungeons & Drinks** mediante salas privadas por código (sin registro).

---

## Arquitectura del proyecto

Monorepo con **npm workspaces** (`shared`, `server`, `client`):

```text
dungeons-and-drinks/
├── package.json            # Scripts globales y workspaces
├── PLAN.md                 # Plan de arquitectura por fases
├── shared/
│   ├── data/cards.json     # Catálogo completo: 30 Monstruos, 7 Jefes, 38 Hechizos, 30 Borrachos
│   ├── i18n/{es,en}.json   # Textos en español e inglés
│   └── engine/             # Motor puro sin dependencias de UI ni red (fuente de verdad)
├── server/                 # Node.js + TypeScript + Express + Socket.IO + Zod
└── client/                 # React + Vite + TypeScript + Tailwind + Framer Motion
```

- **Servidor autoritativo:** toda acción se valida server-side con Zod y `validateAction()` antes de aplicarse al estado.
- **Privacidad de manos:** `projectStateForPlayer()` filtra el estado por socket para que cada jugador solo reciba sus propios hechizos secretos y nunca el orden del mazo de Monstruos.

---

## Instalación y ejecución local

Requisitos: **Node.js 20+** y **npm 10+**.

```bash
# 1. Instalar dependencias de todos los workspaces
npm install

# 2. Compilar el paquete compartido (@dnd/shared)
npm --workspace=shared run build

# 3. Levantar servidor (puerto 3001) + cliente Vite (puerto 5173)
npm run dev
```

Abre `http://localhost:5173` en dos o más pestañas para probar una sala multijugador en local.

*(Nota en Windows PowerShell si tienes restringida la ejecución de scripts `.ps1`: usa `npm.cmd run dev`, `npm.cmd test`, `npm.cmd run build`).*

### Scripts principales

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Ejecuta `server` (3001) y `client` (5173) en paralelo |
| `npm test` | Ejecuta la suite Vitest (motor, variantes, integración Socket.IO y 240 partidas simuladas con bots) |
| `npm run build` | Compila `shared`, `server` y genera el bundle de producción de `client` |
| `npm run typecheck` | Verificación estática TypeScript en los 3 workspaces |

---

## Despliegue 100% en Netlify (sin servicios externos)

Todo el proyecto (frontend + backend multijugador + almacenamiento de salas) corre **únicamente en Netlify** usando **Netlify Functions** (`netlify/functions/api.ts`) y **Netlify Blobs** (`@netlify/blobs`, incluido en el plan gratuito de Netlify). No necesitas Render, Railway, Redis ni bases de datos externas.

### Opción A — Conectar repositorio en Netlify (recomendado, 1 minuto)
1. Sube este repositorio a GitHub / GitLab / Bitbucket.
2. En [app.netlify.com](https://app.netlify.com/) pulsa **Add new site → Import an existing project**.
3. Netlify detecta automáticamente [netlify.toml](netlify.toml):
   - **Build command:** `npm run build:netlify`
   - **Publish directory:** `client/dist`
   - **Functions directory:** `netlify/functions`
4. Pulsa **Deploy site**. No hace falta configurar ninguna variable de entorno. Al terminar, comparte el enlace de tu sitio con tus amigos y juega.

### Opción B — Despliegue directo desde la terminal (Netlify CLI)
```bash
npm install
npm run build:netlify
npx netlify deploy --prod
```

*(Opcional: el servidor Express + Socket.IO en `server/` se mantiene para desarrollo local con `npm run dev`, donde también expone `/.netlify/functions/api` en memoria para probar exactamente el mismo flujo que producción).*

---

## Cómo añadir cartas nuevas

Todas las cartas viven en `shared/data/cards.json` y se componen mediante descriptores en `effects` sin necesidad de modificar el loop principal del motor (`shared/engine/effects.ts`):

1. Abre `shared/data/cards.json` y añade la entrada en `monsters`, `bosses`, `spells` o `drunks`.
2. Asegúrate de que el `id` sea único y de que en Monstruos/Jefes `hpColors.length === hp` (los cuadrados de HP se cuentan de derecha a izquierda en Modo Bebida).
3. Elige los descriptores de `effects` soportados (`draw_spells`, `modify_attack_damage`, `multiply_attack_damage`, `skip_next_attack`, `steal_random_spell`, `cancel_stack_spell`, `replace_dungeon_monster`, `protect_enemy_this_turn`, `extra_attack`, `heal_dungeon`, `damage_dungeon`, `pass_hands`, `silence_killer`, `restrict_attacker_lowest_score`, `double_damage_if_lowest_score`, `consecutive_turn_double_damage`, `ghoula_immunity`, `bonus_points`).
4. Ejecuta `npm test` para validar automáticamente el catálogo (`validateCardCatalog`) y comprobar con el simulador de bots que no haya bloqueos.

---

## Escenario visual, personajes y fotos (pipeline de arte)

- **Metadatos de arte:** `client/public/art/assets.json` define los fondos (`bosque`, `cueva`, `taberna`), capas de parallax, anclajes de cabeza y escalas de criaturas/jefes.
- **Cómo añadir un nuevo fondo:**
  1. Añade el identificador en `SceneTheme` (`shared/engine/types.ts`) y su descripción en `client/public/art/assets.json`.
  2. Añade sus capas SVG/WebP en `client/src/scene/EscenaFondo.tsx` y su tinte en `SCENE_LIGHT_TINT`.
  3. Agrégalo al selector de escenario en `client/src/components/lobby/LobbyScreen.tsx`.
- **Cómo añadir criaturas o conjuntos de personaje:**
  - **Criaturas:** añade una silueta dedicada en `client/src/ui/WoodcutArt.tsx` (usada por `Criatura.tsx` con vida segmentada sin números sobre la cabeza).
  - **Atuendos/cuerpos/paletas:** amplía los tipos en `shared/engine/types.ts`, añade sus capas en `client/src/scene/AvatarSprite.tsx` y las opciones en `client/src/scene/CreadorPersonaje.tsx`.
- **Cambios mínimos de datos/servidor (sin tocar reglas de juego):**
  - `shared/engine/types.ts`: tipos `CharacterAppearance`, `SceneTheme`, `variants.sceneTheme`, `variants.disablePhotos`, y helper de solo lectura `getAttackBlockReason()`.
  - `server/src/roomManager.ts` y `socketHandlers.ts`: almacena `appearance` y `facePhotoDataUrl` (256×256 WebP recortado en cliente sin EXIF) **solo en memoria asociada a la sala**, borrándose automáticamente al expirar o cerrarse la sala; añade `update_character`, `upload_face_photo` y `host_hide_photo`.
- **Guía de diseño interactiva (`/design`):** en desarrollo, abre `http://localhost:5173/design` para previsualizar los 3 fondos con 2, 4 y 6 personajes, estados de criaturas, creador de personaje, recortador de cara y Guía anclable.

---

## Catálogo de cartas: Oficiales vs. Originales

En `shared/data/cards.json`, cada carta lleva la propiedad `"official": true | false`.

### Oficiales / Conocidas (implementadas fielmente según las reglas)
- **Monstruos (6):** *Sirentini*, *Jelly Shot*, *Daiquirombie*, *Ghoula Libre*, *Witchsky*, y *Birra Bárbara* (representación del monstruo permanente de doble daño al jugador con menos puntos).
- **Jefes (2):** *Demonhatten* (referido como *Demonhatt…*), *Champangel*.
- **Hechizos (9 modelos / 21 copias):** *Visión borrosa* (×3), *¡Salud!* (×3), *After Office* (×2), *Trago Amargo* (×4), *Bacanal* (×2), *Alcoholemia* (×4), *VIP* (×3), *Conductor designado* (×2, BONUS +1), *Conductor perdido* (×1, BONUS −1).
- **Borracho (3):** *Mago de Taberna* (movimientos mágicos y efectos de sonido), *Mirada Cruzada* (mirar a otra persona al hablar), *Ceceo Real* (hablar con ceceo).

### Originales diseñadas para completar el mazo (30 Monstruos · 7 Jefes · 38 Hechizos · 30 Borrachos)
- **Monstruos originales (24):** *Goblin Tonic*, *Barril Mímico*, *Limo de Absenta*, *Esqueleto Sumiller*, *Orco Tabernero*, *Gárgola Mojito*, *Vampiro Sangría*, *Banshee Tequila*, *Gremlin de Ginebra*, *Gólem de Bourbon*, *Duende de Sidra*, *Liche del Vermú*, *Minotauro Mezcal*, *Diablillo IPA*, *Hada Prosecco*, *Cíclope Coñac*, *Sierpe Sangrita*, *Trol de Negra*, *Hidra Piña Colada*, *Arpía Aperol*, *Shinobi Sake*, *Kóbold Lager*, *Mantícora Malbec*, *Espectro Limoncello*.
- **Jefes originales (5):** *Kraken del Ron*, *Dracolada*, *Nigromante Negroni*, *Espressaurón*, *Señor del Bar*.
- **Hechizos originales (17 cartas entre copias):** *Doble Ronda* (×3), *Barra Libre* (×2), *Aguardiente Ígneo*, *Cóctel Molotov* (×2), *Infusión de Menta*, *Última Ronda*, *Jarra Voladora* (×2), *Cubo de Hielo*, *Propina Dorada* (BONUS +2).
- **Borracho originales (27):** 27 retos sociales aptos tanto para partidas presenciales como por videollamada/Discord (*Capitán de Barra*, *Conspirador*, *Aristócrata*, *Bardo Ebrio*, *Amnesia Etílica*, *Brindis Eterno*, *Narrador Épico*, etc.).
