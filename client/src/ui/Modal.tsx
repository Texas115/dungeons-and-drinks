import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  maxWidthClass?: string;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  maxWidthClass = 'max-w-2xl',
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(14,9,6,0.82)] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`surface-pergamino carta-fisica relative max-h-[88vh] w-full ${maxWidthClass} overflow-y-auto p-6`}
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-[rgba(42,30,20,0.2)] pb-3">
          <h2 className="font-titulo text-2xl font-bold text-[var(--tinta)]">{title}</h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="rounded-[4px] border border-[rgba(42,30,20,0.3)] p-1.5 text-[var(--tinta)] hover:bg-[var(--pergamino-2)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
