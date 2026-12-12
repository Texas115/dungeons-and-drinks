import { AnimatePresence, motion } from 'framer-motion';
import { Skull, Star } from 'lucide-react';

export interface DefeatAnimationEvent {
  id: string;
  enemyName: string;
  isBoss: boolean;
  stars: number;
  killerId: string;
  killerName: string;
  killerSlotIndex: number;
  totalPlayers: number;
}

interface DefeatEffectLayerProps {
  defeat: DefeatAnimationEvent | null;
  skipAnimations?: boolean;
}

const ASH_PARTICLES = [
  { dx: -55, dy: -40, delay: 0 },
  { dx: -20, dy: -65, delay: 0.05 },
  { dx: 24, dy: -55, delay: 0.08 },
  { dx: 58, dy: -32, delay: 0.12 },
  { dx: -40, dy: 25, delay: 0.06 },
  { dx: 42, dy: 20, delay: 0.1 },
];

export function DefeatEffectLayer({
  defeat,
  skipAnimations = false,
}: DefeatEffectLayerProps) {
  if (!defeat || skipAnimations) return null;

  // Approximate diagonal travel from upper-left monster zone -> lower-right killer plinth
  const ratio =
    defeat.totalPlayers > 1
      ? defeat.killerSlotIndex / (defeat.totalPlayers - 1)
      : 0.5;
  const targetX = `${42 + ratio * 44}vw`;
  const targetY = '58vh';

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      <AnimatePresence>
        <div key={defeat.id} className="relative w-full h-full">
          {/* 1. Death Impact & Dissolve Burst in Upper-Left Monster Zone */}
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.7, 1.15, 1.05, 0.85] }}
            transition={{ duration: 1.35, times: [0, 0.18, 0.75, 1] }}
            className="absolute left-[18%] sm:left-[24%] top-[22%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          >
            {/* Expanding crimson/gold shockwave ring */}
            <motion.div
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 2.4, opacity: 0 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className={[
                'absolute w-28 h-28 rounded-full border-4',
                defeat.isBoss ? 'border-[var(--laton)]' : 'border-[var(--sello)]',
              ].join(' ')}
            />

            {/* Rising ash/smoke particles */}
            {ASH_PARTICLES.map((p, idx) => (
              <motion.span
                key={idx}
                initial={{ x: 0, y: 0, opacity: 0.95, scale: 1 }}
                animate={{ x: p.dx, y: p.dy, opacity: 0, scale: 0.2 }}
                transition={{ duration: 0.8, delay: p.delay, ease: 'easeOut' }}
                className="absolute w-3.5 h-3.5 rounded-full bg-[#3D2E25] border border-[var(--laton)]"
              />
            ))}

            {/* Death Banner Badge */}
            <div
              className={[
                'surface-pergamino relative rounded-[6px] border-2 px-4 py-2 shadow-[0_4px_0_rgba(0,0,0,0.5)] text-center',
                defeat.isBoss ? 'border-[var(--laton)]' : 'border-[var(--sello)]',
              ].join(' ')}
            >
              <div className="flex items-center justify-center gap-1.5 font-ui text-xs font-extrabold uppercase tracking-wider text-[var(--sello)]">
                <Skull className="w-4 h-4" />
                {defeat.isBoss ? '¡Jefe derrotado!' : '¡Enemigo derrotado!'}
              </div>
              <div className="font-titulo text-lg font-bold text-[var(--tinta)]">
                {defeat.enemyName}
              </div>
              <div className="font-ui text-xs font-bold text-[var(--bosque)]">
                +{defeat.stars} ★ para {defeat.killerName}
              </div>
            </div>
          </motion.div>

          {/* 2. Flying Golden Star Points arcing diagonally to the killer's plinth */}
          {Array.from({ length: Math.min(defeat.stars, 7) }).map((_, i) => (
            <motion.div
              key={i}
              initial={{
                left: '24vw',
                top: '26vh',
                scale: 0.6,
                opacity: 0,
              }}
              animate={{
                left: ['24vw', '46vw', targetX],
                top: ['26vh', '22vh', targetY],
                scale: [0.6, 1.35, 0.9],
                opacity: [0, 1, 1, 0],
              }}
              transition={{
                duration: 0.95,
                delay: 0.18 + i * 0.09,
                ease: 'easeInOut',
              }}
              className="fixed -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--laton)] border-2 border-[#FFF4D6] shadow-[0_3px_0_rgba(0,0,0,0.45)]">
                <Star className="w-4 h-4 fill-[#FFF4D6] text-[var(--tinta)]" />
              </span>
            </motion.div>
          ))}
        </div>
      </AnimatePresence>
    </div>
  );
}
