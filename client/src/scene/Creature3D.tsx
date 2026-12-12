import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { WoodcutArt } from '../ui/WoodcutArt.js';
import { getMetalBump, getStoneBump, getWoodBump } from './threeMaterials.js';

let sharedRenderer: THREE.WebGLRenderer | null = null;
let webglUnavailable = false;

function getSharedRenderer(): THREE.WebGLRenderer | null {
  if (webglUnavailable) return null;
  if (!sharedRenderer) {
    try {
      sharedRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      sharedRenderer.setSize(240, 240);
      sharedRenderer.outputColorSpace = THREE.SRGBColorSpace;
      sharedRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      sharedRenderer.toneMappingExposure = 1.15;
    } catch {
      webglUnavailable = true;
      return null;
    }
  }
  return sharedRenderer;
}

interface BuiltCreature {
  group: THREE.Group;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  spinParts: THREE.Object3D[];
  bobParts: Array<{ obj: THREE.Object3D; baseY: number; phase: number }>;
  disposables: Array<{ dispose: () => void }>;
}

function buildCreatureMesh(
  cardId: string,
  isBoss: boolean,
  isWounded: boolean
): BuiltCreature {
  const disposables: Array<{ dispose: () => void }> = [];
  const spinParts: THREE.Object3D[] = [];
  const bobParts: Array<{ obj: THREE.Object3D; baseY: number; phase: number }> = [];
  let wingL: THREE.Object3D | undefined;
  let wingR: THREE.Object3D | undefined;

  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const woodBump = getWoodBump();
  const metalBump = getMetalBump();
  const stoneBump = getStoneBump();

  const group = new THREE.Group();

  const eyeMat = track(
    new THREE.MeshStandardMaterial({
      color: isWounded ? '#FF5E4D' : '#FFF4C2',
      emissive: isWounded ? '#D92E20' : '#E8B84B',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  const darkIron = track(
    new THREE.MeshStandardMaterial({
      color: '#25211E',
      roughness: 0.55,
      metalness: 0.65,
      bumpMap: metalBump,
      bumpScale: 0.015,
    })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: '#D8AB48',
      roughness: 0.26,
      metalness: 0.78,
      bumpMap: metalBump,
      bumpScale: 0.012,
    })
  );
  const crimsonMat = track(
    new THREE.MeshStandardMaterial({
      color: '#912820',
      roughness: 0.52,
      bumpMap: stoneBump,
      bumpScale: 0.018,
    })
  );
  const stoneBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: '#3D3732',
      roughness: 0.88,
      bumpMap: stoneBump,
      bumpScale: 0.03,
    })
  );

  // Carved Dungeon Stone Base
  const stoneBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.82, 0.92, 0.14, 12)),
    stoneBaseMat
  );
  stoneBase.position.y = 0.07;
  group.add(stoneBase);

  if (isBoss) {
    const aura = new THREE.Mesh(track(new THREE.TorusGeometry(0.98, 0.045, 10, 32)), goldMat);
    aura.rotation.x = Math.PI / 2;
    aura.position.y = 0.14;
    spinParts.push(aura);
    group.add(aura);

    const runeOuter = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.12, 0.022, 8, 6)),
      crimsonMat
    );
    runeOuter.rotation.x = Math.PI / 2;
    runeOuter.position.y = 0.16;
    spinParts.push(runeOuter);
    group.add(runeOuter);
  }

  const addEyes = (y: number, z: number, spread = 0.2, radius = 0.078) => {
    const browMat = darkIron;
    const eyeGeo = track(new THREE.SphereGeometry(radius, 12, 12));
    for (const dir of [-1, 1]) {
      const e = new THREE.Mesh(eyeGeo, eyeMat);
      e.position.set(dir * spread, y, z);
      group.add(e);

      const brow = new THREE.Mesh(track(new THREE.BoxGeometry(radius * 2.4, 0.045, 0.05)), browMat);
      brow.position.set(dir * spread, y + radius * 1.15, z + 0.02);
      brow.rotation.z = -dir * 0.25;
      group.add(brow);
    }
  };

  if (cardId.includes('jelly') || cardId.includes('slime')) {
    // Translucent glossy gelatinous cube with suspended ice cubes, cherry & puddle skirt
    const slimeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#2A9D62',
        roughness: 0.15,
        transmission: 0.35,
        transparent: true,
        opacity: 0.85,
        clearcoat: 0.8,
      })
    );
    const puddle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.86, 0.94, 0.08, 20)), slimeMat);
    puddle.position.y = 0.16;
    const cube = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.96, 1.12)), slimeMat);
    cube.position.y = 0.66;
    const cherry = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 14, 14)), crimsonMat);
    cherry.position.set(0.16, 0.72, 0.08);
    const iceMat = track(
      new THREE.MeshStandardMaterial({ color: '#CBEBF7', roughness: 0.15, transparent: true, opacity: 0.7 })
    );
    const ice1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.24, 0.24)), iceMat);
    ice1.position.set(-0.22, 0.56, -0.05);
    ice1.rotation.set(0.4, 0.6, 0.2);
    bobParts.push({ obj: cherry, baseY: 0.72, phase: 0 }, { obj: ice1, baseY: 0.56, phase: 1.5 });
    group.add(puddle, cube, cherry, ice1);
    addEyes(0.82, 0.57, 0.24);
  } else if (cardId.includes('daiquir') || cardId.includes('skeleton') || cardId.includes('lich')) {
    // Sculpted undead skull with cheekbones, teeth, tattered collar & bent cocktail straw + lime
    const boneMat = track(
      new THREE.MeshStandardMaterial({
        color: '#E7DEC8',
        roughness: 0.62,
        bumpMap: stoneBump,
        bumpScale: 0.018,
      })
    );
    const cloak = new THREE.Mesh(track(new THREE.ConeGeometry(0.62, 0.72, 12)), darkIron);
    cloak.position.y = 0.44;
    const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.5, 20, 16)), boneMat);
    cranium.position.y = 1.06;
    cranium.scale.set(0.96, 1.06, 1.04);
    const cheekL = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 12, 10)), boneMat);
    cheekL.position.set(-0.28, 0.88, 0.28);
    const cheekR = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 12, 10)), boneMat);
    cheekR.position.set(0.28, 0.88, 0.28);
    const jaw = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.22, 0.38)), boneMat);
    jaw.position.set(0, 0.62, 0.16);
    // Teeth
    for (let i = -2; i <= 2; i++) {
      const tooth = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.09, 0.06)), boneMat);
      tooth.position.set(i * 0.085, 0.75, 0.34);
      group.add(tooth);
    }
    // Deep sockets + glowing eyes
    const socketGeo = track(new THREE.SphereGeometry(0.14, 12, 12));
    for (const dir of [-1, 1]) {
      const sock = new THREE.Mesh(socketGeo, darkIron);
      sock.position.set(dir * 0.19, 1.05, 0.41);
      group.add(sock);
    }
    // Bent cocktail straw + lime wheel
    const straw1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.72, 10)), crimsonMat);
    straw1.position.set(0.32, 1.44, 0.02);
    straw1.rotation.z = -0.32;
    const lime = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 14)),
      track(new THREE.MeshStandardMaterial({ color: '#6AA84F', roughness: 0.45 }))
    );
    lime.position.set(0.46, 1.56, 0.12);
    lime.rotation.x = Math.PI / 2;
    group.add(cloak, cranium, cheekL, cheekR, jaw, straw1, lime);
    addEyes(1.05, 0.51, 0.19, 0.068);
  } else if (cardId.includes('witch')) {
    // Riveted cast-iron cauldron + bubbling emerald potion + buckled floating witch hat
    const purpleMat = track(
      new THREE.MeshStandardMaterial({ color: '#5A3A6E', roughness: 0.65, bumpMap: stoneBump, bumpScale: 0.015 })
    );
    const potPts = [
      new THREE.Vector2(0.36, 0.18),
      new THREE.Vector2(0.58, 0.42),
      new THREE.Vector2(0.6, 0.78),
      new THREE.Vector2(0.48, 1.0),
      new THREE.Vector2(0.56, 1.06),
    ];
    const pot = new THREE.Mesh(track(new THREE.LatheGeometry(potPts, 20)), darkIron);
    const brewMat = track(
      new THREE.MeshStandardMaterial({ color: '#6ED455', emissive: '#2C6E22', emissiveIntensity: 0.7, roughness: 0.2 })
    );
    const brew = new THREE.Mesh(track(new THREE.CylinderGeometry(0.47, 0.47, 0.06, 20)), brewMat);
    brew.position.y = 1.0;
    // Animated rising potion bubbles
    for (let i = 0; i < 4; i++) {
      const bub = new THREE.Mesh(track(new THREE.SphereGeometry(0.075 - i * 0.01, 10, 10)), brewMat);
      bub.position.set((i - 1.5) * 0.16, 1.08 + (i % 2) * 0.08, (i % 2 === 0 ? 1 : -1) * 0.12);
      bobParts.push({ obj: bub, baseY: bub.position.y, phase: i * 1.3 });
      group.add(bub);
    }
    // Floating crooked hat
    const hatGroup = new THREE.Group();
    hatGroup.position.y = 1.38;
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.68, 0.72, 0.055, 24)), purpleMat);
    const band = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.4, 0.1, 20)), goldMat);
    band.position.y = 0.07;
    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.38, 0.78, 18)), purpleMat);
    cone.position.y = 0.46;
    cone.rotation.z = 0.16;
    hatGroup.add(brim, band, cone);
    bobParts.push({ obj: hatGroup, baseY: 1.38, phase: 0.6 });
    group.add(pot, brew, hatGroup);
    addEyes(0.68, 0.56, 0.22);
  } else if (cardId.includes('sirentini') || cardId.includes('prosecco') || cardId.includes('cider') || cardId.includes('mojito')) {
    // Sculpted crystal martini chalice via LatheGeometry + glowing liquid + olive skewer + fins
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#6BB8CF',
        roughness: 0.12,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88,
        clearcoat: 1.0,
      })
    );
    const cupPts = [
      new THREE.Vector2(0.42, 0.16),
      new THREE.Vector2(0.09, 0.24),
      new THREE.Vector2(0.075, 0.72),
      new THREE.Vector2(0.18, 0.86),
      new THREE.Vector2(0.68, 1.48),
      new THREE.Vector2(0.63, 1.5),
    ];
    const chalice = new THREE.Mesh(track(new THREE.LatheGeometry(cupPts, 24)), glassMat);
    const liquid = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.55, 0.12, 0.44, 20)),
      track(new THREE.MeshStandardMaterial({ color: '#47A8A1', emissive: '#1D5955', emissiveIntensity: 0.5 }))
    );
    liquid.position.y = 1.18;
    const olive = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.17, 14, 14)),
      track(new THREE.MeshStandardMaterial({ color: '#588246', roughness: 0.45 }))
    );
    olive.position.set(0.16, 1.52, 0.08);
    const skewer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8)), goldMat);
    skewer.position.set(0.24, 1.54, 0.08);
    skewer.rotation.z = -0.45;
    // Mermaid fins
    const finGeo = track(new THREE.ConeGeometry(0.24, 0.55, 5));
    const finL = new THREE.Mesh(finGeo, goldMat);
    finL.position.set(-0.56, 1.18, -0.08);
    finL.rotation.z = 1.15;
    const finR = new THREE.Mesh(finGeo, goldMat);
    finR.position.set(0.56, 1.18, -0.08);
    finR.rotation.z = -1.15;
    wingL = finL;
    wingR = finR;
    group.add(chalice, liquid, olive, skewer, finL, finR);
    addEyes(1.22, 0.46, 0.18);
  } else if (
    cardId.includes('demonhatten') ||
    cardId.includes('dracolada') ||
    cardId.includes('vampire') ||
    cardId.includes('imp') ||
    cardId.includes('espressauron') ||
    cardId.includes('manticore')
  ) {
    // Sculpted horned fiend / dragon with layered bat wings, spiked collar & crest
    const body = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.56, 1)), crimsonMat);
    body.position.y = 0.82;
    body.scale.set(1.05, 1.12, 0.95);
    const snout = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.28, 0.42)), crimsonMat);
    snout.position.set(0, 0.74, 0.42);
    const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.52, 0.075, 10, 20)), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.44;
    // Curved double-segment horns
    for (const dir of [-1, 1]) {
      const h1 = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.48, 10)), darkIron);
      h1.position.set(dir * 0.36, 1.38, 0.04);
      h1.rotation.z = -dir * 0.5;
      const h2 = new THREE.Mesh(track(new THREE.ConeGeometry(0.08, 0.42, 10)), darkIron);
      h2.position.set(dir * 0.56, 1.7, 0.08);
      h2.rotation.z = -dir * 0.18;
      group.add(h1, h2);
    }
    // Layered articulated bat wings
    const buildBatWing = (dir: number) => {
      const wg = new THREE.Group();
      wg.position.set(dir * 0.48, 0.98, -0.18);
      const strut = new THREE.Mesh(track(new THREE.BoxGeometry(0.82, 0.08, 0.08)), darkIron);
      strut.position.set(dir * 0.38, 0.22, 0);
      strut.rotation.z = dir * 0.35;
      const web1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.48, 0.04)), crimsonMat);
      web1.position.set(dir * 0.38, -0.02, -0.02);
      web1.rotation.z = dir * 0.24;
      wg.add(strut, web1);
      return wg;
    };
    wingL = buildBatWing(-1);
    wingR = buildBatWing(1);
    group.add(body, snout, collar, wingL, wingR);
    addEyes(0.96, 0.54, 0.2);
  } else if (
    cardId.includes('champangel') ||
    cardId.includes('banshee') ||
    cardId.includes('harpy') ||
    cardId.includes('specter') ||
    cardId.includes('pixie')
  ) {
    // Winged celestial / spectral creature with tiered feather wings & rotating double halo
    const bodyMat = track(
      new THREE.MeshStandardMaterial({
        color: isBoss ? '#E7C56D' : '#8570A3',
        roughness: 0.32,
        metalness: isBoss ? 0.55 : 0.15,
      })
    );
    const featherMat = track(
      new THREE.MeshStandardMaterial({ color: '#F5ECDA', roughness: 0.45 })
    );
    const robePts = [
      new THREE.Vector2(0.54, 0.18),
      new THREE.Vector2(0.42, 0.62),
      new THREE.Vector2(0.28, 1.18),
    ];
    const robe = new THREE.Mesh(track(new THREE.LatheGeometry(robePts, 20)), bodyMat);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.3, 18, 14)), bodyMat);
    head.position.y = 1.42;
    const halo = new THREE.Mesh(track(new THREE.TorusGeometry(0.35, 0.04, 10, 28)), goldMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.84;
    spinParts.push(halo);

    const buildFeatherWing = (dir: number) => {
      const wg = new THREE.Group();
      wg.position.set(dir * 0.32, 1.08, -0.18);
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.72 - i * 0.12, 0.16, 0.045)),
          featherMat
        );
        blade.position.set(dir * (0.36 - i * 0.04), 0.18 - i * 0.18, -i * 0.02);
        blade.rotation.z = dir * (0.35 - i * 0.14);
        wg.add(blade);
      }
      return wg;
    };
    wingL = buildFeatherWing(-1);
    wingR = buildFeatherWing(1);
    group.add(robe, head, halo, wingL, wingR);
    addEyes(1.42, 0.27, 0.12, 0.06);
  } else if (
    cardId.includes('barrel') ||
    cardId.includes('golem') ||
    cardId.includes('birra') ||
    cardId.includes('orc') ||
    cardId.includes('troll') ||
    cardId.includes('minotaur')
  ) {
    // Sculpted bulging oak barrel mimic / horned tavern bruiser with iron hoops & gaping teeth
    const oakMat = track(
      new THREE.MeshStandardMaterial({
        color: '#7B4C2A',
        roughness: 0.78,
        bumpMap: woodBump,
        bumpScale: 0.03,
      })
    );
    const barrelPts = [
      new THREE.Vector2(0.46, 0.16),
      new THREE.Vector2(0.6, 0.56),
      new THREE.Vector2(0.6, 0.96),
      new THREE.Vector2(0.48, 1.24),
    ];
    const barrel = new THREE.Mesh(track(new THREE.LatheGeometry(barrelPts, 18)), oakMat);
    for (const hy of [0.38, 0.76, 1.1]) {
      const hoop = new THREE.Mesh(track(new THREE.TorusGeometry(0.58, 0.042, 8, 24)), darkIron);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy;
      group.add(hoop);
    }
    // Gaping lid + sharp teeth
    const lid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.49, 0.49, 0.08, 18)), oakMat);
    lid.position.set(0, 1.38, -0.18);
    lid.rotation.x = -0.45;
    const toothMat = track(new THREE.MeshStandardMaterial({ color: '#F5EDD9', roughness: 0.4 }));
    for (let i = -2; i <= 2; i++) {
      const tooth = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 0.16, 6)), toothMat);
      tooth.position.set(i * 0.15, 1.26, 0.36);
      group.add(tooth);
    }
    // Viking horns
    for (const dir of [-1, 1]) {
      const horn = new THREE.Mesh(track(new THREE.ConeGeometry(0.11, 0.44, 10)), toothMat);
      horn.position.set(dir * 0.62, 1.24, 0);
      horn.rotation.z = -dir * 0.68;
      group.add(horn);
    }
    group.add(barrel, lid);
    addEyes(0.86, 0.58, 0.22);
  } else if (cardId.includes('kraken') || cardId.includes('hydra') || cardId.includes('serpent')) {
    // Ridged kraken / multi-tentacle beast gripping stone base
    const seaMat = track(
      new THREE.MeshStandardMaterial({
        color: '#2B5B73',
        roughness: 0.44,
        bumpMap: stoneBump,
        bumpScale: 0.02,
      })
    );
    const dome = new THREE.Mesh(track(new THREE.SphereGeometry(0.56, 20, 16)), seaMat);
    dome.scale.set(1, 1.32, 0.96);
    dome.position.y = 1.04;
    const crest = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.45, 8)), goldMat);
    crest.position.set(0, 1.72, -0.06);
    group.add(dome, crest);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const tentGroup = new THREE.Group();
      const seg1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 10)), seaMat);
      seg1.position.set(Math.cos(ang) * 0.48, 0.42, Math.sin(ang) * 0.48);
      seg1.rotation.z = -Math.cos(ang) * 0.5;
      seg1.rotation.x = Math.sin(ang) * 0.5;
      const tip = new THREE.Mesh(track(new THREE.ConeGeometry(0.09, 0.36, 8)), seaMat);
      tip.position.set(Math.cos(ang) * 0.72, 0.24, Math.sin(ang) * 0.72);
      tip.rotation.z = Math.cos(ang) * 0.4;
      tentGroup.add(seg1, tip);
      bobParts.push({ obj: tentGroup, baseY: 0, phase: i * 0.8 });
      group.add(tentGroup);
    }
    addEyes(1.02, 0.5, 0.22);
  } else {
    // Detailed tavern goblin / gremlin / bottle fiend with vest, ears, brass ring & dagger
    const skinMat = track(
      new THREE.MeshStandardMaterial({
        color: isBoss ? '#A85224' : '#4E7344',
        roughness: 0.62,
        bumpMap: stoneBump,
        bumpScale: 0.015,
      })
    );
    const vestMat = track(
      new THREE.MeshStandardMaterial({ color: '#5A3A22', roughness: 0.78, bumpMap: woodBump, bumpScale: 0.02 })
    );
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.42, 0.68, 14)), vestMat);
    torso.position.y = 0.54;
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.38, 18, 16)), skinMat);
    head.position.y = 1.12;
    const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.09, 0.24, 8)), skinMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.06, 0.4);
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(track(new THREE.ConeGeometry(0.1, 0.46, 8)), skinMat);
      ear.position.set(dir * 0.48, 1.16, -0.02);
      ear.rotation.z = -dir * 1.28;
      group.add(ear);
    }
    const earRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.06, 0.016, 8, 14)), goldMat);
    earRing.position.set(0.56, 1.06, 0);
    const dagger = new THREE.Mesh(track(new THREE.ConeGeometry(0.06, 0.36, 4)), darkIron);
    dagger.position.set(0.5, 0.78, 0.25);
    dagger.rotation.z = -0.35;
    group.add(torso, head, nose, earRing, dagger);
    addEyes(1.16, 0.34, 0.16);
  }

  if (isWounded) {
    const slash = new THREE.Mesh(track(new THREE.BoxGeometry(0.98, 0.07, 0.07)), crimsonMat);
    slash.position.set(0, 0.92, 0.68);
    slash.rotation.z = -0.65;
    group.add(slash);
  }

  if (isBoss) {
    group.scale.setScalar(1.2);
  }

  return { group, wingL, wingR, spinParts, bobParts, disposables };
}

interface Creature3DProps {
  cardId: string;
  isBoss: boolean;
  isWounded: boolean;
  isLastHp: boolean;
  skipAnimations?: boolean;
  className?: string;
}

export function Creature3D({
  cardId,
  isBoss,
  isWounded,
  isLastHp,
  skipAnimations = false,
  className = 'w-full h-full',
}: Creature3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback2D, setFallback2D] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = getSharedRenderer();
    if (!canvas || !renderer) {
      setFallback2D(true);
      return;
    }

    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) {
      setFallback2D(true);
      return;
    }

    const scene = new THREE.Scene();
    // Elevated 3/4 JRPG isometric camera looking from lower-right toward upper-left monsters
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 20);
    camera.position.set(-0.45, 1.92, 3.85);
    camera.lookAt(0, 0.92, 0);

    // Rich 3-point dramatic dungeon lighting
    scene.add(new THREE.HemisphereLight('#FCEFD4', '#1F140E', 0.9));
    const key = new THREE.DirectionalLight('#FFE0A6', 1.55);
    key.position.set(2.6, 4.2, 3.4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(isBoss ? '#FF7557' : '#7CB5DB', 0.95);
    rim.position.set(-2.6, 2.6, -2.6);
    scene.add(rim);
    const groundFill = new THREE.PointLight('#E6933C', 0.65, 6);
    groundFill.position.set(0.8, 0.4, 2.0);
    scene.add(groundFill);

    const built = buildCreatureMesh(cardId, isBoss, isWounded);
    // Face diagonally down-right toward the party formation
    built.group.rotation.y = 0.48;
    scene.add(built.group);

    const reducedMotion =
      skipAnimations || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let phase = (cardId.charCodeAt(cardId.length - 1) || 0) * 0.4;
    let lastDraw = 0;

    const renderFrame = (time: number) => {
      rafId = requestAnimationFrame(renderFrame);
      if (document.hidden) return;
      if (time - lastDraw < 33) return;
      lastDraw = time;

      phase += 0.045;
      if (!reducedMotion) {
        built.group.rotation.y = 0.48 + Math.sin(phase * 0.5) * 0.18;
        built.group.position.y = Math.sin(phase * 1.05) * 0.04;
        if (built.wingL && built.wingR) {
          built.wingL.rotation.y = Math.sin(phase * 2.2) * 0.25;
          built.wingR.rotation.y = -Math.sin(phase * 2.2) * 0.25;
        }
        for (const sp of built.spinParts) {
          sp.rotation.z += 0.025;
        }
        for (const bp of built.bobParts) {
          bp.obj.position.y = bp.baseY + Math.sin(phase * 2 + bp.phase) * 0.04;
        }
        built.group.position.x = isLastHp ? Math.sin(phase * 8.5) * 0.055 : 0;
      }

      renderer.render(scene, camera);
      ctx2d.clearRect(0, 0, canvas.width, canvas.height);
      ctx2d.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);
    };

    renderer.render(scene, camera);
    ctx2d.clearRect(0, 0, canvas.width, canvas.height);
    ctx2d.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);

    if (!reducedMotion) {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      built.disposables.forEach((d) => d.dispose());
    };
  }, [cardId, isBoss, isWounded, isLastHp, skipAnimations]);

  if (fallback2D) {
    return (
      <div className="w-[80%] h-[80%] rounded-full surface-pergamino p-2 flex items-center justify-center">
        <WoodcutArt cardId={cardId} type={isBoss ? 'boss' : 'monster'} className="w-full h-full" />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={240}
      className={`${className} pointer-events-none`}
    />
  );
}
