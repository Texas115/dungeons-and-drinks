import { X } from 'lucide-react';
import { Boton } from './Boton.js';

export interface ToastNotice {
  id: string;
  title: string;
  body: string;
  tone?: 'info' | 'drink' | 'danger';
  actionLabel?: string;
}

interface ToastProps {
  notice: ToastNotice | null;
  onDismiss: () => void;
}

export function Toast({ notice, onDismiss }: ToastProps) {
  if (!notice) return null;

  const accentBorder =
    notice.tone === 'danger'
      ? 'border-[var(--sello)]'
      : notice.tone === 'drink'
        ? 'border-[var(--laton)]'
        : 'border-[var(--tinta)]';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-14 left-1/2 z-40 w-[min(92vw,440px)] -translate-x-1/2"
    >
      <div
        className={`surface-pergamino rounded-[6px] border-2 ${accentBorder} px-4 py-3 shadow-[0_3px_0_rgba(0,0,0,0.4)] flex items-start justify-between gap-3`}
      >
        <div className="space-y-1">
          <div className="font-ui text-xs font-bold uppercase tracking-wider text-[var(--tinta-suave)]">
            {notice.title}
          </div>
          <p className="text-sm font-semibold text-[var(--tinta)] leading-snug">
            {notice.body}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {notice.actionLabel && (
            <Boton variante="primario" tamano="sm" onClick={onDismiss}>
              {notice.actionLabel}
            </Boton>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar aviso"
            className="rounded-[4px] p-1 text-[var(--tinta-suave)] hover:bg-[var(--pergamino-2)] hover:text-[var(--tinta)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
