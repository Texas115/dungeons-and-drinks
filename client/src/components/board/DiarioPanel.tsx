import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Send, Smile } from 'lucide-react';
import type { GameEvent } from '@dnd/shared';
import { useI18n } from '../../i18n/I18nContext.js';
import { PLAYER_TOKEN_META, type ChatMessage } from '../../types/socket.js';
import { Boton } from '../../ui/Boton.js';
import { Pestanas } from '../../ui/Pestanas.js';

interface DiarioPanelProps {
  events: GameEvent[];
  chat: ChatMessage[];
  silenced: boolean;
  open: boolean;
  onToggle: () => void;
  onSendChat: (text: string) => Promise<{ ok: boolean; error?: string }>;
  onSendReaction: (emoji: string) => void;
}

const IMPORTANT_EVENT_TYPES = new Set<GameEvent['type']>([
  'ENEMY_DEFEATED',
  'BOSS_DEFEATED',
  'TRIPLE_BOSS_TRIGGERED',
  'DRUNK_DRAWN',
  'DRUNK_PENALIZED',
  'DRINK_PROMPT',
  'GAME_ENDED',
]);

const REACTIONS = ['🍻', '⚔️', '😱', '🤣', '💀', '🧪'];

export function DiarioPanel({
  events,
  chat,
  silenced,
  open,
  onToggle,
  onSendChat,
  onSendReaction,
}: DiarioPanelProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'cronica' | 'chat'>('cronica');
  const [chatText, setChatText] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(false);
  const [unreadLog, setUnreadLog] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const prevChatLen = useRef(chat.length);
  const prevLogLen = useRef(events.length);

  useEffect(() => {
    if (chat.length > prevChatLen.current) {
      if (activeTab !== 'chat' || !open) setUnreadChat(true);
    }
    prevChatLen.current = chat.length;
  }, [chat.length, activeTab, open]);

  useEffect(() => {
    if (events.length > prevLogLen.current) {
      if (activeTab !== 'cronica' || !open) setUnreadLog(true);
    }
    prevLogLen.current = events.length;
  }, [events.length, activeTab, open]);

  useEffect(() => {
    if (!open) return;
    if (activeTab === 'chat') setUnreadChat(false);
    if (activeTab === 'cronica') setUnreadLog(false);
  }, [activeTab, open]);

  // Auto-scroll when near bottom
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || showScrollBottom) return;
    el.scrollTop = el.scrollHeight;
  }, [events.length, chat.length, activeTab, open, showScrollBottom]);

  const groupedEvents = useMemo(() => {
    const groups: Array<{ turn: number; items: GameEvent[] }> = [];
    for (const ev of events) {
      const last = groups[groups.length - 1];
      if (!last || last.turn !== ev.turn) {
        groups.push({ turn: ev.turn, items: [ev] });
      } else {
        last.items.push(ev);
      }
    }
    return groups;
  }, [events]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 48);
  };

  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setShowScrollBottom(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const res = await onSendChat(chatText.trim());
    if (res.ok) setChatText('');
  };

  if (!open) {
    return null;
  }

  return (
    <aside
      aria-label="Diario de la partida"
      className="surface-pergamino border-l-2 border-[var(--tinta)] flex flex-col w-full lg:w-[320px] xl:w-[336px] shrink-0 h-[55dvh] lg:h-auto fixed lg:static bottom-0 left-0 right-0 z-30 shadow-[0_-4px_0_rgba(0,0,0,0.4)] lg:shadow-none"
    >
      {/* Header + Collapse */}
      <div className="flex items-center justify-between px-3 py-2 bg-[var(--pergamino-2)] border-b border-[rgba(42,30,20,0.2)]">
        <span className="font-titulo text-base font-bold text-[var(--tinta)]">
          Diario de Taberna
        </span>
        <button
          type="button"
          onClick={onToggle}
          aria-label="Ocultar Diario"
          className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 font-ui text-xs font-semibold text-[var(--tinta-suave)] hover:bg-[var(--pergamino)] hover:text-[var(--tinta)] cursor-pointer"
        >
          Ocultar <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <Pestanas
        tabs={[
          { id: 'cronica', label: 'Crónica', unread: unreadLog },
          { id: 'chat', label: 'Chat', unread: unreadChat },
        ]}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as 'cronica' | 'chat')}
      />

      {/* Scrollable body */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="relative flex-1 overflow-y-auto p-3 space-y-3 text-sm"
      >
        {activeTab === 'cronica' ? (
          groupedEvents.map((g) => (
            <div key={g.turn} className="space-y-1">
              <div className="font-ui text-xs font-bold uppercase tracking-wider text-[var(--tinta-suave)] border-b border-[rgba(42,30,20,0.16)] pb-0.5">
                Turno {g.turn}
              </div>
              {g.items.map((ev) => {
                const isImportant = IMPORTANT_EVENT_TYPES.has(ev.type);
                return (
                  <p
                    key={ev.id}
                    className={
                      isImportant
                        ? 'font-semibold text-[var(--tinta)] leading-snug'
                        : 'text-[var(--tinta-suave)] leading-snug'
                    }
                  >
                    {t(ev.messageKey, ev.params)}
                  </p>
                );
              })}
            </div>
          ))
        ) : (
          <div className="space-y-2">
            {chat.length === 0 && (
              <p className="text-center text-sm text-[var(--tinta-suave)] py-6">
                Sin mensajes aún. Negocia o brinda con la mesa.
              </p>
            )}
            {chat.map((m) => (
              <div key={m.id} className="leading-snug">
                <span
                  style={{ color: PLAYER_TOKEN_META[m.color].hex }}
                  className="font-ui font-bold mr-1.5"
                >
                  {m.playerName}:
                </span>
                <span className="text-[var(--tinta)] break-words">{m.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {showScrollBottom && (
        <div className="px-3 py-1 bg-[var(--pergamino-2)] border-t border-[rgba(42,30,20,0.15)] text-center">
          <button
            type="button"
            onClick={scrollToBottom}
            className="font-ui text-xs font-bold text-[var(--azul-tinta)] underline cursor-pointer"
          >
            Ir al final
          </button>
        </div>
      )}

      {/* Chat input bar */}
      {activeTab === 'chat' && (
        <div className="relative border-t border-[rgba(42,30,20,0.25)] bg-[var(--pergamino-2)] p-2.5">
          {pickerOpen && (
            <div className="surface-pergamino absolute bottom-14 left-2.5 z-20 flex gap-1.5 rounded-[4px] border border-[var(--tinta)] p-1.5 shadow-[0_2px_0_rgba(0,0,0,0.3)]">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onSendReaction(emoji);
                    setPickerOpen(false);
                  }}
                  className="w-9 h-9 rounded-[4px] text-lg hover:bg-[var(--pergamino-2)] cursor-pointer"
                  aria-label={`Enviar reacción ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              aria-label="Abrir reacciones"
              className="min-w-[38px] min-h-[38px] rounded-[4px] border border-[var(--tinta)] bg-[var(--pergamino)] flex items-center justify-center text-[var(--tinta)] hover:bg-[#F5EDD9] cursor-pointer"
            >
              <Smile className="w-4 h-4" />
            </button>
            <input
              type="text"
              maxLength={240}
              value={chatText}
              disabled={silenced}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={silenced ? 'Silenciado por Witchsky…' : 'Escribe en el chat…'}
              className="flex-1 min-h-[38px] rounded-[4px] border border-[var(--tinta)] bg-[#F5EDD9] px-2.5 text-sm text-[var(--tinta)] placeholder:text-[var(--tinta-suave)] disabled:opacity-50"
            />
            <Boton
              type="submit"
              variante="primario"
              tamano="sm"
              disabled={silenced || !chatText.trim()}
              aria-label="Enviar mensaje"
            >
              <Send className="w-4 h-4" />
            </Boton>
          </form>
        </div>
      )}
    </aside>
  );
}
