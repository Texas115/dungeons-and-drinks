import * as THREE from 'three';
import type { SceneTheme } from '@dnd/shared';
import {
  createBattlePitFloorTexture,
  createRustMetalTexture,
  createTableWoodTexture,
  createTavernFloorTexture,
  createTavernWallTexture,
} from './ps1Textures.js';

export const TABLE_TOP_Y = 0.0;

export interface CellarEnvironmentHandle {
  group: THREE.Group;
  lampPivot: THREE.Group;
  mainSpot: THREE.SpotLight;
  ambientLight: THREE.HemisphereLight;
  pitLight: THREE.PointLight;
  targetSpot: THREE.SpotLight;
  targetSpotTarget: THREE.Object3D;
  dustPoints: THREE.Points;
  update: (timeSec: number, bossPresent: boolean, clarityMode: boolean) => number;
  setTargetSpotlight: (worldPos: THREE.Vector3 | null, isSelected: boolean) => void;
  dispose: () => void;
}

export function buildCellarEnvironment(
  scene: THREE.Scene,
  theme: SceneTheme
): CellarEnvironmentHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Moody dimly-lit cantina atmosphere (still dark & cozy, but walls, bar & bartender are visible!)
  const bgColor = theme === 'cueva' ? 0x0c1116 : theme === 'bosque' ? 0x0c120d : 0x130d09;
  scene.background = new THREE.Color(bgColor);
  scene.fog = new THREE.FogExp2(bgColor, 0.062);

  // Textures — Warm Medieval Tavern (wooden floorboards + half-timbered plaster & oak wainscoting)
  const woodTex = track(createTableWoodTexture());
  const wallTex = track(createTavernWallTexture(theme));
  const floorTex = track(createTavernFloorTexture());
  const rustTex = track(createRustMetalTexture());

  // Fast MeshLambertMaterial on static tavern surfaces (3x faster GPU fragment shader than PBR!)
  const woodMat = track(
    new THREE.MeshLambertMaterial({
      map: woodTex,
      flatShading: true,
    })
  );
  const darkOakMat = track(
    new THREE.MeshLambertMaterial({
      color: 0x322014,
      flatShading: true,
    })
  );
  const wallMat = track(
    new THREE.MeshLambertMaterial({
      map: wallTex,
    })
  );
  const floorMat = track(
    new THREE.MeshLambertMaterial({
      map: floorTex,
    })
  );
  const rustMat = track(
    new THREE.MeshLambertMaterial({
      map: rustTex,
      flatShading: true,
    })
  );
  const darkPitMat = track(
    new THREE.MeshLambertMaterial({
      color: 0x0c0807,
    })
  );

  // 1. Spacious Medieval Tavern Interior (15.2m wide x 5.8m tall x 14.6m deep)
  const roomW = 15.2;
  const roomH = 5.8;
  const roomD = 14.6;
  const floorY = -1.35;
  const ceilY = floorY + roomH;

  // Wooden plank floor
  const floorMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = floorY;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Dark timber ceiling
  const ceilMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomD)), darkOakMat);
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.y = ceilY;
  group.add(ceilMesh);

  // 4 Half-Timbered Medieval Tavern Walls (plaster + oak wainscoting)
  const northWall = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomH)), wallMat);
  northWall.position.set(0, floorY + roomH / 2, -roomD / 2);
  northWall.receiveShadow = true;
  group.add(northWall);

  const southWall = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomH)), wallMat);
  southWall.rotation.y = Math.PI;
  southWall.position.set(0, floorY + roomH / 2, roomD / 2);
  group.add(southWall);

  const westWall = new THREE.Mesh(track(new THREE.PlaneGeometry(roomD, roomH)), wallMat);
  westWall.rotation.y = Math.PI / 2;
  westWall.position.set(-roomW / 2, floorY + roomH / 2, 0);
  group.add(westWall);

  const eastWall = new THREE.Mesh(track(new THREE.PlaneGeometry(roomD, roomH)), wallMat);
  eastWall.rotation.y = -Math.PI / 2;
  eastWall.position.set(roomW / 2, floorY + roomH / 2, 0);
  group.add(eastWall);

  // Heavy Oak Support Pillars & Timber Ceiling Crossbeams
  const pillarGeo = track(new THREE.BoxGeometry(0.42, roomH, 0.42));
  const beamGeo = track(new THREE.BoxGeometry(roomW, 0.34, 0.38));
  for (const px of [-7.35, 7.35]) {
    for (const pz of [-6.9, -2.3, 2.3, 6.9]) {
      const pillar = new THREE.Mesh(pillarGeo, darkOakMat);
      pillar.position.set(px, floorY + roomH / 2, pz);
      group.add(pillar);
    }
  }
  for (const bz of [-4.6, 0, 4.6]) {
    const beam = new THREE.Mesh(beamGeo, darkOakMat);
    beam.position.set(0, ceilY - 0.18, bz);
    group.add(beam);
  }

  // Wall-mounted Wrought-Iron Torch Sconces along East/West/South walls
  const torchFlames: THREE.Mesh[] = [];
  const sconceBracketGeo = track(new THREE.BoxGeometry(0.08, 0.28, 0.18));
  const torchHandleGeo = track(new THREE.CylinderGeometry(0.035, 0.025, 0.38, 6));
  const torchFlameGeo = track(new THREE.ConeGeometry(0.068, 0.19, 5));
  const torchFlameMat = track(new THREE.MeshBasicMaterial({ color: 0xffa638 }));
  const torchSpots: Array<[number, number, number, number]> = [
    [-7.52, 2.1, -2.3, Math.PI / 2],
    [-7.52, 2.1, 2.3, Math.PI / 2],
    [7.52, 2.1, -2.3, -Math.PI / 2],
    [7.52, 2.1, 2.3, -Math.PI / 2],
    [-3.2, 2.1, 7.22, Math.PI],
    [3.2, 2.1, 7.22, Math.PI],
  ];
  for (const [tx, ty, tz, rotY] of torchSpots) {
    const sconce = new THREE.Group();
    sconce.position.set(tx, ty, tz);
    sconce.rotation.y = rotY;
    const bracket = new THREE.Mesh(sconceBracketGeo, rustMat);
    sconce.add(bracket);
    const handle = new THREE.Mesh(torchHandleGeo, woodMat);
    handle.position.set(0, 0.14, 0.14);
    handle.rotation.x = 0.32;
    sconce.add(handle);
    const fl = new THREE.Mesh(torchFlameGeo, torchFlameMat);
    fl.position.set(0, 0.36, 0.2);
    sconce.add(fl);
    torchFlames.push(fl);
    group.add(sconce);
  }

  // Shared Iron-Banded Wooden Barrel geometry (placed strictly in SOUTH/EAST corners — NEVER near the bar/bartender!)
  const barrelProfile = [
    new THREE.Vector2(0.0, -0.52),
    new THREE.Vector2(0.36, -0.52),
    new THREE.Vector2(0.45, -0.22),
    new THREE.Vector2(0.47, 0.0),
    new THREE.Vector2(0.45, 0.22),
    new THREE.Vector2(0.36, 0.52),
    new THREE.Vector2(0.0, 0.52),
  ];
  const barrelGeo = track(new THREE.LatheGeometry(barrelProfile, 12));
  const hoopGeo = track(new THREE.TorusGeometry(0.45, 0.022, 5, 14));
  hoopGeo.rotateX(Math.PI / 2);
  const spigotGeo = track(new THREE.CylinderGeometry(0.025, 0.02, 0.16, 6));
  spigotGeo.rotateX(Math.PI / 2);

  const cornerBarrels: Array<[number, number, number]> = [
    [-6.2, floorY + 0.52, 5.4],
    [-5.2, floorY + 0.52, 5.9],
    [-5.7, floorY + 1.56, 5.65],
    [6.1, floorY + 0.52, 5.2],
    [6.4, floorY + 0.52, 4.1],
    [6.2, floorY + 0.52, -0.6],
  ];
  for (const [bx, by, bz] of cornerBarrels) {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, by, bz);
    bGroup.rotation.y = Math.atan2(-bx, -bz);
    bGroup.add(new THREE.Mesh(barrelGeo, woodMat));
    for (const hy of [-0.34, 0, 0.34]) {
      const hoop = new THREE.Mesh(hoopGeo, rustMat);
      hoop.position.y = hy;
      hoop.scale.setScalar(hy === 0 ? 1.04 : 0.94);
      bGroup.add(hoop);
    }
    const spigot = new THREE.Mesh(spigotGeo, rustMat);
    spigot.position.set(0, -0.18, 0.48);
    bGroup.add(spigot);
    group.add(bGroup);
  }

  // FULL-WALL DECORATED MEDIEVAL TAVERN BAR (spanning almost the entire North Wall!)
  const barGroup = new THREE.Group();
  barGroup.position.set(0, floorY, -5.25);

  const barLen = 12.2;
  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc99a3e, roughness: 0.35, metalness: 0.78, flatShading: true })
  );
  const greenGlassMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2b5e32, roughness: 0.25, metalness: 0.2, flatShading: true })
  );
  const amberGlassMat = track(
    new THREE.MeshStandardMaterial({ color: 0x94521a, roughness: 0.25, metalness: 0.2, flatShading: true })
  );
  const rubyGlassMat = track(
    new THREE.MeshStandardMaterial({ color: 0x7d1c22, roughness: 0.25, metalness: 0.2, flatShading: true })
  );

  // Main carved oak counter body
  const counterBody = new THREE.Mesh(track(new THREE.BoxGeometry(barLen, 1.18, 0.78)), woodMat);
  counterBody.position.set(0, 0.59, 0);
  counterBody.receiveShadow = true;
  barGroup.add(counterBody);

  // Recessed decorative oak panels along the front of the bar
  const panelGeo = track(new THREE.BoxGeometry(1.18, 0.76, 0.05));
  for (let i = -4; i <= 4; i++) {
    const panel = new THREE.Mesh(panelGeo, darkOakMat);
    panel.position.set(i * 1.32, 0.62, 0.4);
    barGroup.add(panel);
  }

  // Polished thick oak countertop
  const counterTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(barLen + 0.28, 0.11, 0.98)),
    track(new THREE.MeshStandardMaterial({ color: 0x52341e, roughness: 0.58, flatShading: true }))
  );
  counterTop.position.set(0, 1.22, 0.05);
  counterTop.receiveShadow = true;
  barGroup.add(counterTop);

  // Brass footrail along the bottom front of the entire bar
  const footRail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, barLen - 0.4, 8)), brassMat);
  footRail.rotation.z = Math.PI / 2;
  footRail.position.set(0, 0.16, 0.54);
  barGroup.add(footRail);

  // 6 Wooden Bar Stools spaced cleanly along the bar front
  const stoolSeatGeo = track(new THREE.CylinderGeometry(0.22, 0.2, 0.06, 9));
  const stoolLegGeo = track(new THREE.CylinderGeometry(0.036, 0.044, 0.76, 6));
  for (const sx of [-4.6, -2.8, -1.0, 1.0, 2.8, 4.6]) {
    const sSeat = new THREE.Mesh(stoolSeatGeo, woodMat);
    sSeat.position.set(sx, 0.78, 0.92);
    barGroup.add(sSeat);
    const sLeg = new THREE.Mesh(stoolLegGeo, darkOakMat);
    sLeg.position.set(sx, 0.39, 0.92);
    barGroup.add(sLeg);
  }

  // Twin Brass Beer Tap Towers + Counter Candles + Stacked Mugs on the Bar Counter
  const tapPostGeo = track(new THREE.CylinderGeometry(0.055, 0.075, 0.4, 8));
  const tapSpoutGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 0.15, 6));
  tapSpoutGeo.rotateX(Math.PI / 2);
  for (const tx of [-3.2, 2.9]) {
    const post = new THREE.Mesh(tapPostGeo, brassMat);
    post.position.set(tx, 1.46, 0.05);
    barGroup.add(post);
    const spout = new THREE.Mesh(tapSpoutGeo, brassMat);
    spout.position.set(tx, 1.58, 0.14);
    barGroup.add(spout);
  }

  // Countertop glowing candle clusters & pewter mugs
  const cWaxMat = track(new THREE.MeshStandardMaterial({ color: 0xd9cca8, roughness: 0.9, flatShading: true }));
  const cFlameMat = track(new THREE.MeshBasicMaterial({ color: 0xffc14d }));
  const pewterMat = track(new THREE.MeshStandardMaterial({ color: 0x6b6a66, roughness: 0.45, metalness: 0.65, flatShading: true }));
  for (const cx of [-4.9, -1.7, 1.5, 4.8]) {
    const wax = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.038, 0.14, 6)), cWaxMat);
    wax.position.set(cx, 1.34, 0.22);
    barGroup.add(wax);
    const fl = new THREE.Mesh(track(new THREE.ConeGeometry(0.032, 0.09, 5)), cFlameMat);
    fl.position.set(cx, 1.45, 0.22);
    barGroup.add(fl);
    torchFlames.push(fl);
  }
  for (const mx of [-4.2, -3.95, 3.6, 3.85, 4.1]) {
    const mug = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.07, 0.15, 8)), pewterMat);
    mug.position.set(mx, 1.35, 0.16);
    barGroup.add(mug);
  }

  // Full-Width Back-Bar 3-Tier Bottle Shelves using InstancedMesh (3 draw calls total instead of 160!)
  const backZ = -1.75;
  const shelfPlankGeo = track(new THREE.BoxGeometry(11.6, 0.09, 0.46));
  const bottleGeo = track(new THREE.CylinderGeometry(0.024, 0.054, 0.34, 6));
  const glassMats = [greenGlassMat, amberGlassMat, rubyGlassMat];
  const bottleBuckets: Array<Array<[number, number, number]>> = [[], [], []];

  for (const sy of [1.45, 2.05, 2.65]) {
    const plank = new THREE.Mesh(shelfPlankGeo, darkOakMat);
    plank.position.set(0, sy, backZ);
    barGroup.add(plank);
    for (let b = -18; b <= 18; b++) {
      if (Math.abs(b) <= 2 && sy > 2.4) continue;
      if ((b * 7 + Math.round(sy * 10)) % 4 === 0) continue;
      const bucketIdx = Math.abs(b + Math.round(sy)) % 3;
      bottleBuckets[bucketIdx].push([b * 0.3, sy + 0.21, backZ + 0.04]);
    }
  }
  const dummy = new THREE.Object3D();
  bottleBuckets.forEach((coords, bi) => {
    const inst = new THREE.InstancedMesh(bottleGeo, glassMats[bi], coords.length);
    coords.forEach(([x, y, z], idx) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    barGroup.add(inst);
  });

  // Horizontal Oak Ale Kegs mounted neatly on cradles along the lower back-bar counter
  const backCounter = new THREE.Mesh(track(new THREE.BoxGeometry(11.8, 1.05, 0.65)), darkOakMat);
  backCounter.position.set(0, 0.525, backZ);
  barGroup.add(backCounter);
  for (const kx of [-4.4, -2.8, 2.8, 4.4]) {
    const keg = new THREE.Mesh(barrelGeo, woodMat);
    keg.scale.setScalar(0.68);
    keg.rotation.x = Math.PI / 2;
    keg.position.set(kx, 1.38, backZ + 0.08);
    barGroup.add(keg);
    const kSpigot = new THREE.Mesh(spigotGeo, brassMat);
    kSpigot.position.set(kx, 1.24, backZ + 0.45);
    barGroup.add(kSpigot);
  }

  // Medieval Heraldic Shield & Crossed Swords mounted high on the North Wall above the bar!
  const shield = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.44, 0.24, 0.08, 6)),
    track(new THREE.MeshStandardMaterial({ color: 0x6e1f1a, roughness: 0.6, flatShading: true }))
  );
  shield.rotation.x = Math.PI / 2;
  shield.position.set(0, 3.45, backZ - 0.18);
  barGroup.add(shield);
  for (const dir of [-1, 1]) {
    const sword = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 1.35, 0.03)), pewterMat);
    sword.position.set(0, 3.45, backZ - 0.22);
    sword.rotation.z = dir * 0.68;
    barGroup.add(sword);
  }

  // ANIMATED BARTENDER ("El Cantinero") standing CLEARLY & UNOBSTRUCTED at the left-center of the long bar!
  const bartender = new THREE.Group();
  bartender.position.set(-2.35, 0.96, -0.78);

  const shirtMat = track(new THREE.MeshStandardMaterial({ color: 0xd6cab0, roughness: 0.88, flatShading: true }));
  const apronMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.92, flatShading: true }));
  const bSkinMat = track(new THREE.MeshStandardMaterial({ color: 0xcfa480, roughness: 0.82, flatShading: true }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.95, flatShading: true }));

  const bTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.29, 0.76, 9)), shirtMat);
  bTorso.position.y = 0.38;
  bartender.add(bTorso);
  const bApron = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.58, 0.06)), apronMat);
  bApron.position.set(0, 0.3, 0.24);
  bartender.add(bApron);

  const bHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), bSkinMat);
  bHead.position.set(0, 0.92, 0);
  bartender.add(bHead);
  const bCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.2, 0.09, 9)), apronMat);
  bCap.position.set(0, 1.07, 0);
  bartender.add(bCap);
  const bStache = new THREE.Mesh(track(new THREE.BoxGeometry(0.17, 0.048, 0.06)), hairMat);
  bStache.position.set(0, 0.86, 0.17);
  bartender.add(bStache);

  // Left arm holding the beer mug UP clearly above the bar counter
  const bLeftArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.052, 0.4, 7)), shirtMat);
  bLeftArm.position.set(-0.26, 0.56, 0.24);
  bLeftArm.rotation.x = -1.1;
  bLeftArm.rotation.z = 0.25;
  bartender.add(bLeftArm);

  const polishMug = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.085, 0.072, 0.19, 9)),
    amberGlassMat
  );
  polishMug.position.set(-0.14, 0.58, 0.45);
  const mugRimFoam = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.08, 0.035, 8)), cWaxMat);
  mugRimFoam.position.y = 0.1;
  polishMug.add(mugRimFoam);
  bartender.add(polishMug);

  // Right arm holding white bar towel & actively polishing the mug in circles!
  const polishArmPivot = new THREE.Group();
  polishArmPivot.position.set(0.26, 0.62, 0.14);
  const bRightArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.052, 0.4, 7)), shirtMat);
  bRightArm.position.set(-0.12, -0.05, 0.2);
  bRightArm.rotation.x = -1.05;
  bRightArm.rotation.z = -0.35;
  polishArmPivot.add(bRightArm);
  const towel = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.14, 0.12, 0.09)),
    track(new THREE.MeshStandardMaterial({ color: 0xf0e8d4, roughness: 0.95, flatShading: true }))
  );
  towel.position.set(-0.34, -0.02, 0.36);
  polishArmPivot.add(towel);
  bartender.add(polishArmPivot);

  barGroup.add(bartender);

  // Warm Hanging Bar Lanterns illuminating the bartender & full-wall bar cleanly!
  const barLanternShadeGeo = track(new THREE.ConeGeometry(0.26, 0.18, 8, 1, true));
  const barLanternBulbGeo = track(new THREE.SphereGeometry(0.065, 6, 5));
  const barLanternBulbMat = track(new THREE.MeshBasicMaterial({ color: 0xffd58a }));
  for (const lx of [-3.4, -0.35, 3.2]) {
    const shade = new THREE.Mesh(barLanternShadeGeo, rustMat);
    shade.position.set(lx, 3.1, -0.2);
    barGroup.add(shade);
    const lBulb = new THREE.Mesh(barLanternBulbGeo, barLanternBulbMat);
    lBulb.position.set(lx, 3.02, -0.2);
    barGroup.add(lBulb);
  }
  // Single warm bar PointLight over the bartender & bar (trimmed from 5 extra lights for 60 FPS!)
  const barLightCenter = new THREE.PointLight(0xffb866, 11.5, 16.0, 1.25);
  barLightCenter.position.set(-1.6, 2.85, 0.2);
  barGroup.add(barLightCenter);

  group.add(barGroup);

  // 2. Heavy Round Worn Wooden Table + Distinct Stone Battle Pit (expands smoothly when Boss appears!)
  const tableArenaGroup = new THREE.Group();
  group.add(tableArenaGroup);

  const outerR = 2.48;
  const innerR = 0.96;
  const tableShape = new THREE.Shape();
  tableShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const pitHole = new THREE.Path();
  pitHole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  tableShape.holes.push(pitHole);

  const tableTopGeo = track(
    new THREE.ExtrudeGeometry(tableShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 1,
      curveSegments: 24,
    })
  );
  // Normalize UVs across the whole round tabletop [0..1] so the 512x512 oak texture NEVER repeats!
  const uvAttr = tableTopGeo.attributes.uv;
  const posAttr = tableTopGeo.attributes.position;
  for (let i = 0; i < uvAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    uvAttr.setXY(i, (px + outerR) / (outerR * 2), (py + outerR) / (outerR * 2));
  }
  uvAttr.needsUpdate = true;

  tableTopGeo.rotateX(Math.PI / 2);
  const tableTop = new THREE.Mesh(tableTopGeo, woodMat);
  // Shift down by bevelThickness (0.025) so the exact top wood surface sits strictly at y = 0.0!
  tableTop.position.y = -0.025;
  tableTop.receiveShadow = true;
  tableTop.castShadow = true;
  tableArenaGroup.add(tableTop);

  // Heavy central table pedestal under the pit
  const pedestalGeo = track(new THREE.CylinderGeometry(1.15, 1.4, 1.35, 10));
  const pedestal = new THREE.Mesh(pedestalGeo, darkOakMat);
  pedestal.position.y = -0.82;
  tableArenaGroup.add(pedestal);

  // 3. DISTINCT STONE & IRON GLADIATORIAL BATTLE PIT ("FOSO DE BATALLA")
  const pitFloorTex = track(createBattlePitFloorTexture());
  const stoneArenaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b3d42,
      roughness: 0.95,
      metalness: 0.08,
      side: THREE.DoubleSide,
      flatShading: true,
    })
  );
  const pitFloorMat = track(
    new THREE.MeshStandardMaterial({
      map: pitFloorTex,
      roughness: 0.92,
      metalness: 0.05,
    })
  );

  // Stepped circular stone wall lining the battle arena pit
  const pitWallGeo = track(new THREE.CylinderGeometry(innerR, innerR * 0.9, 0.36, 20, 1, true));
  const pitWall = new THREE.Mesh(pitWallGeo, stoneArenaMat);
  pitWall.position.y = -0.18;
  tableArenaGroup.add(pitWall);

  // Inner carved stone ledge inside the pit
  const stoneLedgeGeo = track(new THREE.TorusGeometry(innerR * 0.92, 0.045, 5, 20));
  stoneLedgeGeo.rotateX(Math.PI / 2);
  const stoneLedge = new THREE.Mesh(stoneLedgeGeo, stoneArenaMat);
  stoneLedge.position.y = -0.18;
  tableArenaGroup.add(stoneLedge);

  // Slate flagstone battle arena floor with glowing carved rune circle
  const pitFloorGeo = track(new THREE.CircleGeometry(innerR * 0.92, 24));
  pitFloorGeo.rotateX(-Math.PI / 2);
  const pitFloor = new THREE.Mesh(pitFloorGeo, pitFloorMat);
  pitFloor.position.y = -0.32;
  pitFloor.receiveShadow = true;
  tableArenaGroup.add(pitFloor);

  // Forged iron battle-arena rim + spikes + 4 miniature glowing ember braziers around the pit!
  const rimGeo = track(new THREE.TorusGeometry(innerR + 0.035, 0.052, 7, 24));
  rimGeo.rotateX(Math.PI / 2);
  const pitRim = new THREE.Mesh(rimGeo, rustMat);
  pitRim.position.y = 0.025;
  pitRim.receiveShadow = true;
  tableArenaGroup.add(pitRim);

  const spikeGeo = track(new THREE.ConeGeometry(0.024, 0.085, 4));
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const spike = new THREE.Mesh(spikeGeo, rustMat);
    spike.position.set(Math.cos(ang) * (innerR + 0.035), 0.095, Math.sin(ang) * (innerR + 0.035));
    tableArenaGroup.add(spike);
  }

  const brazierBowlGeo = track(new THREE.CylinderGeometry(0.068, 0.038, 0.065, 6));
  const emberGeo = track(new THREE.OctahedronGeometry(0.042, 0));
  const emberMat = track(new THREE.MeshBasicMaterial({ color: 0xff6a24 }));
  for (let b = 0; b < 4; b++) {
    const ang = (b / 4) * Math.PI * 2 + Math.PI / 4;
    const bx = Math.cos(ang) * (innerR + 0.14);
    const bz = Math.sin(ang) * (innerR + 0.14);
    const bowl = new THREE.Mesh(brazierBowlGeo, rustMat);
    bowl.position.set(bx, 0.035, bz);
    tableArenaGroup.add(bowl);
    const ember = new THREE.Mesh(emberGeo, emberMat);
    ember.position.set(bx, 0.08, bz);
    tableArenaGroup.add(ember);
  }

  // 4. Single Hanging Overhead Cellar Lamp (Buckshot Roulette signature hard light cone)
  const lampPivot = new THREE.Group();
  lampPivot.position.set(0, 3.85, 0);

  const cordGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 1.35, 5));
  const cord = new THREE.Mesh(cordGeo, rustMat);
  cord.position.y = -0.675;
  lampPivot.add(cord);

  const shadeGeo = track(new THREE.ConeGeometry(0.42, 0.28, 10, 1, true));
  const shadeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b1917,
      roughness: 0.65,
      metalness: 0.6,
      side: THREE.DoubleSide,
      flatShading: true,
    })
  );
  const shade = new THREE.Mesh(shadeGeo, shadeMat);
  shade.position.y = -1.38;
  lampPivot.add(shade);

  const bulbGeo = track(new THREE.SphereGeometry(0.09, 6, 5));
  const bulbMat = track(
    new THREE.MeshBasicMaterial({
      color: theme === 'cueva' ? 0xdde8cc : 0xffd792,
    })
  );
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  bulb.position.y = -1.48;
  lampPivot.add(bulb);

  // Protective rusted wire cage around the hanging lamp bulb
  const cageRingGeo = track(new THREE.TorusGeometry(0.15, 0.012, 5, 10));
  cageRingGeo.rotateX(Math.PI / 2);
  const cageRing = new THREE.Mesh(cageRingGeo, rustMat);
  cageRing.position.y = -1.52;
  lampPivot.add(cageRing);
  const cageRibGeo = track(new THREE.TorusGeometry(0.15, 0.01, 4, 10, Math.PI));
  for (let r = 0; r < 3; r++) {
    const rib = new THREE.Mesh(cageRibGeo, rustMat);
    rib.position.y = -1.48;
    rib.rotation.x = Math.PI;
    rib.rotation.y = (r * Math.PI) / 3;
    lampPivot.add(rib);
  }

  // Subtle volumetric light cone mesh (additive, low opacity)
  const coneGeo = track(new THREE.ConeGeometry(2.35, 2.55, 14, 1, true));
  const coneMat = track(
    new THREE.MeshBasicMaterial({
      color: theme === 'cueva' ? 0x9bb8a8 : 0xe8ae5c,
      transparent: true,
      opacity: 0.048,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const lightCone = new THREE.Mesh(coneGeo, coneMat);
  lightCone.position.y = -2.75;
  lampPivot.add(lightCone);

  // Hard primary SpotLight inside the lamp (512x512 shadow map for fast 60 FPS on all browsers!)
  const mainSpot = new THREE.SpotLight(
    theme === 'cueva' ? 0xd9e8d2 : 0xffcb82,
    24.0,
    14,
    Math.PI * 0.46,
    0.42,
    1.2
  );
  mainSpot.position.set(0, -1.46, 0);
  mainSpot.target.position.set(0, -3.85, 0);
  mainSpot.castShadow = true;
  mainSpot.shadow.mapSize.set(512, 512);
  mainSpot.shadow.bias = -0.001;
  mainSpot.shadow.camera.near = 0.6;
  mainSpot.shadow.camera.far = 8.5;
  lampPivot.add(mainSpot);
  lampPivot.add(mainSpot.target);
  group.add(lampPivot);

  // Warm ambient hemisphere fill so the medieval tavern stays cozy & legible with minimal GPU cost
  const ambientLight = new THREE.HemisphereLight(
    theme === 'cueva' ? 0x6c8692 : 0xb8926a,
    0x2a1d14,
    1.28
  );
  group.add(ambientLight);

  // Subtle eerie under-glow inside the dungeon pit
  const pitLight = new THREE.PointLight(
    theme === 'bosque' ? 0x4f8a48 : theme === 'cueva' ? 0x4a7ea0 : 0xc44b24,
    2.4,
    3.2,
    1.8
  );
  pitLight.position.set(0, -0.15, 0);
  group.add(pitLight);

  // Focused target spotlight that tracks hovered/selected enemy in the pit
  const targetSpotTarget = new THREE.Object3D();
  targetSpotTarget.position.set(0, 0.1, 0);
  group.add(targetSpotTarget);

  const targetSpot = new THREE.SpotLight(0xffb84d, 0, 6.5, Math.PI * 0.13, 0.25, 1.3);
  targetSpot.position.set(0, 2.35, 0.4);
  targetSpot.target = targetSpotTarget;
  group.add(targetSpot);

  // 5. Floating Dust Motes caught inside the hanging lamp's cone
  const dustCount = 72;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * 1.9;
    dustPos[i * 3] = Math.cos(angle) * rad;
    dustPos[i * 3 + 1] = 0.15 + Math.random() * 2.1;
    dustPos[i * 3 + 2] = Math.sin(angle) * rad;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      color: 0xe6d4a8,
      size: 0.018,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  scene.add(group);

  let desiredSpotIntensity = 0;

  const setTargetSpotlight = (worldPos: THREE.Vector3 | null, isSelected: boolean) => {
    if (!worldPos) {
      desiredSpotIntensity = 0;
      return;
    }
    targetSpotTarget.position.copy(worldPos);
    targetSpot.color.setHex(isSelected ? 0xff4b3a : 0xffcf70);
    desiredSpotIntensity = isSelected ? 15.0 : 9.0;
  };

  const update = (timeSec: number, bossPresent: boolean, clarityMode: boolean): number => {
    // Subtle slow hanging lamp pendulum sway
    lampPivot.rotation.z = Math.sin(timeSec * 0.72) * 0.028;
    lampPivot.rotation.x = Math.cos(timeSec * 0.54) * 0.016;

    // Subtle electrical/gas lamp flicker (stronger when Boss is present)
    const microFlicker =
      1.0 +
      Math.sin(timeSec * 23.0) * 0.012 +
      Math.sin(timeSec * 57.0) * 0.008 +
      (bossPresent && Math.sin(timeSec * 7.3) > 0.92 ? -0.14 : 0);

    const clarityBoost = clarityMode ? 1.32 : 1.0;
    mainSpot.intensity = (bossPresent ? 23.0 : 27.0) * microFlicker * clarityBoost;
    ambientLight.intensity = clarityMode ? 1.48 : 1.08;
    pitLight.intensity = (bossPresent ? 4.2 : 2.3) + Math.sin(timeSec * 4.5) * 0.45;
    pitLight.color.setHex(bossPresent ? 0xc9261b : theme === 'cueva' ? 0x4a7ea0 : 0xc44b24);

    // Animate Bartender polishing the beer mug in smooth circles!
    polishArmPivot.rotation.z = Math.sin(timeSec * 4.8) * 0.24;
    polishArmPivot.rotation.x = Math.cos(timeSec * 4.8) * 0.16;
    polishMug.rotation.y = timeSec * 1.4;
    bartender.position.y = 0.92 + Math.sin(timeSec * 2.4) * 0.015;

    // Smooth target spotlight intensity
    targetSpot.intensity += (desiredSpotIntensity - targetSpot.intensity) * 0.22;

    // Smoothly expand the Table + Battle Pit when a Boss appears!
    const targetTableScale = bossPresent ? 1.24 : 1.0;
    tableArenaGroup.scale.x += (targetTableScale - tableArenaGroup.scale.x) * 0.08;
    tableArenaGroup.scale.z += (targetTableScale - tableArenaGroup.scale.z) * 0.08;

    // Flicker wall torches
    for (let i = 0; i < torchFlames.length; i++) {
      const f = torchFlames[i];
      const s = 0.86 + Math.sin(timeSec * 14 + i * 2.1) * 0.18;
      f.scale.set(1, s, 1);
    }

    // Drift dust motes upward slowly
    const arr = dustGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < dustCount; i++) {
      arr[i * 3 + 1] += 0.0022;
      arr[i * 3] += Math.sin(timeSec * 0.7 + i) * 0.0006;
      if (arr[i * 3 + 1] > 2.35) arr[i * 3 + 1] = 0.12;
    }
    dustGeo.attributes.position.needsUpdate = true;

    return microFlicker;
  };

  const dispose = () => {
    scene.remove(group);
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    lampPivot,
    mainSpot,
    ambientLight,
    pitLight,
    targetSpot,
    targetSpotTarget,
    dustPoints,
    update,
    setTargetSpotlight,
    dispose,
  };
}
