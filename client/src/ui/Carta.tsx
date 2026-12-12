import type { ReactNode } from 'react';

interface CartaProps {
  esJefe?: boolean;
  rotacionDeg?: number;
  className?: string;
  children: ReactNode;
}

export function Carta({
  esJefe = false,
  rotacionDeg = 0,
  className = '',
  children,
}: CartaProps) {
  return (
    <div
      style={rotacionDeg !== 0 ? { transform: `rotate(${rotacionDeg}deg)` } : undefined}
      className={[
        'surface-pergamino relative flex flex-col no-motion-rotate',
        esJefe ? 'carta-jefe' : 'carta-fisica',
        className,
      ].join(' ')}
    >
      {esJefe && (
        <>
          <span className="pointer-events-none absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[var(--laton)] border border-[var(--tinta)]" />
          <span className="pointer-events-none absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--laton)] border border-[var(--tinta)]" />
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[var(--laton)] border border-[var(--tinta)]" />
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--laton)] border border-[var(--tinta)]" />
        </>
      )}
      {children}
    </div>
  );
}
