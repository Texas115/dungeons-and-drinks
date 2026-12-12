import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  Pin,
  PinOff,
  Search,
  Sparkles,
  Swords,
  Trophy,
  Wine,
  X,
  Zap,
} from 'lucide-react';
import type { GamePhase } from '@dnd/shared';
import { GUIDE_SECTIONS, type GuideSection } from '../data/guideRules.js';
import { useI18n } from '../i18n/I18nContext.js';

interface GuiaPanelProps {
  open: boolean;
  pinned: boolean;
  onClose: () => void;
  onTogglePin: () => void;
  phase?: GamePhase;
  isMyTurn?: boolean;
  attacksRemaining?: number;
  drinkingMode?: boolean;
}

const SECTION_ICONS: Record<GuideSection['id'], typeof BookOpen> = {
  turno: Swords,
  hechizos: Sparkles,
  ventana: Zap,
  enemigos: BookOpen,
  borracho: Wine,
  puntuacion: Trophy,
  bebida: Wine,
};

export function GuiaPanel({
  open,
  pinned,
  onClose,
  onTogglePin,
  phase,
  isMyTurn = false,
  attacksRemaining = 1,
  drinkingMode = false,
}: GuiaPanelProps) {
  const { lang } = useI18n();
  const [activeId, setActiveId] = useState<GuideSection['id']>('turno');
  const [query, setQuery] = useState('');
  const [collapsedRail, setCollapsedRail] = useState(false);
  const [width, setWidth] = useState(320);
  const resizingRef = useRef(false);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!resizingRef.current) return;
      const next = Math.max(260, Math.min(460, e.clientX));
      setWidth(next);
    };
    const onUp = () => {
      resizingRef.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const visibleSections = useMemo(() => {
    const base = GUIDE_SECTIONS.filter((s) => s.id !== 'bebida' || drinkingMode || query.trim());
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.title[lang].toLowerCase().includes(q) ||
        s.keywords.some((k) => k.includes(q)) ||
        s.bullets[lang].some((b) => b.toLowerCase().includes(q))
    );
  }, [drinkingMode, query, lang]);

  const currentSection =
    visibleSections.find((s) => s.id === activeId) ?? visibleSections[0] ?? null;

  // Contextual "Ahora mismo" tip
  const nowTip = useMemo(() => {
    if (!phase) return 'Consulta las reglas rápidas o pulsa G en cualquier momento.';
    if (phase === 'GAME_OVER') return 'La partida terminó. Revisa el desglose de puntos en pantalla.';
    if (phase === 'SPELL_WINDOW') {
      return isMyTurn
        ? 'Ventana de hechizos abierta: puedes jugar hechizos Lentos o Rápidos, o pulsar «Listo».'
        : 'Ventana de hechizos abierta: puedes jugar un hechizo Rápido (borde azul) o pulsar «Listo».';
    }
    if (phase === 'DISCARD_EXCESS') {
      return isMyTurn
        ? 'Tienes más de 3 cartas en mano: descarta hasta quedarte con 3.'
        : 'El jugador activo está descartando su exceso de hechizos.';
    }
    if (isMyTurn) {
      return attacksRemaining > 0
        ? 'Es tu turno: haz clic en una criatura del campo y pulsa «Atacar» en la franja inferior.'
        : 'No puedes atacar este turno: pulsa «Pasar turno» en la franja inferior.';
    }
    return 'Es el turno de otro jugador. Prepárate por si quieres jugar un hechizo Rápido al atacar.';
  }, [phase, isMyTurn, attacksRemaining]);

  if (!open) return null;

  const activeTurnStep = phase === 'DISCARD_EXCESS' ? 2 : 1;

  const panelBody = (
    <aside
      style={{ width: collapsedRail ? 52 : width }}
      aria-label="Guía de reglas"
      className={[
        'surface-pergamino relative flex flex-col border-r-2 border-[var(--tinta)] text-[var(--tinta)] shrink-0 h-full z-40',
        pinned ? '' : 'fixed top-12 bottom-0 left-0 shadow-[4px_0_0_rgba(0,0,0,0.4)]',
      ].join(' ')}
    >
      {/* Collapsed Icon Rail */}
      {collapsedRail ? (
        <div className="flex flex-col items-center py-2 gap-2">
          <button
            type="button"
            onClick={() => setCollapsedRail(false)}
            aria-label="Expandir Guía"
            title="Expandir Guía"
            className="w-9 h-9 rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino-2)] flex items-center justify-center cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          {GUIDE_SECTIONS.filter((s) => s.id !== 'bebida' || drinkingMode).map((s) => {
            const Icon = SECTION_ICONS[s.id];
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setActiveId(s.id);
                  setCollapsedRail(false);
                }}
                title={s.title[lang]}
                aria-label={s.title[lang]}
                className="w-9 h-9 rounded-[4px] hover:bg-[var(--pergamino-2)] flex items-center justify-center cursor-pointer"
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>
      ) : (
        <>
          {/* Header with Pin, Collapse, Close */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[var(--pergamino-2)] border-b border-[rgba(42,30,20,0.22)]">
            <div className="flex items-center gap-1.5 font-titulo text-base font-bold">
              <BookOpen className="w-4 h-4 text-[var(--laton)]" /> Guía rápida
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onTogglePin}
                title={pinned ? 'Desanclar Guía' : 'Anclar Guía'}
                aria-label={pinned ? 'Desanclar Guía' : 'Anclar Guía'}
                className={[
                  'rounded-[4px] border px-2 py-1 font-ui text-xs font-semibold inline-flex items-center gap-1 cursor-pointer',
                  pinned
                    ? 'bg-[var(--laton)] border-[var(--tinta)] text-[var(--tinta)]'
                    : 'bg-[var(--pergamino)] border-[rgba(42,30,20,0.3)] text-[var(--tinta)] hover:bg-[#F5EDD9]',
                ].join(' ')}
              >
                {pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                {pinned ? 'Anclada' : 'Anclar'}
              </button>
              <button
                type="button"
                onClick={() => setCollapsedRail(true)}
                title="Contraer a iconos"
                aria-label="Contraer a iconos"
                className="rounded-[4px] p-1 hover:bg-[var(--pergamino)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar Guía"
                className="rounded-[4px] p-1 hover:bg-[var(--pergamino)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Contextual "Ahora mismo" box */}
          <div className="mx-3 mt-3 rounded-[4px] border-2 border-[var(--laton)] bg-[#F5EDD9] p-2.5 text-sm">
            <div className="font-ui text-[11px] font-bold uppercase tracking-wider text-[var(--tinta-suave)] mb-0.5">
              Ahora mismo
            </div>
            <p className="font-semibold text-[var(--tinta)] leading-snug">{nowTip}</p>
          </div>

          {/* Keyword Search */}
          <div className="px-3 pt-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--tinta-suave)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar regla (ej. Rápido, Jefe)…"
                className="w-full min-h-[34px] rounded-[4px] border border-[rgba(42,30,20,0.35)] bg-[#F5EDD9] pl-8 pr-2.5 text-xs text-[var(--tinta)] placeholder:text-[var(--tinta-suave)]"
              />
            </div>
          </div>

          {/* Internal Section Tabs */}
          <div className="flex flex-wrap gap-1 px-3 py-2 border-b border-[rgba(42,30,20,0.18)]">
            {visibleSections.map((s) => {
              const active = currentSection?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveId(s.id)}
                  className={[
                    'rounded-[4px] px-2 py-1 font-ui text-xs font-semibold transition-colors cursor-pointer',
                    active
                      ? 'bg-[var(--tinta)] text-[var(--pergamino)]'
                      : 'bg-[var(--pergamino-2)] text-[var(--tinta)] hover:bg-[#CFBE95]',
                  ].join(' ')}
                >
                  {s.title[lang]}
                </button>
              );
            })}
          </div>

          {/* Section Content */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-sm">
            {currentSection ? (
              <>
                <h3 className="font-titulo text-lg font-bold text-[var(--tinta)]">
                  {currentSection.title[lang]}
                </h3>

                {/* Live 3-step turn schema when on 'turno' */}
                {currentSection.id === 'turno' && (
                  <div className="grid grid-cols-3 gap-1.5 text-center font-ui text-xs font-bold">
                    {['Inicio', 'Ataque', 'Fin'].map((step, idx) => (
                      <div
                        key={step}
                        className={[
                          'rounded-[4px] border py-1.5',
                          idx === activeTurnStep
                            ? 'bg-[var(--laton)] border-[var(--tinta)] text-[var(--tinta)]'
                            : 'bg-[var(--pergamino-2)] border-[rgba(42,30,20,0.25)] text-[var(--tinta-suave)]',
                        ].join(' ')}
                      >
                        {idx + 1}. {step}
                      </div>
                    ))}
                  </div>
                )}

                {/* Spell speed visual chips */}
                {currentSection.id === 'hechizos' && (
                  <div className="flex gap-1.5 font-ui text-[11px] font-bold">
                    <span className="rounded-[4px] bg-[var(--hierro)] text-[#F7F1E3] px-2 py-0.5">
                      LENTO
                    </span>
                    <span className="rounded-[4px] bg-[var(--azul-tinta)] text-[#F7F1E3] px-2 py-0.5">
                      RÁPIDO
                    </span>
                    <span className="rounded-[4px] bg-[var(--violeta)] text-[#F7F1E3] px-2 py-0.5">
                      BONUS
                    </span>
                  </div>
                )}

                <ul className="space-y-2 leading-snug">
                  {currentSection.bullets[lang].map((line, idx) => (
                    <li
                      key={idx}
                      className="rounded-[4px] bg-[#F5EDD9] border border-[rgba(42,30,20,0.18)] p-2.5"
                    >
                      {line}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-[var(--tinta-suave)]">Sin resultados para «{query}».</p>
            )}
          </div>

          <div className="px-3 py-1.5 border-t border-[rgba(42,30,20,0.18)] bg-[var(--pergamino-2)] font-ui text-[11px] text-[var(--tinta-suave)]">
            Atajo de teclado: pulsa <kbd className="font-bold text-[var(--tinta)]">G</kbd> para abrir o cerrar.
          </div>

          {/* Drag-resize edge handle */}
          <div
            onMouseDown={() => {
              resizingRef.current = true;
            }}
            title="Arrastra para redimensionar"
            className="hidden lg:block absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[var(--laton)]"
          />
        </>
      )}
    </aside>
  );

  if (pinned) return panelBody;

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 top-12 z-30 bg-[rgba(12,8,5,0.45)]"
      />
      {panelBody}
    </>
  );
}
