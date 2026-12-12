import * as THREE from 'three';

let cachedWoodBump: THREE.CanvasTexture | null = null;
let cachedMetalBump: THREE.CanvasTexture | null = null;
let cachedStoneBump: THREE.CanvasTexture | null = null;

function createNoiseTexture(
  mode: 'wood' | 'metal' | 'stone',
  size = 64
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (mode === 'wood') {
    for (let y = 0; y < size; y += 2) {
      const shade = 108 + Math.floor(Math.sin(y * 0.28) * 18 + (y % 5) * 4);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, size, 2);
    }
    ctx.strokeStyle = 'rgba(40,40,40,0.28)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      const y = (i / 14) * size;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.3, y + 4, size * 0.7, y - 4, size, y);
      ctx.stroke();
    }
  } else if (mode === 'metal') {
    for (let i = 0; i < 240; i++) {
      const x = (i * 37) % size;
      const y = (i * 73) % size;
      const v = 112 + ((i * 19) % 36);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(x, y, 10, 1.5);
    }
  } else {
    for (let i = 0; i < 420; i++) {
      const x = (i * 53) % size;
      const y = (i * 97) % size;
      const r = 1 + (i % 4);
      const v = 90 + ((i * 29) % 75);
      ctx.fillStyle = `rgba(${v},${v},${v},0.32)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function getWoodBump(): THREE.CanvasTexture {
  if (!cachedWoodBump) cachedWoodBump = createNoiseTexture('wood');
  return cachedWoodBump;
}

export function getMetalBump(): THREE.CanvasTexture {
  if (!cachedMetalBump) cachedMetalBump = createNoiseTexture('metal');
  return cachedMetalBump;
}

export function getStoneBump(): THREE.CanvasTexture {
  if (!cachedStoneBump) cachedStoneBump = createNoiseTexture('stone');
  return cachedStoneBump;
}
