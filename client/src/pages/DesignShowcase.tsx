import { useState } from 'react';
import type {
  CharacterAppearance,
  DungeonEnemy,
  PublicPlayerView,
  SceneTheme,
} from '@dnd/shared';
import { Criatura } from '../scene/Criatura.js';
import {
  CreadorPersonaje,
  createRandomAppearance,
} from '../scene/CreadorPersonaje.js';
import { EscenaFondo, SCENE_LIGHT_TINT } from '../scene/EscenaFondo.js';
import { GuiaPanel } from '../scene/GuiaPanel.js';
import { PersonajeJugador } from '../scene/PersonajeJugador.js';
import { Boton } from '../ui/Boton.js';
import { CartaHechizo } from '../ui/CartaHechizo.js';
import { FranjaTurno } from '../ui/FranjaTurno.js';

const MOCK_CREATURES: DungeonEnemy[] = [
  {
    instanceId: 'c1',
    cardId: 'monster_sirentini',
    damage: 0,
    protectedThisTurn: false,
    attacksThisTurn: 0,
    lastAttackedTurn: null,
    attackStreak: 0,
  },
  {
    instanceId: 'c2',
    cardId: 'monster_daiquirombie',
    damage: 3, // last HP -> trembles!
    protectedThisTurn: false,
    attacksThisTurn: 0,
    lastAttackedTurn: 2,
    attackStreak: 2,
  },
  {
    instanceId: 'c3',
    cardId: 'monster_jelly_shot',
    damage: 0,
    protectedThisTurn: false,
    attacksThisTurn: 0,
    lastAttackedTurn: null,
    attackStreak: 0,
  },
  {
    instanceId: 'c4',
    cardId: 'boss_demonhatten',
    damage: 2,
    protectedThisTurn: false,
    attacksThisTurn: 0,
    lastAttackedTurn: null,
    attackStreak: 0,
  },
];

const MOCK_APPEARANCES: CharacterAppearance[] = [
  { body: 'humano', outfit: 'guerrero', palette: 'carmesi', extra: 'ninguno', handItem: 'espada', expression: 'alegre' },
  { body: 'enano', outfit: 'tabernero', palette: 'ocre', extra: 'barba', handItem: 'jarra', expression: 'picaro' },
  { body: 'elfo', outfit: 'mago', palette: 'marino', extra: 'sombrero', handItem: 'baston', expression: 'serio' },
  { body: 'tiefling', outfit: 'bardo', palette: 'ciruela', extra: 'cuernos', handItem: 'laud', expression: 'alegre' },
  { body: 'orco', outfit: 'barbaro', palette: 'bosque', extra: 'ninguno', handItem: 'espada', expression: 'serio' },
  { body: 'mediano', outfit: 'picaro', palette: 'bronce', extra: 'trenza', handItem: 'daga', expression: 'picaro' },
];

const MOCK_PLAYERS: PublicPlayerView[] = [
  { id: 'p1', name: 'Texas', color: 'crimson', spellCount: 4, hand: null, defeatedEnemies: ['monster_sirentini'], activeDrunkCardId: 'drunk_lisp', failedDrunkCount: 0, failedDrunkCards: [], cannotAttackNextTurn: false, silencedUntilNextTurn: false, connected: true, currentPoints: 3 },
  { id: 'p2', name: 'Derpi', color: 'amber', spellCount: 3, hand: null, defeatedEnemies: ['monster_witchsky'], activeDrunkCardId: 'drunk_magic_hands', failedDrunkCount: 1, failedDrunkCards: [], cannotAttackNextTurn: true, silencedUntilNextTurn: false, connected: true, currentPoints: 1 },
  { id: 'p3', name: 'Lyra', color: 'cobalt', spellCount: 2, hand: null, defeatedEnemies: [], activeDrunkCardId: 'drunk_noble', failedDrunkCount: 0, failedDrunkCards: [], cannotAttackNextTurn: false, silencedUntilNextTurn: false, connected: true, currentPoints: 0 },
  { id: 'p4', name: 'Kael', color: 'violet', spellCount: 3, hand: null, defeatedEnemies: ['monster_goblin_tonic'], activeDrunkCardId: 'drunk_pirate', failedDrunkCount: 0, failedDrunkCards: [], cannotAttackNextTurn: false, silencedUntilNextTurn: true, connected: true, currentPoints: 2 },
  { id: 'p5', name: 'Grom', color: 'emerald', spellCount: 3, hand: null, defeatedEnemies: [], activeDrunkCardId: 'drunk_whisper', failedDrunkCount: 0, failedDrunkCards: [], cannotAttackNextTurn: false, silencedUntilNextTurn: false, connected: true, currentPoints: 1 },
  { id: 'p6', name: 'Pip', color: 'teal', spellCount: 3, hand: null, defeatedEnemies: [], activeDrunkCardId: 'drunk_rhyme', failedDrunkCount: 0, failedDrunkCards: [], cannotAttackNextTurn: false, silencedUntilNextTurn: false, connected: true, currentPoints: 0 },
];

export function DesignShowcase() {
  const [sceneTheme, setSceneTheme] = useState<SceneTheme>('bosque');
  const [playerCount, setPlayerCount] = useState<2 | 4 | 6>(4);
  const [drinkingMode, setDrinkingMode] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guidePinned, setGuidePinned] = useState(false);
  const [demoAppearance, setDemoAppearance] = useState<CharacterAppearance>(() =>
    createRandomAppearance()
  );
  const [demoPhoto, setDemoPhoto] = useState<string | null>(null);

  return (
    <div className="surface-mesa min-h-dvh p-5 sm:p-8 space-y-8 text-[var(--pergamino)]">
      <header className="border-b border-[var(--laton)] pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-titulo text-3xl sm:text-4xl font-bold">
            Dungeons &amp; Drinks — Escenario y Componentes (/design)
          </h1>
          <p className="text-sm text-[var(--pergamino-2)]">
            Vista interactiva de fondos con parallax, criaturas sin números de vida, personajes por capas y Guía anclable.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['bosque', 'cueva', 'taberna'] as const).map((t) => (
            <Boton
              key={t}
              variante={sceneTheme === t ? 'laton' : 'fantasma'}
              tamano="sm"
              onClick={() => setSceneTheme(t)}
            >
              {t === 'bosque' ? 'Bosque' : t === 'cueva' ? 'Cueva' : 'Taberna'}
            </Boton>
          ))}
          {([2, 4, 6] as const).map((n) => (
            <Boton
              key={n}
              variante={playerCount === n ? 'primario' : 'fantasma'}
              tamano="sm"
              onClick={() => setPlayerCount(n)}
            >
              {n} jug.
            </Boton>
          ))}
          <Boton
            variante={drinkingMode ? 'peligro' : 'fantasma'}
            tamano="sm"
            onClick={() => setDrinkingMode((v) => !v)}
          >
            Modo Bebida: {drinkingMode ? 'Sí' : 'No'}
          </Boton>
          <Boton variante="secundario" tamano="sm" onClick={() => setGuideOpen((v) => !v)}>
            Abrir Guía
          </Boton>
        </div>
      </header>

      {/* Interactive Live Scene Preview */}
      <section className="relative rounded-[6px] border-2 border-[var(--laton)] overflow-hidden min-h-[540px] flex flex-col justify-between">
        <EscenaFondo theme={sceneTheme} bossPresent />

        <div className="relative z-10 p-4 flex-1 flex flex-col justify-between gap-4">
          {/* Upper-left Creatures arc */}
          <div className="flex flex-wrap items-end justify-start gap-5 pl-2">
            <Criatura
              slot={MOCK_CREATURES[0]}
              selectable
              selected={false}
              drinkingMode={drinkingMode}
              onSelect={() => {}}
              onInspect={() => {}}
            />
            <Criatura
              slot={MOCK_CREATURES[1]}
              selectable
              selected
              drinkingMode={drinkingMode}
              onSelect={() => {}}
              onInspect={() => {}}
            />
            <Criatura
              slot={MOCK_CREATURES[2]}
              selectable={false}
              selected={false}
              blockReason="Solo puede atacarlo el jugador con menos puntos"
              drinkingMode={drinkingMode}
              onInspect={() => {}}
            />
            <Criatura
              slot={MOCK_CREATURES[3]}
              selectable
              selected={false}
              drinkingMode={drinkingMode}
              onSelect={() => {}}
              onInspect={() => {}}
            />
            <Criatura
              slot={MOCK_CREATURES[0]}
              selectable={false}
              selected={false}
              esMuertaPreview
            />
          </div>

          {/* Lower-right Players JRPG formation */}
          <div className="flex flex-wrap items-end justify-end gap-3 pr-2">
            {MOCK_PLAYERS.slice(0, playerCount).map((p, idx) => (
              <PersonajeJugador
                key={p.id}
                player={p}
                appearance={MOCK_APPEARANCES[idx]}
                facePhotoDataUrl={idx === 0 ? demoPhoto : null}
                isTurn={idx === 0}
                isMe={idx === 0}
                isHostPlayer={idx === 0}
                viewerIsHost
                showDrunkSlot
                canAccuseDrunk={idx !== 0}
                sceneTint={SCENE_LIGHT_TINT[sceneTheme]}
                chatBubble={idx === 0 ? '¡Voy a por el Jefe!' : null}
              />
            ))}
          </div>
        </div>

        <div className="relative z-10 p-3 space-y-2 bg-[rgba(18,12,8,0.6)]">
          <FranjaTurno
            phase="SPELL_WINDOW"
            activePlayerName="Texas"
            isMyTurn={false}
            attacksRemaining={1}
            hasAttackableTargets
            stagedEnemyName={null}
            spellTargetEnemyName="Daiquirombie"
            spellSecondsLeft={14}
            totalSpellSeconds={20}
            hasPassedWindow={false}
            myHandCount={3}
            onPassWindow={() => {}}
          />
          <div className="flex gap-3 overflow-x-auto pt-4">
            <CartaHechizo cardId="spell_bitter_shot_1" playable onClick={() => {}} />
            <CartaHechizo cardId="spell_vip_1" playable pulseFast onClick={() => {}} />
            <CartaHechizo cardId="spell_after_office_1" playable selected onClick={() => {}} />
            <CartaHechizo cardId="spell_designated_driver_1" playable={false} disabledReason="Puntúa al final" />
          </div>
        </div>
      </section>

      {/* Character Creator + Face Uploader Sandbox */}
      <section className="surface-pergamino carta-fisica p-5 max-w-2xl">
        <h2 className="font-titulo text-2xl font-bold text-[var(--tinta)] mb-3">
          Creador de Personaje y Subida de Cara (256×256 WebP sin EXIF)
        </h2>
        <CreadorPersonaje
          appearance={demoAppearance}
          facePhotoDataUrl={demoPhoto}
          onChangeAppearance={setDemoAppearance}
          onChangePhoto={setDemoPhoto}
        />
      </section>

      <GuiaPanel
        open={guideOpen}
        pinned={guidePinned}
        onClose={() => setGuideOpen(false)}
        onTogglePin={() => setGuidePinned((v) => !v)}
        phase="SPELL_WINDOW"
        isMyTurn={false}
        drinkingMode={drinkingMode}
      />
    </div>
  );
}
