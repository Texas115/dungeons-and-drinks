import type { CardType, SpellSpeed } from '@dnd/shared';

interface CardArtProps {
  cardId: string;
  type: CardType;
  speed?: SpellSpeed;
  className?: string;
}

export function CardArt({ cardId, type, speed, className = 'w-14 h-14' }: CardArtProps) {
  if (type === 'boss') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`boss-${cardId}`} cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#78350f" stopOpacity="0.1" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill={`url(#boss-${cardId})`} stroke="#f59e0b" strokeWidth="2" />
        <path
          d="M16 26 L22 14 L32 22 L42 14 L48 26 L44 42 C44 48 20 48 20 42 Z"
          fill="#991b1b"
          stroke="#fbbf24"
          strokeWidth="2"
        />
        <circle cx="26" cy="31" r="2.6" fill="#fef08a" />
        <circle cx="38" cy="31" r="2.6" fill="#fef08a" />
        <path d="M26 39 Q32 43 38 39" fill="none" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'monster') {
    const isSlime = cardId.includes('jelly') || cardId.includes('slime');
    const isUndead = cardId.includes('daiquir') || cardId.includes('skeleton') || cardId.includes('lich');
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="#291d16" stroke="#a16207" strokeWidth="1.5" />
        {isSlime ? (
          <path
            d="M18 44 C16 26 24 18 32 18 C40 18 48 26 46 44 Z"
            fill="#10b981"
            fillOpacity="0.82"
            stroke="#6ee7b7"
            strokeWidth="2"
          />
        ) : isUndead ? (
          <g>
            <circle cx="32" cy="29" r="13" fill="#e7e5e4" stroke="#78716c" strokeWidth="2" />
            <rect x="25" y="39" width="14" height="8" rx="2" fill="#d6d3d1" />
            <circle cx="27" cy="28" r="3" fill="#1c1917" />
            <circle cx="37" cy="28" r="3" fill="#1c1917" />
          </g>
        ) : (
          <g>
            <path
              d="M18 46 C18 28 24 20 32 20 C40 20 46 28 46 46 Z"
              fill="#b45309"
              stroke="#fbbf24"
              strokeWidth="1.8"
            />
            <path d="M22 21 L17 13 L26 18 Z" fill="#fef3c7" />
            <path d="M42 21 L47 13 L38 18 Z" fill="#fef3c7" />
            <circle cx="27" cy="31" r="2.5" fill="#fef08a" />
            <circle cx="37" cy="31" r="2.5" fill="#fef08a" />
          </g>
        )}
      </svg>
    );
  }

  if (type === 'spell') {
    const stroke =
      speed === 'fast' ? '#38bdf8' : speed === 'bonus' ? '#f59e0b' : '#c084fc';
    const fill =
      speed === 'fast' ? '#0c4a6e' : speed === 'bonus' ? '#78350f' : '#4c1d95';
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="26" fill={fill} fillOpacity="0.55" stroke={stroke} strokeWidth="2" />
        <path
          d="M24 16 H40 L37 28 L44 46 C44 49 20 49 20 46 L27 28 Z"
          fill={stroke}
          fillOpacity="0.35"
          stroke={stroke}
          strokeWidth="2"
        />
        <circle cx="32" cy="37" r="4" fill="#fef08a" />
        <path d="M29 12 L35 12" stroke="#fde68a" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  // drunk card
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="26" fill="#451a03" stroke="#f59e0b" strokeWidth="2" />
      <path
        d="M22 18 H42 L39 46 H25 Z"
        fill="#fbbf24"
        fillOpacity="0.28"
        stroke="#fcd34d"
        strokeWidth="2"
      />
      <path d="M41 24 H47 C49 24 49 36 47 36 H40" fill="none" stroke="#fcd34d" strokeWidth="2" />
      <path d="M23 23 Q32 26 41 23" stroke="#fef9c3" strokeWidth="3" fill="none" />
    </svg>
  );
}
