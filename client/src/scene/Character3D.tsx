import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { CharacterAppearance } from '@dnd/shared';
import { buildCharacterGroup } from './Avatar3DPreview.js';
import { AvatarSprite } from './AvatarSprite.js';

let sharedCharRenderer: THREE.WebGLRenderer | null = null;
let charWebglUnavailable = false;
const photoTextureCache = new Map<string, THREE.Texture>();

const PS1_W = 96;
const PS1_H = 104;

// Classic 4x4 Bayer ordered dithering matrix (identical to PS1 battlegrounds & monsters)
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function applyPs1Dither(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const row = BAYER_4X4[y & 3];
    const rowOff = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = rowOff + x * 4;
      if (d[i + 3] < 110) {
        d[i + 3] = 0;
        continue;
      }
      // Subtle gritty PS1 Machine Party contrast + slight desaturation
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * 0.88;
      g = lum + (g - lum) * 0.88;
      b = lum + (b - lum) * 0.88;

      r = (r - 128) * 1.14 + 120;
      g = (g - 128) * 1.14 + 120;
      b = (b - 128) * 1.14 + 116;

      // 15-bit PS1 RGB555 ordered dithering (32 levels per channel)
      const dither = (row[x & 3] / 16 - 0.5) * 18;
      d[i] = Math.max(0, Math.min(248, Math.round((r + dither) / 8) * 8));
      d[i + 1] = Math.max(0, Math.min(248, Math.round((g + dither) / 8) * 8));
      d[i + 2] = Math.max(0, Math.min(248, Math.round((b + dither) / 8) * 8));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function applyPs1FlatShading(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.flatShading = true;
          m.needsUpdate = true;
        }
      }
    }
  });
}

function getSharedCharRenderer(): THREE.WebGLRenderer | null {
  if (charWebglUnavailable) return null;
  if (!sharedCharRenderer) {
    try {
      sharedCharRenderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
      sharedCharRenderer.setPixelRatio(1);
      sharedCharRenderer.setSize(PS1_W, PS1_H);
      sharedCharRenderer.outputColorSpace = THREE.SRGBColorSpace;
      sharedCharRenderer.toneMapping = THREE.NoToneMapping;
    } catch {
      charWebglUnavailable = true;
      return null;
    }
  }
  return sharedCharRenderer;
}

interface Character3DProps {
  appearance: CharacterAppearance;
  facePhotoDataUrl?: string | null;
  reaction?: 'idle' | 'turn' | 'drunk' | 'silenced' | 'victory';
  facingAngle?: number; // e.g. -0.62 to face diagonally up-left toward monsters
  isAttacking?: boolean;
  skipAnimations?: boolean;
  className?: string;
}

export function Character3D({
  appearance,
  facePhotoDataUrl,
  reaction = 'idle',
  facingAngle = -0.58,
  isAttacking = false,
  skipAnimations = false,
  className = 'w-full h-full',
}: Character3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback2D, setFallback2D] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = getSharedCharRenderer();
    if (!canvas || !renderer) {
      setFallback2D(true);
      return;
    }
    const ctx2d = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx2d) {
      setFallback2D(true);
      return;
    }
    ctx2d.imageSmoothingEnabled = false;

    const scene = new THREE.Scene();
    // Elevated 3/4 JRPG isometric camera viewpoint
    const camera = new THREE.PerspectiveCamera(34, PS1_W / PS1_H, 0.1, 20);
    camera.position.set(0.35, 2.05, 4.15);
    camera.lookAt(0, 1.02, 0);

    // Moody PS1 / Machine Party warm torch key + deep shadows
    scene.add(new THREE.HemisphereLight('#D4BC96', '#18100B', 0.72));
    const key = new THREE.DirectionalLight('#FFD89E', 1.75);
    key.position.set(2.4, 4.4, 3.0);
    scene.add(key);
    const rim = new THREE.DirectionalLight(reaction === 'turn' ? '#E8AE3E' : '#5F849E', 0.85);
    rim.position.set(-2.8, 2.4, -2.4);
    scene.add(rim);

    let built: ReturnType<typeof buildCharacterGroup> | null = null;
    let disposed = false;

    const drawPs1Frame = () => {
      renderer.render(scene, camera);
      ctx2d.clearRect(0, 0, canvas.width, canvas.height);
      ctx2d.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);
      applyPs1Dither(ctx2d, canvas.width, canvas.height);
    };

    const mount = (tex: THREE.Texture | null) => {
      if (disposed) return;
      if (built) {
        scene.remove(built.group);
        built.disposables.forEach((d) => d.dispose());
      }
      built = buildCharacterGroup(appearance, tex);
      applyPs1FlatShading(built.group);
      built.group.rotation.y = facingAngle;
      scene.add(built.group);
      drawPs1Frame();
    };

    if (facePhotoDataUrl) {
      const cached = photoTextureCache.get(facePhotoDataUrl);
      if (cached) {
        mount(cached);
      } else {
        const loader = new THREE.TextureLoader();
        loader.load(
          facePhotoDataUrl,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.magFilter = THREE.NearestFilter;
            tex.minFilter = THREE.NearestFilter;
            tex.generateMipmaps = false;
            photoTextureCache.set(facePhotoDataUrl, tex);
            mount(tex);
          },
          undefined,
          () => mount(null)
        );
      }
    } else {
      mount(null);
    }

    const reducedMotion =
      skipAnimations || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let phase = (appearance.outfit.charCodeAt(0) || 0) * 0.35;
    let lastDraw = 0;

    const tick = (time: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden || !built) return;
      if (time - lastDraw < 55) return; // Classic ~18fps PS1 animation cadence
      lastDraw = time;

      phase += 0.08;
      if (!reducedMotion) {
        built.group.position.y = Math.sin(phase * 1.1) * 0.03;
        built.group.rotation.y =
          facingAngle +
          (reaction === 'drunk' ? Math.sin(phase * 1.6) * 0.18 : Math.sin(phase * 0.5) * 0.06);
        built.group.rotation.z = reaction === 'drunk' ? Math.sin(phase * 1.4) * 0.08 : 0;
        built.group.position.x = isAttacking ? -0.25 : 0;
        for (const p of built.animatedParts) {
          p.rotation.y = phase * 1.4;
        }
      }

      drawPs1Frame();
    };

    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      built?.disposables.forEach((d) => d.dispose());
    };
  }, [appearance, facePhotoDataUrl, reaction, facingAngle, isAttacking, skipAnimations]);

  if (fallback2D) {
    return (
      <AvatarSprite
        appearance={appearance}
        facePhotoDataUrl={facePhotoDataUrl}
        reaction={reaction}
        className={className}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={PS1_W}
      height={PS1_H}
      style={{ imageRendering: 'pixelated' }}
      className={`${className} pointer-events-none drop-shadow-[0_6px_4px_rgba(0,0,0,0.7)]`}
    />
  );
}
