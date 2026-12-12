import type {
  CharacterAppearance,
  CharacterBody,
  CharacterPalette,
} from '@dnd/shared';

export const CHARACTER_PALETTES: Record<
  CharacterPalette,
  { label: string; primary: string; secondary: string; trim: string }
> = {
  carmesi: { label: 'Carmesí', primary: '#8E2A22', secondary: '#4A1914', trim: '#D1A449' },
  bosque: { label: 'Bosque', primary: '#3F5B3A', secondary: '#243521', trim: '#C8A559' },
  marino: { label: 'Marino', primary: '#2F4A63', secondary: '#1B2D3D', trim: '#D6B97A' },
  ocre: { label: 'Ocre', primary: '#A87324', secondary: '#614114', trim: '#E9DDC0' },
  ciruela: { label: 'Ciruela', primary: '#5B3E6B', secondary: '#352240', trim: '#D4A857' },
  ceniza: { label: 'Ceniza', primary: '#4D4D4A', secondary: '#2C2C2A', trim: '#B0852F' },
  bronce: { label: 'Bronce', primary: '#8C4D27', secondary: '#522B14', trim: '#E0C178' },
  musgo: { label: 'Musgo', primary: '#566A43', secondary: '#313E26', trim: '#DCC58E' },
};

const BODY_SKIN: Record<CharacterBody, string> = {
  humano: '#E4BD99',
  enano: '#DDB089',
  elfo: '#EED2B5',
  mediano: '#E1B792',
  orco: '#889E72',
  tiefling: '#B76D66',
};

interface AvatarSpriteProps {
  appearance: CharacterAppearance;
  facePhotoDataUrl?: string | null;
  reaction?: 'idle' | 'turn' | 'drunk' | 'silenced' | 'victory';
  sceneTint?: string;
  className?: string;
  uniqueClipId?: string;
}

export function AvatarSprite({
  appearance,
  facePhotoDataUrl,
  reaction = 'idle',
  sceneTint,
  className = 'w-28 h-32',
  uniqueClipId = 'avatar',
}: AvatarSpriteProps) {
  const pal = CHARACTER_PALETTES[appearance.palette] ?? CHARACTER_PALETTES.carmesi;
  const skin = BODY_SKIN[appearance.body] ?? BODY_SKIN.humano;
  const clipId = `face-clip-${uniqueClipId}`;

  // Distinct body proportions
  const isShort = appearance.body === 'enano' || appearance.body === 'mediano';
  const isBroad = appearance.body === 'orco' || appearance.body === 'enano';
  const isTall = appearance.body === 'elfo' || appearance.body === 'tiefling';
  const bodyScaleY = isShort ? 0.88 : isTall ? 1.05 : 1;
  const shoulderW = isBroad ? 46 : isShort ? 38 : 40;
  const torsoLeft = 60 - shoulderW / 2;

  return (
    <svg
      viewBox="0 0 120 132"
      className={[
        className,
        reaction === 'drunk' ? 'anim-drunk' : 'anim-breathe',
      ].join(' ')}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <ellipse cx="60" cy="36" rx="16.5" ry="18.5" />
        </clipPath>
      </defs>

      <g transform={`translate(0, ${isShort ? 10 : 0}) scale(1, ${bodyScaleY})`}>
        {/* LAYER 1: Cape / Back Outfit Silhouette */}
        {(appearance.outfit === 'mago' ||
          appearance.outfit === 'bardo' ||
          appearance.outfit === 'trovador' ||
          appearance.outfit === 'clerigo') && (
          <path
            d={`M${torsoLeft - 4} 60 Q60 54 ${torsoLeft + shoulderW + 4} 60 L${torsoLeft + shoulderW + 10} 118 Q60 124 ${torsoLeft - 10} 118 Z`}
            fill={pal.secondary}
            stroke="#2A1E14"
            strokeWidth="2.2"
          />
        )}

        {/* Legs / Boots */}
        <rect x="46" y="98" width="11" height="24" rx="3" fill="#2E2219" stroke="#1A110B" strokeWidth="2" />
        <rect x="63" y="98" width="11" height="24" rx="3" fill="#2E2219" stroke="#1A110B" strokeWidth="2" />

        {/* LAYER 2: Body + Outfit Tunic / Armor */}
        <path
          d={`M${torsoLeft} 58 Q60 52 ${torsoLeft + shoulderW} 58 L${torsoLeft + shoulderW - 3} 102 H${torsoLeft + 3} Z`}
          fill={pal.primary}
          stroke="#2A1E14"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Outfit-specific visual details */}
        {appearance.outfit === 'guerrero' && (
          <>
            <path d={`M${torsoLeft - 4} 58 Q${torsoLeft + 4} 50 ${torsoLeft + 14} 58 Z`} fill="#7A7A76" stroke="#2A1E14" strokeWidth="2" />
            <path d={`M${torsoLeft + shoulderW + 4} 58 Q${torsoLeft + shoulderW - 4} 50 ${torsoLeft + shoulderW - 14} 58 Z`} fill="#7A7A76" stroke="#2A1E14" strokeWidth="2" />
            <rect x="48" y="64" width="24" height="22" rx="3" fill="#8C8C86" stroke="#2A1E14" strokeWidth="1.8" />
          </>
        )}
        {appearance.outfit === 'tabernero' && (
          <path d="M46 66 H74 L76 102 H44 Z" fill="#E9DDC0" stroke="#2A1E14" strokeWidth="1.8" />
        )}
        {appearance.outfit === 'clerigo' && (
          <path d="M60 64 V92 M50 74 H70" stroke={pal.trim} strokeWidth="3.2" strokeLinecap="round" />
        )}
        {appearance.outfit === 'barbaro' && (
          <path d={`M${torsoLeft + 4} 58 L${torsoLeft + shoulderW - 4} 92`} stroke="#5C3B21" strokeWidth="6" strokeLinecap="round" />
        )}
        {appearance.outfit === 'picaro' && (
          <path d={`M${torsoLeft + 2} 56 Q60 72 ${torsoLeft + shoulderW - 2} 56`} fill="none" stroke={pal.secondary} strokeWidth="6" />
        )}

        {/* Belt */}
        <rect x={torsoLeft + 3} y="86" width={shoulderW - 6} height="7" fill="#3A2618" stroke="#1A110B" strokeWidth="1.6" />
        <rect x="56" y="85" width="8" height="9" rx="1" fill={pal.trim} stroke="#1A110B" strokeWidth="1.4" />

        {/* LAYER 3: Hand Item / Accessory */}
        {appearance.handItem === 'espada' && (
          <g transform="translate(86, 46)">
            <rect x="5" y="0" width="4" height="34" fill="#CFCAC0" stroke="#2A1E14" strokeWidth="1.6" />
            <rect x="0" y="32" width="14" height="4" fill={pal.trim} stroke="#2A1E14" strokeWidth="1.5" />
            <rect x="5" y="36" width="4" height="10" fill="#4A2F1C" stroke="#2A1E14" strokeWidth="1.4" />
          </g>
        )}
        {appearance.handItem === 'jarra' && (
          <g transform="translate(84, 68)">
            <rect x="2" y="4" width="15" height="20" rx="2" fill="#B0852F" stroke="#2A1E14" strokeWidth="1.8" />
            <path d="M17 8 H22 V18 H17" fill="none" stroke="#2A1E14" strokeWidth="2" />
            <path d="M2 5 Q9 0 17 5" fill="#F5EDD9" stroke="#2A1E14" strokeWidth="1.4" />
          </g>
        )}
        {appearance.handItem === 'baston' && (
          <g transform="translate(90, 26)">
            <rect x="4" y="10" width="4" height="72" fill="#5A3921" stroke="#2A1E14" strokeWidth="1.6" />
            <circle cx="6" cy="9" r="6" fill={pal.trim} stroke="#2A1E14" strokeWidth="1.8" />
          </g>
        )}
        {appearance.handItem === 'libro' && (
          <g transform="translate(82, 70)">
            <rect x="0" y="0" width="18" height="22" rx="2" fill={pal.secondary} stroke="#2A1E14" strokeWidth="1.8" />
            <line x1="5" y1="2" x2="5" y2="20" stroke={pal.trim} strokeWidth="2" />
          </g>
        )}
        {appearance.handItem === 'laud' && (
          <g transform="translate(82, 54)">
            <ellipse cx="10" cy="24" rx="9" ry="12" fill="#B67B3E" stroke="#2A1E14" strokeWidth="1.8" />
            <rect x="8" y="0" width="4" height="16" fill="#5A3921" stroke="#2A1E14" strokeWidth="1.5" />
            <circle cx="10" cy="23" r="3" fill="#2A1E14" />
          </g>
        )}
        {appearance.handItem === 'daga' && (
          <g transform="translate(86, 66)">
            <polygon points="6,0 11,16 1,16" fill="#CFCAC0" stroke="#2A1E14" strokeWidth="1.6" />
            <rect x="2" y="16" width="8" height="3" fill={pal.trim} stroke="#2A1E14" strokeWidth="1.4" />
            <rect x="4.5" y="19" width="3" height="8" fill="#3A2618" />
          </g>
        )}

        {/* LAYER 4: Head, Species Ears/Horns, Face Photo or Drawn Expression */}
        {/* Species traits behind head */}
        {appearance.body === 'elfo' && (
          <>
            <polygon points="42,33 30,28 42,40" fill={skin} stroke="#2A1E14" strokeWidth="1.8" />
            <polygon points="78,33 90,28 78,40" fill={skin} stroke="#2A1E14" strokeWidth="1.8" />
          </>
        )}
        {(appearance.body === 'tiefling' || appearance.extra === 'cuernos') && (
          <>
            <path d="M46 21 C40 10 34 10 38 4 C42 10 47 14 50 19 Z" fill="#4A2723" stroke="#2A1E14" strokeWidth="1.8" />
            <path d="M74 21 C80 10 86 10 82 4 C78 10 73 14 70 19 Z" fill="#4A2723" stroke="#2A1E14" strokeWidth="1.8" />
          </>
        )}

        {/* Base head oval */}
        <ellipse
          cx="60"
          cy="36"
          rx="17"
          ry="19"
          fill={skin}
          stroke="#2A1E14"
          strokeWidth="2.4"
        />

        {facePhotoDataUrl ? (
          <g clipPath={`url(#${clipId})`}>
            <image
              href={facePhotoDataUrl}
              x="42"
              y="16"
              width="36"
              height="40"
              preserveAspectRatio="xMidYMid slice"
            />
            {sceneTint && <rect x="42" y="16" width="36" height="40" fill={sceneTint} />}
            {reaction === 'drunk' && (
              <rect x="42" y="16" width="36" height="40" fill="rgba(142,42,34,0.18)" />
            )}
          </g>
        ) : (
          <g>
            {/* Eyes */}
            <circle cx="53.5" cy="34" r="2.2" fill="#2A1E14" />
            <circle cx="66.5" cy="34" r="2.2" fill="#2A1E14" />
            {/* Expression mouth */}
            {appearance.expression === 'alegre' && (
              <path d="M53 43 Q60 49 67 43" fill="none" stroke="#2A1E14" strokeWidth="2.2" strokeLinecap="round" />
            )}
            {appearance.expression === 'serio' && (
              <line x1="54" y1="44" x2="66" y2="44" stroke="#2A1E14" strokeWidth="2.2" strokeLinecap="round" />
            )}
            {appearance.expression === 'picaro' && (
              <path d="M53 44 Q61 46 67 41" fill="none" stroke="#2A1E14" strokeWidth="2.2" strokeLinecap="round" />
            )}
            {appearance.expression === 'sorprendido' && (
              <circle cx="60" cy="44" r="3" fill="#2A1E14" />
            )}
            {/* Orc tusks */}
            {appearance.body === 'orco' && (
              <>
                <polygon points="53,45 55,40 57,45" fill="#F5EDD9" />
                <polygon points="63,45 65,40 67,45" fill="#F5EDD9" />
              </>
            )}
          </g>
        )}

        {/* Silenced tape/X over mouth */}
        {reaction === 'silenced' && (
          <path d="M53 42 L67 47 M67 42 L53 47" stroke="#8E2A22" strokeWidth="2.6" strokeLinecap="round" />
        )}

        {/* Head extras */}
        {appearance.extra === 'barba' && (
          <path
            d="M44 42 Q60 63 76 42 Q68 50 60 50 Q52 50 44 42 Z"
            fill="#5C3B21"
            stroke="#2A1E14"
            strokeWidth="1.8"
          />
        )}
        {appearance.extra === 'trenza' && (
          <path d="M43 26 Q38 42 42 58" fill="none" stroke="#4A2F1C" strokeWidth="5" strokeLinecap="round" />
        )}
        {(appearance.extra === 'sombrero' || appearance.outfit === 'mago') && (
          <g>
            <ellipse cx="60" cy="21" rx="25" ry="5" fill={pal.secondary} stroke="#2A1E14" strokeWidth="2" />
            <path d="M46 21 L60 1 L74 21 Z" fill={pal.primary} stroke="#2A1E14" strokeWidth="2" />
          </g>
        )}
        {appearance.extra === 'corona' && (
          <path
            d="M46 20 L48 10 L55 16 L60 7 L65 16 L72 10 L74 20 Z"
            fill="#D4A857"
            stroke="#2A1E14"
            strokeWidth="1.8"
          />
        )}
      </g>
    </svg>
  );
}
