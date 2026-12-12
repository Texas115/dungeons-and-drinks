import * as THREE from 'three';

function makeNearestTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Injects subtle PS1-style clip-space vertex snapping into a MeshStandardMaterial / MeshLambertMaterial
 * without breaking shadows or Three.js lights.
 */
export function applyPs1VertexSnap<T extends THREE.Material>(mat: T, grid = 150.0): T {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      vec4 snapped = gl_Position;
      snapped.xyz = gl_Position.xyz / gl_Position.w;
      snapped.x = floor(${grid.toFixed(1)} * snapped.x + 0.5) / ${grid.toFixed(1)};
      snapped.y = floor(${grid.toFixed(1)} * snapped.y + 0.5) / ${grid.toFixed(1)};
      snapped.xyz *= gl_Position.w;
      gl_Position = snapped;
      `
    );
  };
  return mat;
}

/** Non-repeating 512x512 oak tavern tabletop texture (no tiled pattern!) */
export function createTableWoodTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#3b2618';
  ctx.fillRect(0, 0, size, size);

  // 11 varied-width unique horizontal oak planks (never repeating!)
  const plankHeights = [44, 52, 40, 48, 54, 42, 46, 50, 44, 48, 44];
  let py = 0;
  plankHeights.forEach((ph, idx) => {
    const baseR = 62 + ((idx * 17) % 16) - 8;
    const baseG = 40 + ((idx * 13) % 10) - 5;
    const baseB = 24 + ((idx * 11) % 8) - 4;
    ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    ctx.fillRect(0, py, size, ph);

    // Organic wood grain fibers along each plank
    for (let y = py + 1; y < py + ph - 1; y += 2) {
      const wave = Math.sin(y * 0.14 + idx * 1.9) * 8 + Math.cos(y * 0.31 + idx) * 4;
      ctx.fillStyle =
        wave > 0 ? `rgba(128, 86, 48, ${(wave / 90).toFixed(3)})` : `rgba(18, 10, 5, ${(-wave / 70).toFixed(3)})`;
      ctx.fillRect(0, y, size, 2);
    }

    // Subtle wood knots (unique per plank)
    if (idx % 2 === 0) {
      const kx = 75 + ((idx * 137) % 360);
      const ky = py + ph * 0.5;
      ctx.strokeStyle = 'rgba(20, 12, 6, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 14, 5, 0.08, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = '#190f09';
    ctx.fillRect(0, py, size, 2);
    py += ph;
  });

  // Just 3 unique non-repeating mug stains & knife scratches
  const stains = [
    [135, 165, 22],
    [385, 290, 19],
    [210, 415, 24],
  ];
  for (const [cx, cy, r] of stains) {
    ctx.strokeStyle = 'rgba(18, 10, 5, 0.34)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle radial edge darkening around the circular table rim
  const vig = ctx.createRadialGradient(256, 256, 120, 256, 256, 260);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(14,8,4,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Distinct Stone & Iron Gladiatorial Battle Pit floor (cracked slate slabs + carved rune ring) */
export function createBattlePitFloorTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Dark slate stone arena base
  ctx.fillStyle = '#252629';
  ctx.fillRect(0, 0, size, size);

  // Concentric carved stone flagstones
  const cx = 128;
  const cy = 128;
  for (const rad of [118, 86, 52]) {
    ctx.strokeStyle = '#121316';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = '#151619';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    ctx.lineTo(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124);
    ctx.stroke();
  }

  // Subtle gritty sand/ash & stone speckles
  for (let i = 0; i < 420; i++) {
    const x = (i * 47) % size;
    const y = (i * 83) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 124, 114, 0.14)' : 'rgba(10, 10, 12, 0.25)';
    ctx.fillRect(x, y, 3, 2);
  }

  // Carved glowing ember battle rune circle in the center
  ctx.strokeStyle = 'rgba(196, 98, 42, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Damp subterranean brick wall with grime */
export function createBrickWallTexture(tint: 'taberna' | 'cueva' | 'bosque'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = tint === 'cueva' ? '#131618' : tint === 'bosque' ? '#141813' : '#18120F';
  ctx.fillRect(0, 0, 128, 128);

  const brickH = 16;
  const brickW = 32;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 16;
    for (let col = -1; col < 5; col++) {
      const bx = col * brickW + offset;
      const by = row * brickH;
      const shade = ((row * 17 + col * 31) & 15) - 7;
      let r = 46 + shade;
      let g = 34 + shade;
      let b = 28 + shade;
      if (tint === 'cueva') {
        r = 34 + shade;
        g = 40 + shade;
        b = 46 + shade;
      } else if (tint === 'bosque') {
        r = 34 + shade;
        g = 42 + shade;
        b = 32 + shade;
      }
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(bx + 1, by + 1, brickW - 2, brickH - 2);
    }
  }

  // Damp drips
  for (let i = 0; i < 18; i++) {
    const x = (i * 23) % 128;
    ctx.fillStyle = 'rgba(6,5,4,0.35)';
    ctx.fillRect(x, 0, 3, 28 + (i * 19) % 85);
  }

  return makeNearestTexture(c, 4, 2);
}

/** Medieval tavern half-timbered aged plaster wall with oak wainscoting on lower half */
export function createTavernWallTexture(tint: 'taberna' | 'cueva' | 'bosque'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Upper half: aged warm medieval plaster
  ctx.fillStyle = tint === 'cueva' ? '#3a4248' : tint === 'bosque' ? '#404839' : '#584938';
  ctx.fillRect(0, 0, 128, 72);

  // Subtle plaster speckles & warm aging
  for (let i = 0; i < 240; i++) {
    const x = (i * 37) % 128;
    const y = (i * 23) % 72;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(26,18,12,0.16)' : 'rgba(220,198,162,0.1)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Dark oak timber framing across plaster (classic medieval Tudor tavern style)
  ctx.fillStyle = '#2b1c12';
  ctx.fillRect(0, 0, 128, 6);
  ctx.fillRect(0, 66, 128, 8);
  ctx.fillRect(0, 0, 8, 72);
  ctx.fillRect(60, 0, 8, 72);
  ctx.fillRect(120, 0, 8, 72);

  // Diagonal timber braces
  ctx.strokeStyle = '#2b1c12';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(8, 66);
  ctx.lineTo(60, 8);
  ctx.moveTo(120, 66);
  ctx.lineTo(68, 8);
  ctx.stroke();

  // Lower half: vertical dark oak wainscoting planks
  for (let x = 0; x < 128; x += 16) {
    const shade = 44 + ((x * 7) % 12);
    ctx.fillStyle = `rgb(${shade + 12},${Math.round(shade * 0.72)},${Math.round(shade * 0.45)})`;
    ctx.fillRect(x + 1, 74, 14, 54);
    ctx.fillStyle = '#1a110b';
    ctx.fillRect(x, 74, 1, 54);
  }
  // Baseboard trim
  ctx.fillStyle = '#21150d';
  ctx.fillRect(0, 120, 128, 8);

  return makeNearestTexture(c, 5, 1);
}

/** Warm dark medieval tavern oak floor planks */
export function createTavernFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#281a11';
  ctx.fillRect(0, 0, 128, 128);

  for (let row = 0; row < 8; row++) {
    const y = row * 16;
    const base = 36 + ((row * 13) % 12);
    ctx.fillStyle = `rgb(${base + 14},${Math.round(base * 0.72)},${Math.round(base * 0.45)})`;
    ctx.fillRect(0, y + 1, 128, 14);
    ctx.fillStyle = '#140c07';
    ctx.fillRect(0, y, 128, 1);
    const joint = ((row * 47) % 100) + 12;
    ctx.fillRect(joint, y, 2, 16);
  }

  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = 'rgba(12,8,5,0.22)';
    ctx.fillRect((i * 29) % 128, (i * 53) % 128, 4, 1);
  }

  return makeNearestTexture(c, 6, 6);
}

/** Rusted iron / pit rim texture */
export function createRustMetalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2A2320';
  ctx.fillRect(0, 0, 64, 64);

  for (let i = 0; i < 240; i++) {
    const x = (i * 19) % 64;
    const y = (i * 41) % 64;
    ctx.fillStyle = i % 3 === 0 ? '#5C2E1A' : i % 3 === 1 ? '#1C1715' : '#443934';
    ctx.fillRect(x, y, 3, 2);
  }
  return makeNearestTexture(c, 2, 1);
}

/** Dirty parchment card back texture */
export function createCardBackTexture(accent = '#8A2B22'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#241B14';
  ctx.fillRect(0, 0, 64, 96);
  ctx.strokeStyle = '#9C7A3C';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 56, 88);
  ctx.fillStyle = accent;
  ctx.fillRect(10, 10, 44, 76);
  ctx.strokeStyle = '#1A120D';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(50, 82);
  ctx.moveTo(50, 14);
  ctx.lineTo(14, 82);
  ctx.stroke();
  return makeNearestTexture(c);
}

/** Crisp, readable physical card front texture facing the player */
export function createSpellCard3DTexture(
  title: string,
  speed: 'fast' | 'slow' | 'bonus',
  selected: boolean
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 272;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = selected ? '#F2E5C4' : '#DDD0B0';
  ctx.fillRect(0, 0, 192, 272);

  // Subtle parchment aging & vignette
  const grad = ctx.createRadialGradient(96, 136, 30, 96, 136, 160);
  grad.addColorStop(0, 'rgba(255,250,235,0.12)');
  grad.addColorStop(1, 'rgba(54,34,18,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 192, 272);

  // Double border
  const borderCol = speed === 'fast' ? '#225075' : speed === 'bonus' ? '#9C7324' : '#3B281A';
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 180, 260);
  ctx.strokeStyle = selected ? '#C9983A' : '#6A533C';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 164, 244);

  // Speed tag banner
  ctx.fillStyle = speed === 'fast' ? '#1C4466' : speed === 'bonus' ? '#7D5C1B' : '#3A281C';
  ctx.fillRect(20, 20, 152, 32);
  ctx.fillStyle = '#F5ECD6';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(speed === 'fast' ? '⚡ RAPIDO' : speed === 'bonus' ? '★ BONUS' : '✦ LENTO', 96, 42);

  // Ornate central emblem frame
  ctx.fillStyle = '#201711';
  ctx.fillRect(36, 66, 120, 92);
  ctx.strokeStyle = '#C49A45';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 66, 120, 92);
  ctx.fillStyle = speed === 'fast' ? '#74C7EE' : speed === 'bonus' ? '#F2C14E' : '#E0A854';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(speed === 'fast' ? '⚡' : speed === 'bonus' ? '★' : '✦', 96, 126);

  // Crisp legible Card Title (up to 3 lines)
  ctx.fillStyle = '#1B120B';
  ctx.font = 'bold 21px monospace';
  const words = title.toUpperCase().split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 12 && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur) lines.push(cur);
  lines.slice(0, 3).forEach((line, i) => {
    ctx.fillText(line.slice(0, 13), 96, 192 + i * 24);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** High-resolution, razor-sharp bolted bar plaque with player name + 7-segment green LED score */
export function createSeatPlaqueTexture(
  name: string,
  points: number,
  isTurn: boolean
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 176;
  const ctx = c.getContext('2d')!;

  // Dark riveted iron plaque
  ctx.fillStyle = '#16110d';
  ctx.fillRect(0, 0, 512, 176);
  ctx.strokeStyle = isTurn ? '#e0aa42' : '#63513f';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 166);

  // Corner bolts
  ctx.fillStyle = '#87725e';
  for (const [bx, by] of [
    [18, 18],
    [484, 18],
    [18, 148],
    [484, 148],
  ]) {
    ctx.fillRect(bx, by, 10, 10);
  }

  // High-contrast name strip
  ctx.fillStyle = isTurn ? '#f2e4c2' : '#ddd0b2';
  ctx.fillRect(36, 26, 306, 76);
  ctx.fillStyle = '#140d08';
  ctx.font = 'bold 46px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.toUpperCase().slice(0, 10), 50, 66);

  // 7-segment green LED score box on right
  ctx.fillStyle = '#061209';
  ctx.fillRect(360, 24, 118, 128);
  ctx.strokeStyle = '#335238';
  ctx.lineWidth = 5;
  ctx.strokeRect(360, 24, 118, 128);
  ctx.fillStyle = '#6bff88';
  ctx.font = 'bold 74px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(points).padStart(2, '0'), 419, 92);

  // Clear status line
  ctx.fillStyle = isTurn ? '#f0bc4d' : '#a89780';
  ctx.font = 'bold 28px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(isTurn ? '> SU TURNO' : 'EN MESA', 40, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Processes an uploaded player face photo at clean 160x160 resolution with subtle warm cellar
 * color-grading (NOT heavily pixelated) so friends' faces are clearly recognizable across the table.
 */
const lofiFaceCache = new Map<string, THREE.CanvasTexture>();

export function loadLofiFaceTexture(
  dataUrl: string,
  onReady: (tex: THREE.CanvasTexture) => void
): void {
  const existing = lofiFaceCache.get(dataUrl);
  if (existing) {
    onReady(existing);
    return;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const size = 160;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, size, size);

    // Subtle warm cellar lighting tint + delicate edge vignette (keeps face crisp & clear)
    ctx.fillStyle = 'rgba(255, 215, 165, 0.08)';
    ctx.fillRect(0, 0, size, size);
    const vig = ctx.createRadialGradient(size / 2, size / 2, size * 0.34, size / 2, size / 2, size * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(18,12,8,0.32)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    lofiFaceCache.set(dataUrl, tex);
    onReady(tex);
  };
  img.src = dataUrl;
}

/** High-res 3D Sprite nameplate + non-numeric HP hearts attached directly to each monster's 3D hitbox (60 FPS, zero drift!) */
export function createCreatureLabelTexture(params: {
  name: string;
  stars: number;
  hp: number;
  remainingHp: number;
  isBoss: boolean;
  isSelected: boolean;
  protectedThisTurn: boolean;
}): THREE.CanvasTexture {
  const { name, stars, hp, remainingHp, isBoss, isSelected, protectedThisTurn } = params;
  const w = 440;
  const h = 112;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Dark tavern plate with crisp border
  ctx.fillStyle = isSelected ? 'rgba(110, 27, 22, 0.94)' : 'rgba(14, 11, 9, 0.9)';
  ctx.fillRect(4, 4, w - 8, h - 8);
  ctx.strokeStyle = isSelected ? '#e8ae42' : isBoss ? '#c9963a' : '#63513d';
  ctx.lineWidth = isSelected || isBoss ? 6 : 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Enemy Name + Stars
  const prefix = isBoss ? '[JEFE] ' : '';
  const vip = protectedThisTurn ? ' [VIP]' : '';
  const title = `${prefix}${name.toUpperCase()} ${'★'.repeat(Math.min(stars, 5))}${vip}`;
  ctx.fillStyle = isSelected ? '#fff2d2' : '#e6d8b5';
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 26), w / 2, 38);

  // Non-numeric visual HP hearts row (crisp red hearts / empty slots)
  const heartSpacing = 36;
  const startX = w / 2 - ((hp - 1) * heartSpacing) / 2;
  ctx.font = 'bold 32px sans-serif';
  for (let i = 0; i < hp; i++) {
    const alive = i < remainingHp;
    ctx.fillStyle = alive ? (remainingHp === 1 ? '#ff3326' : '#e64c3e') : '#4d4137';
    ctx.fillText(alive ? '♥' : '♡', startX + i * heartSpacing, 80);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Default lo-fi burlap sack / bone mask face when photos are disabled */
export function createDefaultMaskTexture(variantSeed = 0): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 44;
  c.height = 44;
  const ctx = c.getContext('2d')!;

  // Dirty burlap / bone mask
  ctx.fillStyle = variantSeed % 2 === 0 ? '#9E8B6C' : '#B5A88F';
  ctx.fillRect(0, 0, 44, 44);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30,20,12,0.2)' : 'rgba(220,200,170,0.12)';
    ctx.fillRect((i * 13) % 44, (i * 29) % 44, 2, 2);
  }

  // Hollow dark eye sockets
  ctx.fillStyle = '#120C08';
  ctx.fillRect(10, 14, 8, 7);
  ctx.fillRect(26, 14, 8, 7);

  // Pinprick pale eyes
  ctx.fillStyle = '#E6D6A8';
  ctx.fillRect(13, 17, 2, 2);
  ctx.fillRect(29, 17, 2, 2);

  // Stitched mouth
  ctx.fillStyle = '#1C120C';
  ctx.fillRect(13, 30, 18, 3);
  for (let sx = 15; sx <= 29; sx += 4) {
    ctx.fillRect(sx, 28, 2, 7);
  }

  return makeNearestTexture(c);
}
