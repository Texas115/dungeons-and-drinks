import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type {
  CharacterAppearance,
  CharacterBody,
  CharacterExpression,
} from '@dnd/shared';
import { AvatarSprite, CHARACTER_PALETTES } from './AvatarSprite.js';
import { getMetalBump, getStoneBump, getWoodBump } from './threeMaterials.js';

const BODY_SKIN_HEX: Record<CharacterBody, string> = {
  humano: '#E4BD99',
  enano: '#DDB089',
  elfo: '#EED2B5',
  mediano: '#E1B792',
  orco: '#889E72',
  tiefling: '#B76D66',
};

function createExpressionTexture(
  skinHex: string,
  expression: CharacterExpression,
  isOrc: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);

  // Warm cheek & brow shading for 3D depth
  const grad = ctx.createRadialGradient(128, 120, 24, 128, 134, 130);
  grad.addColorStop(0, 'rgba(255,245,230,0.12)');
  grad.addColorStop(1, 'rgba(60,30,15,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(175, 70, 58, 0.16)';
  ctx.beginPath();
  ctx.arc(78, 150, 18, 0, Math.PI * 2);
  ctx.arc(178, 150, 18, 0, Math.PI * 2);
  ctx.fill();

  // Subtle nose shadow
  ctx.fillStyle = 'rgba(65, 35, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(128, 142, 7, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (sclera + iris + highlight)
  for (const cx of [94, 162]) {
    ctx.fillStyle = '#F7F0E2';
    ctx.beginPath();
    ctx.ellipse(cx, 118, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2A1E14';
    ctx.beginPath();
    ctx.arc(cx, 118, 9.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.arc(cx - 3.5, 114, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows
  ctx.strokeStyle = '#2A1E14';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (expression === 'serio') {
    ctx.moveTo(76, 94);
    ctx.lineTo(112, 102);
    ctx.moveTo(180, 94);
    ctx.lineTo(144, 102);
  } else if (expression === 'picaro') {
    ctx.moveTo(78, 98);
    ctx.lineTo(112, 93);
    ctx.moveTo(144, 98);
    ctx.lineTo(178, 86);
  } else {
    ctx.moveTo(78, 94);
    ctx.lineTo(112, 92);
    ctx.moveTo(144, 92);
    ctx.lineTo(178, 94);
  }
  ctx.stroke();

  // Mouth
  ctx.lineWidth = 7;
  ctx.beginPath();
  if (expression === 'alegre') {
    ctx.arc(128, 154, 26, 0.14 * Math.PI, 0.86 * Math.PI);
  } else if (expression === 'serio') {
    ctx.moveTo(104, 172);
    ctx.lineTo(152, 172);
  } else if (expression === 'picaro') {
    ctx.moveTo(102, 170);
    ctx.quadraticCurveTo(132, 178, 158, 158);
  } else {
    ctx.arc(128, 170, 14, 0, Math.PI * 2);
  }
  ctx.stroke();

  if (isOrc) {
    ctx.fillStyle = '#F5EDD9';
    ctx.beginPath();
    ctx.moveTo(98, 174);
    ctx.lineTo(107, 148);
    ctx.lineTo(116, 174);
    ctx.moveTo(140, 174);
    ctx.lineTo(149, 148);
    ctx.lineTo(158, 174);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function buildCharacterGroup(
  appearance: CharacterAppearance,
  faceTexture: THREE.Texture | null
): {
  group: THREE.Group;
  animatedParts: THREE.Object3D[];
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const animatedParts: THREE.Object3D[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const pal = CHARACTER_PALETTES[appearance.palette] ?? CHARACTER_PALETTES.carmesi;
  const skinHex = BODY_SKIN_HEX[appearance.body] ?? BODY_SKIN_HEX.humano;
  const woodBump = getWoodBump();
  const metalBump = getMetalBump();
  const stoneBump = getStoneBump();

  const matPrimary = track(
    new THREE.MeshStandardMaterial({
      color: pal.primary,
      roughness: 0.72,
      bumpMap: stoneBump,
      bumpScale: 0.015,
    })
  );
  const matSecondary = track(
    new THREE.MeshStandardMaterial({
      color: pal.secondary,
      roughness: 0.78,
      bumpMap: stoneBump,
      bumpScale: 0.012,
    })
  );
  const matTrim = track(
    new THREE.MeshStandardMaterial({
      color: pal.trim,
      roughness: 0.28,
      metalness: 0.72,
      bumpMap: metalBump,
      bumpScale: 0.01,
    })
  );
  const matSkin = track(new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62 }));
  const matDarkWood = track(
    new THREE.MeshStandardMaterial({
      color: '#3B261A',
      roughness: 0.78,
      bumpMap: woodBump,
      bumpScale: 0.025,
    })
  );
  const matStone = track(
    new THREE.MeshStandardMaterial({
      color: '#4E473E',
      roughness: 0.88,
      bumpMap: stoneBump,
      bumpScale: 0.03,
    })
  );
  const matSteel = track(
    new THREE.MeshStandardMaterial({
      color: '#C8C5BC',
      roughness: 0.26,
      metalness: 0.82,
      bumpMap: metalBump,
      bumpScale: 0.012,
    })
  );
  const matParchment = track(
    new THREE.MeshStandardMaterial({ color: '#E9DDC0', roughness: 0.84 })
  );
  const matLeather = track(
    new THREE.MeshStandardMaterial({
      color: '#5B3922',
      roughness: 0.72,
      bumpMap: woodBump,
      bumpScale: 0.015,
    })
  );
  const matCrystal = track(
    new THREE.MeshStandardMaterial({
      color: '#7DD3FC',
      emissive: '#2B6E94',
      emissiveIntensity: 0.85,
      roughness: 0.15,
      metalness: 0.2,
    })
  );

  const root = new THREE.Group();

  // === 3-TIER CARVED TABLETOP PLINTH ===
  const plinthBottom = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.96, 1.04, 0.1, 32)),
    matDarkWood
  );
  plinthBottom.position.y = 0.05;
  plinthBottom.receiveShadow = true;
  root.add(plinthBottom);

  const plinthMid = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.84, 0.92, 0.1, 32)),
    matStone
  );
  plinthMid.position.y = 0.15;
  plinthMid.receiveShadow = true;
  root.add(plinthMid);

  const plinthRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.85, 0.032, 12, 36)),
    matTrim
  );
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = 0.2;
  root.add(plinthRing);

  // Brass rivets around plinth
  const rivetGeo = track(new THREE.SphereGeometry(0.035, 8, 8));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rivet = new THREE.Mesh(rivetGeo, matTrim);
    rivet.position.set(Math.cos(a) * 0.92, 0.1, Math.sin(a) * 0.92);
    root.add(rivet);
  }

  // Decorative dungeon stones on plinth
  const pebbleGeo = track(new THREE.DodecahedronGeometry(0.08, 0));
  const p1 = new THREE.Mesh(pebbleGeo, matStone);
  p1.position.set(-0.52, 0.22, 0.34);
  p1.scale.set(1.2, 0.55, 0.9);
  const p2 = new THREE.Mesh(pebbleGeo, matStone);
  p2.position.set(0.48, 0.21, -0.36);
  p2.scale.set(0.9, 0.5, 1.1);
  root.add(p1, p2);

  // === HEROIC SCULPTED CHARACTER ===
  const fig = new THREE.Group();
  fig.position.y = 0.2;
  const isShort = appearance.body === 'enano' || appearance.body === 'mediano';
  const isBroad = appearance.body === 'orco' || appearance.body === 'enano';
  const isTall = appearance.body === 'elfo' || appearance.body === 'tiefling';

  fig.scale.set(
    isBroad ? 1.12 : isTall ? 0.95 : 1,
    isShort ? 0.84 : isTall ? 1.07 : 1,
    isBroad ? 1.08 : 1
  );
  root.add(fig);

  // Articulated Cuffed Boots (heroic angled stance)
  const buildBoot = (x: number, z: number, rotY: number) => {
    const bootGroup = new THREE.Group();
    bootGroup.position.set(x, 0, z);
    bootGroup.rotation.y = rotY;
    const sole = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.08, 0.32)), matDarkWood);
    sole.position.set(0, 0.04, 0.04);
    sole.castShadow = true;
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.13, 0.36, 12)), matLeather);
    shaft.position.y = 0.22;
    shaft.castShadow = true;
    const cuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.135, 0.12, 0.08, 12)), matSecondary);
    cuff.position.y = 0.38;
    bootGroup.add(sole, shaft, cuff);
    return bootGroup;
  };
  fig.add(buildBoot(-0.19, 0.04, 0.15), buildBoot(0.19, -0.02, -0.18));

  // Sculpted LatheGeometry Tunic / Robe Skirt
  const robePoints =
    appearance.outfit === 'mago' || appearance.outfit === 'clerigo'
      ? [
          new THREE.Vector2(0.46, 0.14),
          new THREE.Vector2(0.41, 0.36),
          new THREE.Vector2(0.32, 0.58),
          new THREE.Vector2(0.36, 0.92),
          new THREE.Vector2(0.26, 1.12),
        ]
      : [
          new THREE.Vector2(0.39, 0.34),
          new THREE.Vector2(0.33, 0.56),
          new THREE.Vector2(0.37, 0.94),
          new THREE.Vector2(0.26, 1.12),
        ];
  const torso = new THREE.Mesh(track(new THREE.LatheGeometry(robePoints, 20)), matPrimary);
  torso.castShadow = true;
  torso.receiveShadow = true;
  fig.add(torso);

  // Sculpted Neck & Collar / Gorget
  const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.22, 0.055, 10, 22)), matSecondary);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.11;
  fig.add(collar);

  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12)), matSkin);
  neck.position.y = 1.17;
  fig.add(neck);

  // Layered Belt + Pouches + Embossed Brass Buckle
  const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.345, 0.36, 0.11, 20)), matLeather);
  belt.position.y = 0.58;
  fig.add(belt);

  const buckleFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.17, 0.14, 0.08)), matTrim);
  buckleFrame.position.set(0, 0.58, 0.34);
  const buckleInner = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.07, 0.09)), matDarkWood);
  buckleInner.position.set(0, 0.58, 0.345);
  const pouchL = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.16, 0.1)), matLeather);
  pouchL.position.set(-0.34, 0.53, 0.12);
  pouchL.rotation.y = -0.4;
  fig.add(buckleFrame, buckleInner, pouchL);

  // Flowing Layered Cape
  if (
    appearance.outfit === 'mago' ||
    appearance.outfit === 'bardo' ||
    appearance.outfit === 'trovador' ||
    appearance.outfit === 'clerigo' ||
    appearance.outfit === 'guerrero'
  ) {
    const capeGeo = track(new THREE.CylinderGeometry(0.28, 0.54, 0.92, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7));
    const capeMat = track(
      new THREE.MeshStandardMaterial({
        color: pal.secondary,
        roughness: 0.78,
        side: THREE.DoubleSide,
      })
    );
    const cape = new THREE.Mesh(capeGeo, capeMat);
    cape.position.set(0, 0.65, -0.05);
    cape.castShadow = true;
    fig.add(cape);

    const claspL = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 10, 10)), matTrim);
    claspL.position.set(-0.22, 1.08, 0.18);
    const claspR = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 10, 10)), matTrim);
    claspR.position.set(0.22, 1.08, 0.18);
    fig.add(claspL, claspR);
  }

  // Class-specific sculpted 3D gear
  if (appearance.outfit === 'guerrero') {
    const pauldronGeo = track(new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62));
    const pL = new THREE.Mesh(pauldronGeo, matSteel);
    pL.position.set(-0.42, 1.02, 0);
    pL.rotation.z = 0.45;
    pL.castShadow = true;
    const pR = new THREE.Mesh(pauldronGeo, matSteel);
    pR.position.set(0.42, 1.02, 0);
    pR.rotation.z = -0.45;
    pR.castShadow = true;
    const chestPlate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.37, 0.32, 0.4, 16, 1, false, -Math.PI * 0.4, Math.PI * 0.8)), matSteel);
    chestPlate.position.set(0, 0.86, 0.04);
    const trimV = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.38, 0.08)), matTrim);
    trimV.position.set(0, 0.86, 0.36);
    fig.add(pL, pR, chestPlate, trimV);
  } else if (appearance.outfit === 'tabernero') {
    const apron = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.56, 0.09)), matParchment);
    apron.position.set(0, 0.64, 0.31);
    const pocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.16, 0.11)), matParchment);
    pocket.position.set(0, 0.48, 0.33);
    fig.add(apron, pocket);
  } else if (appearance.outfit === 'clerigo') {
    const vBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.34, 0.07)), matTrim);
    vBar.position.set(0, 0.85, 0.35);
    const hBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.075, 0.07)), matTrim);
    hBar.position.set(0, 0.92, 0.35);
    fig.add(vBar, hBar);
  } else if (appearance.outfit === 'barbaro') {
    const strap = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.74, 0.12)), matLeather);
    strap.position.set(0, 0.84, 0.31);
    strap.rotation.z = 0.55;
    const furMat = track(new THREE.MeshStandardMaterial({ color: '#6E5038', roughness: 0.95 }));
    const furGeo = track(new THREE.DodecahedronGeometry(0.16, 0));
    for (const sx of [-0.4, 0.4]) {
      const f = new THREE.Mesh(furGeo, furMat);
      f.position.set(sx, 1.08, -0.02);
      f.scale.set(1.2, 0.75, 1.1);
      fig.add(f);
    }
    fig.add(strap);
  } else if (appearance.outfit === 'picaro') {
    const cowl = new THREE.Mesh(track(new THREE.TorusGeometry(0.29, 0.09, 12, 24)), matSecondary);
    cowl.rotation.x = Math.PI / 2;
    cowl.position.y = 1.1;
    fig.add(cowl);
  } else if (appearance.outfit === 'bardo' || appearance.outfit === 'trovador') {
    const sash = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.76, 0.11)), matTrim);
    sash.position.set(0, 0.82, 0.32);
    sash.rotation.z = -0.52;
    fig.add(sash);
  }

  // Articulated Arms + Bracers + Hands
  const armGeo = track(new THREE.CylinderGeometry(0.105, 0.09, 0.48, 12));
  const bracerGeo = track(new THREE.CylinderGeometry(0.11, 0.105, 0.14, 12));

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 0.98, 0.02);
  leftArm.rotation.z = 0.25;
  const lSleeve = new THREE.Mesh(armGeo, matPrimary);
  lSleeve.position.y = -0.2;
  lSleeve.castShadow = true;
  const lBracer = new THREE.Mesh(bracerGeo, matLeather);
  lBracer.position.y = -0.36;
  const lHand = new THREE.Mesh(track(new THREE.SphereGeometry(0.095, 12, 12)), matSkin);
  lHand.position.y = -0.46;
  leftArm.add(lSleeve, lBracer, lHand);
  fig.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 0.98, 0.04);
  rightArm.rotation.z = -0.3;
  rightArm.rotation.x = -0.42;
  const rSleeve = new THREE.Mesh(armGeo, matPrimary);
  rSleeve.position.y = -0.2;
  rSleeve.castShadow = true;
  const rBracer = new THREE.Mesh(bracerGeo, matLeather);
  rBracer.position.y = -0.36;
  const rHand = new THREE.Mesh(track(new THREE.SphereGeometry(0.095, 12, 12)), matSkin);
  rHand.position.y = -0.46;
  rightArm.add(rSleeve, rBracer, rHand);
  fig.add(rightArm);

  // Detailed 3D Hand Item attached cleanly to right hand
  const itemGroup = new THREE.Group();
  itemGroup.position.set(0.03, -0.46, 0.08);
  itemGroup.rotation.x = 0.42;
  rightArm.add(itemGroup);

  if (appearance.handItem === 'espada') {
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.78, 0.026)), matSteel);
    blade.position.y = 0.42;
    blade.castShadow = true;
    const tip = new THREE.Mesh(track(new THREE.ConeGeometry(0.042, 0.14, 4)), matSteel);
    tip.position.y = 0.87;
    tip.rotation.y = Math.PI / 4;
    const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.055, 0.07)), matTrim);
    guard.position.y = 0.04;
    const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.035, 0.18, 10)), matLeather);
    grip.position.y = -0.07;
    const pommel = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.055, 0)), matTrim);
    pommel.position.y = -0.18;
    itemGroup.add(blade, tip, guard, grip, pommel);
  } else if (appearance.handItem === 'jarra') {
    const mug = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.125, 0.28, 12)), matDarkWood);
    const hoop1 = new THREE.Mesh(track(new THREE.TorusGeometry(0.14, 0.018, 8, 18)), matTrim);
    hoop1.rotation.x = Math.PI / 2;
    hoop1.position.y = 0.07;
    const hoop2 = new THREE.Mesh(track(new THREE.TorusGeometry(0.132, 0.018, 8, 18)), matTrim);
    hoop2.rotation.x = Math.PI / 2;
    hoop2.position.y = -0.07;
    const handle = new THREE.Mesh(track(new THREE.TorusGeometry(0.09, 0.024, 8, 16)), matTrim);
    handle.position.set(0.14, 0, 0);
    // Overflowing sculpted foam tufts
    const foamGeo = track(new THREE.SphereGeometry(0.085, 10, 10));
    const f1 = new THREE.Mesh(foamGeo, matParchment);
    f1.position.set(0, 0.16, 0);
    const f2 = new THREE.Mesh(foamGeo, matParchment);
    f2.position.set(0.06, 0.14, 0.04);
    f2.scale.setScalar(0.75);
    const f3 = new THREE.Mesh(foamGeo, matParchment);
    f3.position.set(-0.06, 0.14, -0.03);
    f3.scale.setScalar(0.8);
    itemGroup.add(mug, hoop1, hoop2, handle, f1, f2, f3);
  } else if (appearance.handItem === 'baston') {
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.042, 1.48, 10)), matLeather);
    pole.position.y = 0.24;
    pole.castShadow = true;
    const cage = new THREE.Mesh(track(new THREE.TorusGeometry(0.14, 0.022, 8, 18)), matTrim);
    cage.position.y = 1.04;
    const crystal = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.1, 0)), matCrystal);
    crystal.position.y = 1.04;
    animatedParts.push(crystal);
    itemGroup.add(pole, cage, crystal);
  } else if (appearance.handItem === 'laud') {
    const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.21, 16, 14)), matLeather);
    body.scale.set(0.88, 1.18, 0.52);
    const hole = new THREE.Mesh(track(new THREE.CircleGeometry(0.06, 14)), matDarkWood);
    hole.position.set(0, 0, 0.115);
    const neck = new THREE.Mesh(track(new THREE.BoxGeometry(0.065, 0.46, 0.045)), matDarkWood);
    neck.position.y = 0.36;
    itemGroup.add(body, hole, neck);
    itemGroup.rotation.z = -0.28;
  } else if (appearance.handItem === 'libro') {
    const cover = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.32, 0.09)), matSecondary);
    const pages = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.29, 0.075)), matParchment);
    pages.position.x = 0.025;
    const spine = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.33, 0.1)), matTrim);
    spine.position.x = -0.11;
    itemGroup.add(cover, pages, spine);
  } else if (appearance.handItem === 'daga') {
    const blade = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 0.38, 4)), matSteel);
    blade.position.y = 0.22;
    const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.19, 0.045, 0.055)), matTrim);
    const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.13, 8)), matLeather);
    grip.position.y = -0.07;
    itemGroup.add(blade, guard, grip);
  }

  // === HEAD + OVERLAP-FREE PORTRAIT MEDALLION ===
  const hasPhoto = faceTexture !== null;
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.31, 24, 18)), matSkin);
  head.position.y = 1.46;
  head.scale.set(1, 1.02, hasPhoto ? 0.66 : 0.84);
  head.castShadow = true;
  fig.add(head);

  const activeFaceTex =
    faceTexture ??
    track(
      createExpressionTexture(
        skinHex,
        appearance.expression,
        appearance.body === 'orco'
      )
    );
  const faceMat = track(new THREE.MeshBasicMaterial({ map: activeFaceTex }));
  const faceZ = hasPhoto ? 0.235 : 0.272;
  const faceRadius = hasPhoto ? 0.285 : 0.242;
  const faceDisc = new THREE.Mesh(track(new THREE.CircleGeometry(faceRadius, 32)), faceMat);
  faceDisc.position.set(0, 1.46, faceZ);
  fig.add(faceDisc);

  if (hasPhoto) {
    // Beveled brass locket frame cleanly framing the uploaded photo
    const outerBezel = new THREE.Mesh(
      track(new THREE.TorusGeometry(faceRadius + 0.015, 0.03, 14, 36)),
      matTrim
    );
    outerBezel.position.set(0, 1.46, faceZ - 0.006);
    fig.add(outerBezel);
  }

  // Species traits
  if (appearance.body === 'elfo') {
    const earGeo = track(new THREE.ConeGeometry(0.068, 0.28, 10));
    const earL = new THREE.Mesh(earGeo, matSkin);
    earL.position.set(-0.35, 1.46, -0.02);
    earL.rotation.z = 1.25;
    const earR = new THREE.Mesh(earGeo, matSkin);
    earR.position.set(0.35, 1.46, -0.02);
    earR.rotation.z = -1.25;
    fig.add(earL, earR);
  }

  if (appearance.body === 'tiefling' || appearance.extra === 'cuernos') {
    const hornGeo = track(new THREE.ConeGeometry(0.068, 0.32, 12));
    const hornL = new THREE.Mesh(hornGeo, matDarkWood);
    hornL.position.set(-0.21, 1.82, -0.02);
    hornL.rotation.z = 0.44;
    const hornR = new THREE.Mesh(hornGeo, matDarkWood);
    hornR.position.set(0.21, 1.82, -0.02);
    hornR.rotation.z = -0.44;
    fig.add(hornL, hornR);
  }

  // Head extras (clear of photo bezel!)
  if (appearance.extra === 'barba') {
    const beard = new THREE.Mesh(track(new THREE.ConeGeometry(0.2, 0.32, 12)), matLeather);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 1.07, hasPhoto ? 0.16 : 0.2);
    fig.add(beard);
  }
  if (appearance.extra === 'trenza') {
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(track(new THREE.SphereGeometry(0.06 - i * 0.008, 10, 10)), matLeather);
      seg.position.set(-0.32 - i * 0.015, 1.38 - i * 0.11, -0.07);
      fig.add(seg);
    }
  }
  if (appearance.extra === 'sombrero' || appearance.outfit === 'mago') {
    const hatY = hasPhoto ? 1.82 : 1.75;
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.49, 0.048, 26)), matSecondary);
    brim.position.set(0, hatY, -0.02);
    brim.castShadow = true;
    const band = new THREE.Mesh(track(new THREE.CylinderGeometry(0.265, 0.275, 0.08, 22)), matTrim);
    band.position.set(0, hatY + 0.055, -0.02);
    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.26, 0.52, 20)), matPrimary);
    cone.position.set(0, hatY + 0.32, -0.02);
    cone.rotation.z = -0.08;
    fig.add(brim, band, cone);
  }
  if (appearance.extra === 'corona') {
    const crownY = hasPhoto ? 1.84 : 1.78;
    const crownBand = new THREE.Mesh(track(new THREE.TorusGeometry(0.25, 0.042, 10, 24)), matTrim);
    crownBand.rotation.x = Math.PI / 2;
    crownBand.position.set(0, crownY, -0.01);
    fig.add(crownBand);
    const spikeGeo = track(new THREE.ConeGeometry(0.045, 0.14, 6));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, matTrim);
      spike.position.set(Math.cos(a) * 0.25, crownY + 0.08, Math.sin(a) * 0.25 - 0.01);
      fig.add(spike);
    }
  }

  return { group: root, animatedParts, disposables };
}

interface Avatar3DPreviewProps {
  appearance: CharacterAppearance;
  facePhotoDataUrl?: string | null;
  className?: string;
}

export function Avatar3DPreview({
  appearance,
  facePhotoDataUrl,
  className = 'w-full h-44',
}: Avatar3DPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const rotationYRef = useRef(0.28);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || webglFailed) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(160, el.clientWidth || 200);
    const height = Math.max(160, el.clientHeight || 176);
    const ps1W = Math.max(96, Math.round(width / 2.2));
    const ps1H = Math.max(96, Math.round(height / 2.2));
    renderer.setPixelRatio(1);
    renderer.setSize(ps1W, ps1H, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.imageRendering = 'pixelated';
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 20);
    camera.position.set(0, 1.48, 4.35);
    camera.lookAt(0, 1.08, 0);

    // Rich 3-point tavern miniature lighting with soft shadows
    scene.add(new THREE.HemisphereLight('#FCEBD0', '#241710', 0.85));

    const keyLight = new THREE.DirectionalLight('#FFE0A8', 1.6);
    keyLight.position.set(2.8, 4.6, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 12;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7EB0D4', 0.85);
    rimLight.position.set(-2.8, 2.8, -2.8);
    scene.add(rimLight);

    const warmFill = new THREE.PointLight('#E69B45', 0.7, 7);
    warmFill.position.set(1.4, 0.6, 1.8);
    scene.add(warmFill);

    let currentGroup: THREE.Group | null = null;
    let animatedParts: THREE.Object3D[] = [];
    let disposables: Array<{ dispose: () => void }> = [];
    let uploadedTex: THREE.Texture | null = null;

    const mountFigure = (tex: THREE.Texture | null) => {
      if (currentGroup) scene.remove(currentGroup);
      disposables.forEach((d) => d.dispose());
      const built = buildCharacterGroup(appearance, tex);
      built.group.traverse((obj) => {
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
      currentGroup = built.group;
      animatedParts = built.animatedParts;
      disposables = built.disposables;
      currentGroup.rotation.y = rotationYRef.current;
      scene.add(currentGroup);
    };

    if (facePhotoDataUrl) {
      const loader = new THREE.TextureLoader();
      loader.load(
        facePhotoDataUrl,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.magFilter = THREE.NearestFilter;
          tex.minFilter = THREE.NearestFilter;
          tex.generateMipmaps = false;
          uploadedTex = tex;
          mountFigure(tex);
        },
        undefined,
        () => mountFigure(null)
      );
    } else {
      mountFigure(null);
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      if (currentGroup) {
        if (!draggingRef.current && !reducedMotion) {
          rotationYRef.current += 0.007;
        }
        currentGroup.rotation.y = rotationYRef.current;
        if (!reducedMotion) {
          currentGroup.position.y = Math.sin(t * 2.1) * 0.02;
          for (const part of animatedParts) {
            part.rotation.y = t * 1.8;
            part.position.y = 1.04 + Math.sin(t * 3) * 0.03;
          }
        }
      }
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      const w = Math.max(160, el.clientWidth || 200);
      const h = Math.max(160, el.clientHeight || 176);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(Math.max(96, Math.round(w / 2.2)), Math.max(96, Math.round(h / 2.2)), false);
    };
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObs?.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
      disposables.forEach((d) => d.dispose());
      uploadedTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [appearance, facePhotoDataUrl, webglFailed]);

  if (webglFailed) {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        <AvatarSprite
          appearance={appearance}
          facePhotoDataUrl={facePhotoDataUrl}
          uniqueClipId="3d-fallback"
          className="w-28 h-32"
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={`Vista 3D de personaje ${appearance.body} ${appearance.outfit}. Arrastra para girar.`}
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        rotationYRef.current += dx * 0.014;
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      className={`cursor-grab active:cursor-grabbing select-none touch-none ${className}`}
    />
  );
}
