import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type BotonVariante = 'primario' | 'secundario' | 'peligro' | 'laton' | 'fantasma';

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: BotonVariante;
  tamano?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const VARIANT_CLASSES: Record<BotonVariante, string> = {
  primario:
    'bg-[var(--bosque)] text-[#F7F1E3] border border-[#233620] hover:bg-[#344C30] active:translate-y-[1px]',
  secundario:
    'bg-[var(--pergamino)] text-[var(--tinta)] border border-[var(--tinta)] hover:bg-[var(--pergamino-2)] active:translate-y-[1px]',
  peligro:
    'bg-[var(--sello)] text-[#F7F1E3] border border-[#5B1813] hover:bg-[#77211B] active:translate-y-[1px]',
  laton:
    'bg-[var(--laton)] text-[var(--tinta)] border border-[#6E5015] hover:bg-[#9C7526] active:translate-y-[1px]',
  fantasma:
    'bg-transparent text-[var(--pergamino)] border border-[rgba(233,221,192,0.3)] hover:bg-[rgba(233,221,192,0.1)]',
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-sm',
  md: 'min-h-[44px] px-4 py-2 text-sm',
  lg: 'min-h-[48px] px-5 py-2.5 text-base',
};

export function Boton({
  variante = 'primario',
  tamano = 'md',
  className = '',
  children,
  ...rest
}: BotonProps) {
  return (
    <button
      className={[
        'inline-flex items-center justify-center gap-2 rounded-[4px] font-ui font-semibold transition-colors cursor-pointer',
        'disabled:opacity-45 disabled:cursor-not-allowed disabled:active:translate-y-0',
        VARIANT_CLASSES[variante],
        SIZE_CLASSES[tamano],
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
}
