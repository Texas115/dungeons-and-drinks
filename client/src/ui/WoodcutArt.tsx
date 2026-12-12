import type { CardType, SpellSpeed } from '@dnd/shared';

interface WoodcutArtProps {
  cardId: string;
  type: CardType;
  speed?: SpellSpeed;
  className?: string;
}

/**
 * Distinct engraving/woodcut-style SVG silhouettes per card theme.
 * Zero blurry glows, single coherent ink/brass/seal line weight.
 */
export function WoodcutArt({
  cardId,
  type,
  speed,
  className = 'w-full h-full',
}: WoodcutArtProps) {
  if (type === 'drunk') {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path
          d="M24 14 H50 L46 52 H28 Z"
          fill="#5B3E6B"
          fillOpacity="0.18"
          stroke="#2A1E14"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M49 22 H58 C61 22 61 38 58 38 H47"
          fill="none"
          stroke="#2A1E14"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path d="M25 22 Q37 26 49 22" fill="none" stroke="#5B3E6B" strokeWidth="2.4" />
        <circle cx="34" cy="34" r="2" fill="#2A1E14" />
        <circle cx="41" cy="41" r="1.5" fill="#2A1E14" />
      </svg>
    );
  }

  if (type === 'spell') {
    const ink = speed === 'fast' ? '#2F4A63' : speed === 'bonus' ? '#5B3E6B' : '#4A4A48';
    if (cardId.includes('vip')) {
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <path
            d="M40 10 L58 18 V34 C58 45 48 52 40 56 C32 52 22 45 22 34 V18 Z"
            fill={ink}
            fillOpacity="0.16"
            stroke="#2A1E14"
            strokeWidth="2.4"
          />
          <path d="M31 24 L37 36 L40 27 L43 36 L49 24" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    }
    if (cardId.includes('blood_alcohol') || cardId.includes('alcoholemia')) {
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <circle cx="40" cy="32" r="20" fill={ink} fillOpacity="0.15" stroke="#2A1E14" strokeWidth="2.4" />
          <path d="M27 19 L53 45 M53 19 L27 45" stroke="#8E2A22" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    }
    if (cardId.includes('driver') || cardId.includes('tip')) {
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <path
            d="M22 24 L30 16 H50 L58 24 V44 H22 Z"
            fill={ink}
            fillOpacity="0.16"
            stroke="#2A1E14"
            strokeWidth="2.4"
          />
          <circle cx="32" cy="44" r="5" fill="#E9DDC0" stroke="#2A1E14" strokeWidth="2.2" />
          <circle cx="48" cy="44" r="5" fill="#E9DDC0" stroke="#2A1E14" strokeWidth="2.2" />
        </svg>
      );
    }
    if (cardId.includes('bacchanal') || cardId.includes('cheers')) {
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <path d="M24 14 L34 32 L24 50 M56 14 L46 32 L56 50" fill="none" stroke="#2A1E14" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M28 24 H52 M31 40 H49" stroke={ink} strokeWidth="2.2" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M33 12 H47 L44 24 L56 46 C57 50 23 50 24 46 L36 24 Z" fill={ink} fillOpacity="0.18" stroke="#2A1E14" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M31 12 H49" stroke="#2A1E14" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="40" cy="39" r="3.5" fill={ink} />
      </svg>
    );
  }

  // Boss silhouettes
  if (type === 'boss') {
    if (cardId.includes('demonhatten')) {
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <path d="M20 12 C18 24 24 28 28 26 L40 20 L52 26 C56 28 62 24 60 12 C56 20 50 18 40 16 C30 18 24 20 20 12 Z" fill="#8E2A22" stroke="#2A1E14" strokeWidth="2.2" />
          <path d="M26 26 L40 52 L54 26 Z" fill="#B0852F" fillOpacity="0.3" stroke="#2A1E14" strokeWidth="2.4" />
          <circle cx="34" cy="34" r="2.2" fill="#2A1E14" />
          <circle cx="46" cy="34" r="2.2" fill="#2A1E14" />
        </svg>
      );
    }
    if (cardId.includes('champangel')) {
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <path d="M12 24 C20 14 28 20 32 30 C22 34 15 32 12 24 Z" fill="#E9DDC0" stroke="#2A1E14" strokeWidth="2.2" />
          <path d="M68 24 C60 14 52 20 48 30 C58 34 65 32 68 24 Z" fill="#E9DDC0" stroke="#2A1E14" strokeWidth="2.2" />
          <path d="M32 16 H48 L44 38 H36 Z" fill="#B0852F" fillOpacity="0.35" stroke="#2A1E14" strokeWidth="2.4" />
          <path d="M40 38 V52 M32 52 H48" stroke="#2A1E14" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    }
    if (cardId.includes('kraken')) {
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <path d="M26 28 C26 12 54 12 54 28 C54 36 48 40 40 40 C32 40 26 36 26 28 Z" fill="#2F4A63" fillOpacity="0.28" stroke="#2A1E14" strokeWidth="2.4" />
          <path d="M28 38 C22 44 18 50 14 52 M35 40 C32 48 30 52 28 54 M45 40 C48 48 50 52 52 54 M52 38 C58 44 62 50 66 52" fill="none" stroke="#2A1E14" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="34" cy="27" r="2.5" fill="#2A1E14" />
          <circle cx="46" cy="27" r="2.5" fill="#2A1E14" />
        </svg>
      );
    }
    if (cardId.includes('dracolada')) {
      return (
        <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
          <path d="M22 46 L26 22 L38 14 L56 22 L58 34 L46 38 L52 48 L22 46 Z" fill="#8E2A22" fillOpacity="0.25" stroke="#2A1E14" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M34 15 L28 7 M42 15 L44 6" stroke="#2A1E14" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="43" cy="25" r="2.3" fill="#2A1E14" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M18 46 L22 20 L34 30 L40 12 L46 30 L58 20 L62 46 Z" fill="#B0852F" fillOpacity="0.35" stroke="#2A1E14" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M18 52 H62" stroke="#2A1E14" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }

  // Distinct Monster silhouettes by creature family
  if (cardId.includes('sirentini')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M24 14 H56 L40 34 Z" fill="#2F4A63" fillOpacity="0.22" stroke="#2A1E14" strokeWidth="2.3" />
        <path d="M40 34 V48 C40 52 50 54 56 48 C50 45 46 47 40 48" fill="none" stroke="#2A1E14" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="44" cy="21" r="2.5" fill="#3F5B3A" stroke="#2A1E14" strokeWidth="1.5" />
      </svg>
    );
  }
  if (cardId.includes('jelly') || cardId.includes('slime')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M18 50 C16 26 24 16 40 16 C56 16 64 26 62 50 Q50 54 40 50 Q30 46 18 50 Z" fill="#3F5B3A" fillOpacity="0.28" stroke="#2A1E14" strokeWidth="2.4" />
        <circle cx="33" cy="31" r="2.6" fill="#2A1E14" />
        <circle cx="47" cy="33" r="2.6" fill="#2A1E14" />
        <circle cx="40" cy="41" r="3" fill="none" stroke="#2A1E14" strokeWidth="1.8" />
      </svg>
    );
  }
  if (cardId.includes('daiquir') || cardId.includes('skeleton') || cardId.includes('lich')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <circle cx="40" cy="28" r="15" fill="#DACBA6" stroke="#2A1E14" strokeWidth="2.4" />
        <rect x="31" y="40" width="18" height="10" rx="2" fill="#DACBA6" stroke="#2A1E14" strokeWidth="2.2" />
        <circle cx="34" cy="27" r="3" fill="#2A1E14" />
        <circle cx="46" cy="27" r="3" fill="#2A1E14" />
        <path d="M36 40 V50 M40 40 V50 M44 40 V50" stroke="#2A1E14" strokeWidth="1.8" />
      </svg>
    );
  }
  if (cardId.includes('ghoula')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M33 12 H47 V20 L54 28 V52 H26 V28 L33 20 Z" fill="#8E2A22" fillOpacity="0.22" stroke="#2A1E14" strokeWidth="2.4" />
        <path d="M22 36 H58 M24 44 H56" stroke="#2A1E14" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="35" cy="31" r="2" fill="#2A1E14" />
        <circle cx="45" cy="31" r="2" fill="#2A1E14" />
      </svg>
    );
  }
  if (cardId.includes('witch')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M16 32 H64 L50 28 L42 10 L30 28 Z" fill="#5B3E6B" fillOpacity="0.28" stroke="#2A1E14" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M26 38 C26 52 54 52 54 38 Z" fill="#2A1E14" fillOpacity="0.18" stroke="#2A1E14" strokeWidth="2.4" />
        <path d="M35 44 H45" stroke="#2A1E14" strokeWidth="2.2" />
      </svg>
    );
  }
  if (cardId.includes('birra') || cardId.includes('orc') || cardId.includes('troll')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M22 20 C14 14 14 8 20 8 C20 14 24 16 28 18 H52 C56 16 60 14 60 8 C66 8 66 14 58 20 V48 H22 Z" fill="#B0852F" fillOpacity="0.25" stroke="#2A1E14" strokeWidth="2.4" />
        <circle cx="34" cy="31" r="2.5" fill="#2A1E14" />
        <circle cx="46" cy="31" r="2.5" fill="#2A1E14" />
        <path d="M32 41 L36 37 L44 37 L48 41" fill="none" stroke="#2A1E14" strokeWidth="2.2" />
      </svg>
    );
  }
  if (cardId.includes('barrel') || cardId.includes('mimic') || cardId.includes('golem')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <rect x="23" y="14" width="34" height="38" rx="6" fill="#B0852F" fillOpacity="0.22" stroke="#2A1E14" strokeWidth="2.4" />
        <path d="M23 26 H57 M23 40 H57" stroke="#2A1E14" strokeWidth="2.2" />
        <path d="M30 33 L35 29 L40 33 L45 29 L50 33" fill="none" stroke="#8E2A22" strokeWidth="2.2" />
      </svg>
    );
  }
  if (cardId.includes('banshee') || cardId.includes('harpy') || cardId.includes('specter') || cardId.includes('pixie') || cardId.includes('sprite')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M14 26 C24 16 32 22 40 28 C48 22 56 16 66 26 C58 36 50 38 40 34 C30 38 22 36 14 26 Z" fill="#5B3E6B" fillOpacity="0.2" stroke="#2A1E14" strokeWidth="2.3" />
        <circle cx="40" cy="24" r="7" fill="#E9DDC0" stroke="#2A1E14" strokeWidth="2.2" />
        <path d="M34 34 L30 52 L40 46 L50 52 L46 34" fill="none" stroke="#2A1E14" strokeWidth="2.2" />
      </svg>
    );
  }
  if (cardId.includes('vampire') || cardId.includes('minotaur') || cardId.includes('imp') || cardId.includes('manticore')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M22 14 L32 24 H48 L58 14 L54 44 L40 54 L26 44 Z" fill="#8E2A22" fillOpacity="0.2" stroke="#2A1E14" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="34" cy="31" r="2.3" fill="#2A1E14" />
        <circle cx="46" cy="31" r="2.3" fill="#2A1E14" />
        <path d="M33 40 L36 45 L39 40 M41 40 L44 45 L47 40" fill="none" stroke="#2A1E14" strokeWidth="1.9" />
      </svg>
    );
  }
  if (cardId.includes('hydra') || cardId.includes('serpent')) {
    return (
      <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
        <path d="M26 50 C22 34 22 22 28 14 M40 50 V12 M54 50 C58 34 58 22 52 14" fill="none" stroke="#2A1E14" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="28" cy="14" r="4" fill="#3F5B3A" stroke="#2A1E14" strokeWidth="2" />
        <circle cx="40" cy="12" r="4" fill="#3F5B3A" stroke="#2A1E14" strokeWidth="2" />
        <circle cx="52" cy="14" r="4" fill="#3F5B3A" stroke="#2A1E14" strokeWidth="2" />
      </svg>
    );
  }

  // Fallback distinct creature silhouette (goblin/gremlin/kobold/cyclops/shinobi/gargoyle)
  return (
    <svg viewBox="0 0 80 64" className={className} aria-hidden="true">
      <path d="M16 24 L28 28 C32 16 48 16 52 28 L64 24 L54 38 C52 48 28 48 26 38 Z" fill="#3F5B3A" fillOpacity="0.22" stroke="#2A1E14" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="35" cy="31" r="2.5" fill="#2A1E14" />
      <circle cx="45" cy="31" r="2.5" fill="#2A1E14" />
      <path d="M34 40 H46" stroke="#2A1E14" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
