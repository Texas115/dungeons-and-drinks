import { useEffect, useState } from 'react';
import type { SceneTheme } from '@dnd/shared';

interface EscenaFondoProps {
  theme: SceneTheme;
  bossPresent?: boolean;
  bossDramatic?: boolean;
  performanceMode?: boolean;
  screenShake?: boolean;
}

export const SCENE_LIGHT_TINT: Record<SceneTheme, string> = {
  bosque: 'rgba(182, 208, 174, 0.08)',
  cueva: 'rgba(164, 188, 214, 0.09)',
  taberna: 'rgba(224, 178, 120, 0.1)',
};

const BG_IMAGE_URL: Record<SceneTheme, string> = {
  bosque: '/art/fondos/bosque.png',
  cueva: '/art/fondos/cueva.png',
  taberna: '/art/fondos/taberna.png',
};

const FIREFLIES = [
  { x: 14, y: 26, delay: '0s', size: 4 },
  { x: 31, y: 18, delay: '1.2s', size: 3 },
  { x: 52, y: 22, delay: '2.4s', size: 4 },
  { x: 74, y: 16, delay: '0.7s', size: 3 },
  { x: 86, y: 31, delay: '1.9s', size: 4 },
  { x: 24, y: 44, delay: '3.1s', size: 3 },
  { x: 67, y: 38, delay: '2.8s', size: 3 },
];

export function EscenaFondo({
  theme,
  bossPresent = false,
  bossDramatic = false,
  performanceMode = false,
  screenShake = false,
}: EscenaFondoProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (performanceMode) {
      setOffset({ x: 0, y: 0 });
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const onMove = (e: MouseEvent) => {
      if (document.hidden) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setOffset({
        x: Math.max(-12, Math.min(12, nx * 12)),
        y: Math.max(-8, Math.min(8, ny * 8)),
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [performanceMode]);

  const parallaxStyle =
    performanceMode || paused
      ? { transform: 'scale(1.03)' }
      : {
          transform: `scale(1.05) translate3d(${(-offset.x * 0.7).toFixed(1)}px, ${(-offset.y * 0.6).toFixed(1)}px, 0)`,
        };

  return (
    <div
      aria-hidden="true"
      className={[
        'pointer-events-none absolute inset-0 overflow-hidden select-none bg-[#18120D]',
        screenShake ? 'anim-hit' : '',
      ].join(' ')}
    >
      {/* PS1 RGB555 Bayer-Dithered Battleground with Crisp Pixel Scaling */}
      <img
        src={BG_IMAGE_URL[theme]}
        alt=""
        style={{ ...parallaxStyle, imageRendering: 'pixelated' }}
        className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-200 ease-out"
      />

      {/* Ambient Fireflies / Crystal Dust / Tavern Embers */}
      {!performanceMode && !paused && (
        <div className="absolute inset-0">
          {FIREFLIES.map((f, idx) => (
            <span
              key={idx}
              style={{
                left: `${f.x}%`,
                top: `${f.y}%`,
                width: `${f.size}px`,
                height: `${f.size}px`,
                animationDelay: f.delay,
                backgroundColor:
                  theme === 'cueva' ? '#9BC2DC' : theme === 'taberna' ? '#F0B65E' : '#E2EC9E',
              }}
              className="anim-firefly absolute"
            />
          ))}
        </div>
      )}

      {/* Boss Presence subtle mood shift */}
      {bossPresent && (
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{ backgroundColor: 'rgba(92, 18, 16, 0.24)' }}
        />
      )}

      {/* Boss Reveal Dramatic 2s Overlay */}
      {bossDramatic && (
        <div
          className="absolute inset-0 z-10 transition-opacity duration-500"
          style={{
            backgroundColor: 'rgba(110, 20, 16, 0.45)',
            boxShadow: 'inset 0 0 140px rgba(10, 0, 0, 0.85)',
          }}
        />
      )}

      {/* Subtle atmospheric edge vignette */}
      <div
        className="absolute inset-0"
        style={{ boxShadow: 'inset 0 0 100px rgba(8, 5, 3, 0.62)' }}
      />
    </div>
  );
}
