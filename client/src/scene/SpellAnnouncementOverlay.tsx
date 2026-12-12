import { Sparkles, X, Zap } from 'lucide-react';
import { getSpellById, type SpellCardDef } from '@dnd/shared';
import { useI18n } from '../i18n/I18nContext.js';
import { WoodcutArt } from '../ui/WoodcutArt.js';

export interface SpellAnnouncement {
  id: string;
  playerName: string;
  cardId: string;
}

function describeSpellScope(spell: SpellCardDef): string {
  for (const eff of spell.effects) {
    switch (eff.kind) {
      case 'multiply_attack_damage':
        return eff.scope === 'until_caster_next_turn'
          ? 'Afecta a TODA LA RONDA: todos los ataques hacen doble daño hasta el próximo turno del lanzador.'
          : 'Afecta a este turno: multiplica el daño del ataque.';
      case 'modify_attack_damage':
        return `Afecta a este turno: los ataques del lanzador suman +${eff.delta} de daño.`;
      case 'skip_next_attack':
        return 'Afecta al próximo turno del rival elegido: no podrá atacar.';
      case 'protect_enemy_this_turn':
        return 'Afecta a este turno: el enemigo elegido queda protegido y el ataque contra él falla.';
      case 'cancel_stack_spell':
        return 'Interrupción inmediata: anula un hechizo pendiente en la pila.';
      case 'steal_random_spell':
        return 'Afecta a las manos: roba 1 carta al azar al jugador elegido.';
      case 'replace_dungeon_monster':
        return 'Cambia la Mazmorra: reemplaza un Monstruo por otro de la caja.';
      case 'extra_attack':
        return 'Afecta a este turno: concede 1 ataque adicional al jugador activo.';
      case 'damage_dungeon':
        return 'Efecto inmediato en la Mazmorra: inflige daño directo.';
      case 'heal_dungeon':
        return 'Efecto inmediato en la Mazmorra: cura daño a los Monstruos.';
      case 'draw_spells':
        return `Efecto inmediato: el lanzador roba ${eff.count} carta(s) de Hechizo.`;
      default:
        break;
    }
  }
  return 'Afecta a la resolución actual del turno.';
}

interface SpellAnnouncementOverlayProps {
  announcement: SpellAnnouncement | null;
  onDismiss: () => void;
}

export function SpellAnnouncementOverlay({
  announcement,
  onDismiss,
}: SpellAnnouncementOverlayProps) {
  const { cardName, cardText } = useI18n();
  if (!announcement) return null;

  let spell: SpellCardDef;
  try {
    spell = getSpellById(announcement.cardId);
  } catch {
    return null;
  }

  const isFast = spell.speed === 'fast';
  const scopeDesc = describeSpellScope(spell);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-16 left-1/2 z-40 w-[min(94vw,460px)] -translate-x-1/2"
    >
      <div
        className={[
          'surface-pergamino rounded-[6px] border-2 p-3.5 shadow-[0_6px_0_rgba(0,0,0,0.48)] flex items-start gap-3',
          isFast ? 'border-[var(--azul-tinta)]' : 'border-[var(--laton)]',
        ].join(' ')}
      >
        {/* Spell Emblem */}
        <div className="w-12 h-12 shrink-0 rounded-[4px] border border-[rgba(42,30,20,0.3)] bg-[var(--pergamino-2)] p-1">
          <WoodcutArt cardId={spell.id} type="spell" speed={spell.speed} />
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={[
                  'inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-ui text-[10px] font-bold uppercase tracking-wider text-[#F7F1E3]',
                  isFast ? 'bg-[var(--azul-tinta)]' : 'bg-[var(--hierro)]',
                ].join(' ')}
              >
                {isFast ? <Zap className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                {isFast ? 'RÁPIDO' : 'LENTO'}
              </span>
              <span className="font-ui text-xs font-bold text-[var(--tinta-suave)]">
                {announcement.playerName} jugó:
              </span>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              aria-label="Cerrar anuncio de hechizo"
              className="rounded p-0.5 text-[var(--tinta-suave)] hover:bg-[var(--pergamino-2)] hover:text-[var(--tinta)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="font-titulo text-xl leading-tight font-bold text-[var(--tinta)]">
            {cardName(spell)}
          </div>

          <p className="text-sm text-[var(--tinta)] leading-snug">{cardText(spell)}</p>

          <div className="rounded-[4px] bg-[var(--pergamino-2)] border border-[rgba(42,30,20,0.2)] px-2.5 py-1 font-ui text-xs font-semibold text-[var(--tinta)]">
            {scopeDesc}
          </div>
        </div>
      </div>
    </div>
  );
}
