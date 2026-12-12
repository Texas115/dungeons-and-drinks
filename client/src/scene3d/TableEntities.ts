import * as THREE from 'three';
import {
  getEnemyById,
  getSpellById,
  type CharacterAppearance,
  type DungeonEnemy,
  type ProjectedGameState,
} from '@dnd/shared';
import { CHARACTER_PALETTES } from '../scene/AvatarSprite.js';
import type { PublicRoomSnapshot } from '../types/socket.js';
import {
  createCardBackTexture,
  createDefaultMaskTexture,
  createRustMetalTexture,
  createSeatPlaqueTexture,
  createSpellCard3DTexture,
  loadLofiFaceTexture,
} from './ps1Textures.js';

export type RaycastTarget =
  | { kind: 'enemy'; instanceId: string }
  | { kind: 'player'; playerId: string }
  | { kind: 'card'; handIndex: number }
  | { kind: 'bell' };

interface CreatureRig {
  instanceId: string;
  group: THREE.Group;
  bodyGroup: THREE.Group;
  worldCenter: THREE.Vector3;
  isBoss: boolean;
  isLastHp: boolean;
  isWounded: boolean;
  hitPhase: number;
  flames: THREE.Mesh[];
}

interface PlayerRig {
  playerId: string;
  isMe: boolean;
  seatAngle: number;
  seatPos: THREE.Vector3;
  headWorldPos: THREE.Vector3;
  group: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  rightArm: THREE.Object3D;
  mugMesh: THREE.Mesh;
  isTurn: boolean;
  isDrunk: boolean;
}

interface Card3DRig {
  handIndex: number;
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  selected: boolean;
  playable: boolean;
}

export interface TableEntitiesHandle {
  group: THREE.Group;
  syncState: (params: {
    gameState: ProjectedGameState;
    room: PublicRoomSnapshot;
    myPlayerId: string;
    selectedEnemyId: string | null;
    selectedHandIdx: number | null;
    disablePhotos: boolean;
    locallyHiddenPhotos: Record<string, boolean>;
    spellNames: Record<string, string>;
    enemyNames: Record<string, string>;
    playableHandIndices: Set<number>;
  }) => void;
  update: (
    timeSec: number,
    hoveredTarget: RaycastTarget | null,
    attackingPlayerId: string | null,
    bellBounce: number,
    cameraWorldPos: THREE.Vector3,
    cameraLookDir: THREE.Vector3
  ) => void;
  getMySeatAngle: () => number;
  getInteractables: () => THREE.Object3D[];
  getEnemyWorldPos: (instanceId: string) => THREE.Vector3 | null;
  getPlayerHeadWorldPos: (playerId: string) => THREE.Vector3 | null;
  getAllProjectedAnchors: (
    camera: THREE.Camera,
    width: number,
    height: number
  ) => {
    enemies: Array<{ instanceId: string; x: number; y: number; visible: boolean }>;
    players: Array<{ playerId: string; x: number; y: number; visible: boolean; isMe: boolean }>;
  };
  dispose: () => void;
}

const SKIN_HEX: Record<string, number> = {
  humano: 0xb89678,
  enano: 0xb08a6c,
  elfo: 0xc2a88c,
  mediano: 0xb49072,
  orco: 0x677854,
  tiefling: 0x8f524c,
};

interface CreatureVisualSpec {
  arch:
    | 'slime'
    | 'barrel'
    | 'siren'
    | 'undead'
    | 'kraken'
    | 'witch'
    | 'goblin'
    | 'fairy'
    | 'winged_imp'
    | 'cyclops'
    | 'serpent'
    | 'hydra'
    | 'shinobi'
    | 'vampire_lich'
    | 'manticore'
    | 'golem_troll'
    | 'minotaur'
    | 'boss_demon'
    | 'boss_angel'
    | 'boss_dragon'
    | 'boss_eye_lord';
  primary: number;
  secondary: number;
  emissive?: number;
  singleEye?: boolean;
}

const CREATURE_VISUAL_MAP: Record<string, CreatureVisualSpec> = {
  // 30 Monsters — every single one mapped explicitly!
  monster_sirentini: { arch: 'siren', primary: 0x3f8892, secondary: 0xd9cfa8, emissive: 0x103036 },
  monster_jelly_shot: { arch: 'slime', primary: 0xb5243c, secondary: 0xff6b84, emissive: 0x3b0812 },
  monster_slime_absenta: { arch: 'slime', primary: 0x389c42, secondary: 0x80f274, emissive: 0x123e16 },
  monster_daiquirombie: { arch: 'undead', primary: 0x6b7d5e, secondary: 0xc2b89b },
  monster_ghoula_libre: { arch: 'undead', primary: 0x4f3848, secondary: 0xb8a898, emissive: 0x1c0c18 },
  monster_skeleton_sommelier: { arch: 'undead', primary: 0xd4cab0, secondary: 0x701c22 },
  monster_witchsky: { arch: 'witch', primary: 0x462452, secondary: 0xd99034, emissive: 0x1e0e26 },
  monster_birra_barbara: { arch: 'minotaur', primary: 0x8c5c28, secondary: 0xd4b678 },
  monster_mezcal_minotaur: { arch: 'minotaur', primary: 0x613022, secondary: 0xc9bc9a },
  monster_goblin_tonic: { arch: 'goblin', primary: 0x4e7a36, secondary: 0x5ae052 },
  monster_gin_gremlin: { arch: 'goblin', primary: 0x3d6e66, secondary: 0x8ce8d8 },
  monster_lager_kobold: { arch: 'goblin', primary: 0x8c5a2c, secondary: 0xf0b84a },
  monster_mimic_barrel: { arch: 'barrel', primary: 0x633a1f, secondary: 0x9e3044 },
  monster_orc_bartender: { arch: 'golem_troll', primary: 0x4f6e3a, secondary: 0xc9b898 },
  monster_bourbon_golem: { arch: 'golem_troll', primary: 0x5c3c24, secondary: 0xd9822b, emissive: 0x261206 },
  monster_stout_troll: { arch: 'golem_troll', primary: 0x363330, secondary: 0x4c6b3a },
  monster_mojito_gargoyle: { arch: 'winged_imp', primary: 0x526158, secondary: 0x6cd47a },
  monster_ipa_imp: { arch: 'winged_imp', primary: 0x9e2a1e, secondary: 0xf0a83a, emissive: 0x2e0905 },
  monster_aperol_harpy: { arch: 'winged_imp', primary: 0xd45b24, secondary: 0xffc864, emissive: 0x2e1204 },
  monster_sangria_vampire: { arch: 'vampire_lich', primary: 0x6b1420, secondary: 0xd9cec0, emissive: 0x240509 },
  monster_vermouth_lich: { arch: 'vampire_lich', primary: 0x42244e, secondary: 0x70e07a, emissive: 0x180a20 },
  monster_tequila_banshee: { arch: 'vampire_lich', primary: 0x668e9c, secondary: 0xd9f2f7, emissive: 0x143038 },
  monster_limoncello_specter: { arch: 'vampire_lich', primary: 0xb8a832, secondary: 0xfff08a, emissive: 0x2e2808 },
  monster_cider_sprite: { arch: 'fairy', primary: 0xc48a34, secondary: 0xffe484, emissive: 0x2b1d08 },
  monster_prosecco_pixie: { arch: 'fairy', primary: 0xd4b672, secondary: 0xfff4c4, emissive: 0x302612 },
  monster_cognac_cyclops: { arch: 'cyclops', primary: 0x73442a, secondary: 0xffa62b, singleEye: true },
  monster_sangrita_serpent: { arch: 'serpent', primary: 0x9c221c, secondary: 0x4e8c34 },
  monster_pina_colada_hydra: { arch: 'hydra', primary: 0xc9a23a, secondary: 0x3e8c48 },
  monster_sake_shinobi: { arch: 'shinobi', primary: 0x232630, secondary: 0xb82c2c },
  monster_malbec_manticore: { arch: 'manticore', primary: 0x6e1f32, secondary: 0xc9964a },

  // 7 Bosses — each with its own towering silhouette & color theme!
  boss_demonhatten: { arch: 'boss_demon', primary: 0x6b1614, secondary: 0x260c0c, emissive: 0x2e0604 },
  boss_champangel: { arch: 'boss_angel', primary: 0xc9b884, secondary: 0xf2e8c8, emissive: 0x2e2612 },
  boss_kraken_rum: { arch: 'kraken', primary: 0x254d5c, secondary: 0x5ae0b8, emissive: 0x0c242c },
  boss_dracolada: { arch: 'boss_dragon', primary: 0x327846, secondary: 0xe6b83a, emissive: 0x102a14 },
  boss_negroni_necromancer: { arch: 'vampire_lich', primary: 0x5c1218, secondary: 0xff5a36, emissive: 0x2a0608 },
  boss_espressauron: { arch: 'boss_eye_lord', primary: 0x1e1816, secondary: 0xff6a1a, emissive: 0x381204, singleEye: true },
  boss_mojito_overlord: { arch: 'golem_troll', primary: 0x2b6e3e, secondary: 0x7cf292, emissive: 0x0e2e16 },
};

function getCreatureVisual(cardId: string, isBoss: boolean): CreatureVisualSpec {
  return (
    CREATURE_VISUAL_MAP[cardId] ?? {
      arch: isBoss ? 'boss_demon' : 'minotaur',
      primary: isBoss ? 0x631916 : 0x613524,
      secondary: 0xc7bca0,
    }
  );
}

function buildLowPolyCreature(
  slot: DungeonEnemy,
  isSelected: boolean,
  track: <T extends { dispose: () => void }>(item: T) => T
): CreatureRig {
  const def = getEnemyById(slot.cardId);
  const isBoss = def.type === 'boss';
  const remainingHp = Math.max(0, def.hp - slot.damage);
  const isWounded = slot.damage > 0 && remainingHp > 0;
  const isLastHp = remainingHp === 1;
  const visual = getCreatureVisual(slot.cardId, isBoss);
  const arch = visual.arch;

  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Bosses tower dramatically out of the expanded Battle Pit!
  const scale = isBoss ? 2.12 : 1.0;
  bodyGroup.scale.setScalar(scale);

  // Fast MeshLambertMaterial for 60 FPS even with 3 detailed sculpted creatures!
  const makeMat = (color: number, emissive = 0x000000, _roughness?: number) =>
    track(
      new THREE.MeshLambertMaterial({
        color: isWounded ? new THREE.Color(color).lerp(new THREE.Color(0x6e1814), 0.28) : color,
        emissive,
        emissiveIntensity: emissive ? 0.8 : 0,
        flatShading: true,
      })
    );

  const primaryMat = makeMat(visual.primary, visual.emissive ?? 0);
  const secondaryMat = makeMat(visual.secondary);
  const eyeMat = makeMat(0xffd066, isBoss || isLastHp ? 0xff2a1a : 0xd4942a);
  const darkMat = makeMat(0x1f1814);
  const boneMat = makeMat(0xc7bca0);
  const metalMat = makeMat(0x5c5752);
  const woodWeaponMat = makeMat(0x4a2e1a);

  // Helper to build organic curved horn/tentacle/tail via TubeGeometry
  const makeCurvedTube = (pts: THREE.Vector3[], r: number, mat: THREE.Material) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = track(new THREE.TubeGeometry(curve, 8, r, 6, false));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  };

  // Sculpted stone pedestal under every creature
  const plinth = new THREE.Mesh(
    track(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0),
          new THREE.Vector2(0.24, 0),
          new THREE.Vector2(0.22, 0.04),
          new THREE.Vector2(0.18, 0.07),
          new THREE.Vector2(0.0, 0.07),
        ],
        10
      )
    ),
    makeMat(0x2c2622, 0, 0.95)
  );
  bodyGroup.add(plinth);

  if (arch === 'slime') {
    const jellyMat = primaryMat;
    const bubbleMat = secondaryMat;
    const slimeProfile = [
      new THREE.Vector2(0.0, 0.06),
      new THREE.Vector2(0.27, 0.06),
      new THREE.Vector2(0.29, 0.16),
      new THREE.Vector2(0.24, 0.32),
      new THREE.Vector2(0.16, 0.44),
      new THREE.Vector2(0.06, 0.49),
      new THREE.Vector2(0.0, 0.5),
    ];
    const body = new THREE.Mesh(track(new THREE.LatheGeometry(slimeProfile, 10)), jellyMat);
    body.castShadow = true;
    bodyGroup.add(body);
    const cherry = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 7, 5)), makeMat(0xb81c1c, 0x3b0606));
    cherry.position.set(0.05, 0.19, 0.16);
    bodyGroup.add(cherry);
    for (const [bx, by, bz, br] of [
      [-0.14, 0.22, 0.12, 0.045],
      [0.13, 0.34, 0.06, 0.038],
      [-0.08, 0.42, -0.06, 0.05],
    ]) {
      const bub = new THREE.Mesh(track(new THREE.SphereGeometry(br, 6, 5)), bubbleMat);
      bub.position.set(bx, by, bz);
      bodyGroup.add(bub);
    }
  } else if (arch === 'fairy') {
    // Glowing Sprite / Pixie with translucent butterfly wings & sparkling halo
    const dress = new THREE.Mesh(track(new THREE.ConeGeometry(0.15, 0.34, 7)), primaryMat);
    dress.position.y = 0.28;
    bodyGroup.add(dress);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.095, 7, 6)), secondaryMat);
    head.position.y = 0.52;
    bodyGroup.add(head);
    const halo = new THREE.Mesh(track(new THREE.TorusGeometry(0.11, 0.015, 5, 10)), secondaryMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.66;
    bodyGroup.add(halo);
    const wingMat = track(
      new THREE.MeshBasicMaterial({ color: visual.secondary, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    for (const sx of [-1, 1]) {
      const topWing = new THREE.Mesh(track(new THREE.CircleGeometry(0.17, 6)), wingMat);
      topWing.position.set(sx * 0.2, 0.48, -0.08);
      topWing.rotation.y = -sx * 0.35;
      topWing.scale.set(1.25, 0.8, 1);
      bodyGroup.add(topWing);
      const botWing = new THREE.Mesh(track(new THREE.CircleGeometry(0.11, 6)), wingMat);
      botWing.position.set(sx * 0.15, 0.32, -0.08);
      botWing.rotation.y = -sx * 0.35;
      bodyGroup.add(botWing);
    }
  } else if (arch === 'winged_imp') {
    // Winged Imp / Harpy / Gargoyle with swept bat wings, horns & trident
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.1, 0.28, 7)), primaryMat);
    torso.position.y = 0.26;
    torso.castShadow = true;
    bodyGroup.add(torso);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.105, 7, 6)), primaryMat);
    head.position.y = 0.47;
    bodyGroup.add(head);
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.38, 4)), secondaryMat);
      wing.position.set(sx * 0.24, 0.42, -0.1);
      wing.rotation.z = -sx * 0.95;
      bodyGroup.add(wing);
      const horn = new THREE.Mesh(track(new THREE.ConeGeometry(0.025, 0.14, 4)), darkMat);
      horn.position.set(sx * 0.08, 0.58, 0.02);
      horn.rotation.z = -sx * 0.4;
      bodyGroup.add(horn);
    }
    const spear = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 5)), metalMat);
    spear.position.set(0.22, 0.36, 0.1);
    bodyGroup.add(spear);
  } else if (arch === 'cyclops') {
    // Hulking Cyclops with ONE giant glowing amber eye + heavy club
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.18, 0.38, 8)), primaryMat);
    torso.position.y = 0.28;
    torso.castShadow = true;
    bodyGroup.add(torso);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.15, 8, 7)), primaryMat);
    head.position.y = 0.56;
    bodyGroup.add(head);
    const giantEye = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 7, 6)), makeMat(0xffc94a, 0xff7b1c));
    giantEye.position.set(0, 0.58, 0.13);
    bodyGroup.add(giantEye);
    const pupil = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 6, 5)), darkMat);
    pupil.position.set(0, 0.58, 0.185);
    bodyGroup.add(pupil);
    const club = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.03, 0.46, 6)), woodWeaponMat);
    club.position.set(0.28, 0.34, 0.12);
    club.rotation.z = -0.3;
    bodyGroup.add(club);
  } else if (arch === 'serpent' || arch === 'hydra') {
    // Coiled Serpent (1 head) or Multi-Headed Hydra (3 heads!)
    const coil = new THREE.Mesh(track(new THREE.TorusGeometry(0.18, 0.065, 6, 12)), primaryMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 0.13;
    bodyGroup.add(coil);
    const heads = arch === 'hydra' ? [-0.18, 0, 0.18] : [0];
    for (const hx of heads) {
      bodyGroup.add(
        makeCurvedTube(
          [
            new THREE.Vector3(hx * 0.4, 0.14, -0.06),
            new THREE.Vector3(hx * 0.85, 0.36, -0.02),
            new THREE.Vector3(hx, 0.52, 0.1),
          ],
          0.048,
          primaryMat
        )
      );
      const snout = new THREE.Mesh(track(new THREE.ConeGeometry(0.065, 0.14, 5)), secondaryMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(hx, 0.52, 0.17);
      bodyGroup.add(snout);
    }
  } else if (arch === 'shinobi') {
    // Sleek Masked Ninja with headband tails & crossed katanas on back
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.13, 0.36, 7)), primaryMat);
    torso.position.y = 0.26;
    torso.castShadow = true;
    bodyGroup.add(torso);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 8, 7)), primaryMat);
    head.position.y = 0.52;
    bodyGroup.add(head);
    const headband = new THREE.Mesh(track(new THREE.TorusGeometry(0.11, 0.02, 5, 10)), secondaryMat);
    headband.rotation.x = Math.PI / 2;
    headband.position.y = 0.55;
    bodyGroup.add(headband);
    for (const dir of [-1, 1]) {
      const katana = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.56, 0.015)), metalMat);
      katana.position.set(0, 0.4, -0.14);
      katana.rotation.z = dir * 0.55;
      bodyGroup.add(katana);
    }
  } else if (arch === 'vampire_lich') {
    // Tall High-Collared Vampire / Lich / Banshee / Necromancer with glowing arcane orb
    const cloak = new THREE.Mesh(track(new THREE.ConeGeometry(0.21, 0.52, 7)), primaryMat);
    cloak.position.y = 0.32;
    cloak.castShadow = true;
    bodyGroup.add(cloak);
    const collar = new THREE.Mesh(track(new THREE.ConeGeometry(0.18, 0.18, 6, 1, true)), primaryMat);
    collar.rotation.x = Math.PI;
    collar.position.set(0, 0.56, -0.04);
    bodyGroup.add(collar);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.105, 8, 7)), secondaryMat);
    head.position.y = 0.62;
    bodyGroup.add(head);
    const orb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.068, 0)), makeMat(visual.secondary, visual.secondary));
    orb.position.set(0.22, 0.46, 0.14);
    bodyGroup.add(orb);
  } else if (arch === 'manticore') {
    // Winged Leonine Manticore with arched scorpion tail!
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.22, 0.34)), primaryMat);
    body.position.y = 0.24;
    body.castShadow = true;
    bodyGroup.add(body);
    const mane = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.14, 0)), secondaryMat);
    mane.position.set(0, 0.42, 0.14);
    bodyGroup.add(mane);
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(track(new THREE.ConeGeometry(0.13, 0.36, 4)), darkMat);
      wing.position.set(sx * 0.22, 0.38, 0);
      wing.rotation.z = -sx * 0.88;
      bodyGroup.add(wing);
    }
    // Arched scorpion stinger tail
    bodyGroup.add(
      makeCurvedTube(
        [
          new THREE.Vector3(0, 0.28, -0.16),
          new THREE.Vector3(0, 0.58, -0.22),
          new THREE.Vector3(0, 0.68, 0.04),
        ],
        0.032,
        primaryMat
      )
    );
  } else if (arch === 'golem_troll') {
    // Massive Rock Golem / Mossy Troll / Orc Bartender
    const body = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.24, 0)), primaryMat);
    body.position.y = 0.3;
    body.scale.set(1.15, 1.05, 0.92);
    body.castShadow = true;
    bodyGroup.add(body);
    const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.17, 0.16, 0.16)), primaryMat);
    head.position.set(0, 0.54, 0.05);
    bodyGroup.add(head);
    for (const sx of [-1, 1]) {
      const fist = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.11, 0)), secondaryMat);
      fist.position.set(sx * 0.29, 0.26, 0.1);
      bodyGroup.add(fist);
    }
  } else if (arch === 'boss_dragon') {
    // Giant Tropical Dragon Boss (Dracolada) with sweeping wings & horned snout
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.24, 0.44, 8)), primaryMat);
    torso.position.y = 0.3;
    torso.castShadow = true;
    bodyGroup.add(torso);
    const snout = new THREE.Mesh(track(new THREE.ConeGeometry(0.12, 0.32, 6)), primaryMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.62, 0.14);
    bodyGroup.add(snout);
    for (const sx of [-1, 1]) {
      bodyGroup.add(
        makeCurvedTube(
          [
            new THREE.Vector3(sx * 0.14, 0.44, -0.08),
            new THREE.Vector3(sx * 0.44, 0.76, -0.18),
            new THREE.Vector3(sx * 0.58, 0.42, -0.1),
          ],
          0.052,
          secondaryMat
        )
      );
    }
  } else if (arch === 'boss_eye_lord') {
    // Espressauron: Twin Obsidian Spire + Blazing Fiery Single Eye!
    const tower = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.24, 0.62, 7)), primaryMat);
    tower.position.y = 0.36;
    tower.castShadow = true;
    bodyGroup.add(tower);
    for (const sx of [-1, 1]) {
      const spire = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 0.32, 5)), primaryMat);
      spire.position.set(sx * 0.13, 0.78, 0);
      bodyGroup.add(spire);
    }
    const fieryEye = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 8, 7)), makeMat(0xff7b1c, 0xff4a0a));
    fieryEye.position.set(0, 0.74, 0.04);
    bodyGroup.add(fieryEye);
    const slit = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.16, 0.06)), darkMat);
    slit.position.set(0, 0.74, 0.13);
    bodyGroup.add(slit);
  } else if (arch === 'barrel') {
    const woodMat = makeMat(0x5c361e);
    const barrelProf = [
      new THREE.Vector2(0.0, 0.08),
      new THREE.Vector2(0.16, 0.08),
      new THREE.Vector2(0.22, 0.24),
      new THREE.Vector2(0.2, 0.39),
      new THREE.Vector2(0.0, 0.39),
    ];
    const barrel = new THREE.Mesh(track(new THREE.LatheGeometry(barrelProf, 12)), woodMat);
    barrel.castShadow = true;
    bodyGroup.add(barrel);
    // 2 iron hoops
    for (const hy of [0.15, 0.32]) {
      const hoop = new THREE.Mesh(track(new THREE.TorusGeometry(0.215, 0.016, 5, 14)), metalMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy;
      bodyGroup.add(hoop);
    }
    // Hinged jagged lid jaw + tongue
    const lid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 10)), woodMat);
    lid.position.set(0, 0.45, -0.05);
    lid.rotation.x = -0.45;
    bodyGroup.add(lid);
    bodyGroup.add(
      makeCurvedTube(
        [
          new THREE.Vector3(0, 0.36, 0.06),
          new THREE.Vector3(0.03, 0.37, 0.22),
          new THREE.Vector3(0.06, 0.29, 0.28),
        ],
        0.028,
        makeMat(0x9e3044, 0x26080d, 0.4)
      )
    );
    // Sharp fangs + clawed wooden arms
    for (let i = -3; i <= 3; i++) {
      const tooth = new THREE.Mesh(track(new THREE.ConeGeometry(0.018, 0.065, 4)), boneMat);
      tooth.position.set(i * 0.042, 0.41, 0.15 - Math.abs(i) * 0.012);
      tooth.rotation.x = Math.PI;
      bodyGroup.add(tooth);
    }
    for (const sx of [-1, 1]) {
      bodyGroup.add(
        makeCurvedTube(
          [
            new THREE.Vector3(sx * 0.2, 0.26, 0.0),
            new THREE.Vector3(sx * 0.31, 0.22, 0.12),
            new THREE.Vector3(sx * 0.28, 0.14, 0.22),
          ],
          0.032,
          woodMat
        )
      );
    }
  } else if (arch === 'siren') {
    const mistMat = makeMat(0x427c84, 0x102d32, 0.4);
    const gownProf = [
      new THREE.Vector2(0.0, 0.06),
      new THREE.Vector2(0.24, 0.06),
      new THREE.Vector2(0.16, 0.24),
      new THREE.Vector2(0.11, 0.42),
      new THREE.Vector2(0.14, 0.5),
      new THREE.Vector2(0.06, 0.56),
    ];
    const cloak = new THREE.Mesh(track(new THREE.LatheGeometry(gownProf, 10)), mistMat);
    cloak.castShadow = true;
    bodyGroup.add(cloak);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.1, 8, 7)), boneMat);
    head.position.y = 0.62;
    bodyGroup.add(head);
    // Flowing spectral hair & raised goblet staff
    for (const sx of [-1, 1]) {
      bodyGroup.add(
        makeCurvedTube(
          [
            new THREE.Vector3(sx * 0.07, 0.65, -0.02),
            new THREE.Vector3(sx * 0.18, 0.56, -0.1),
            new THREE.Vector3(sx * 0.24, 0.42, -0.04),
          ],
          0.028,
          mistMat
        )
      );
    }
    const chalice = new THREE.Mesh(track(new THREE.ConeGeometry(0.08, 0.12, 8)), metalMat);
    chalice.rotation.x = Math.PI;
    chalice.position.set(0.2, 0.48, 0.12);
    bodyGroup.add(chalice);
  } else if (arch === 'undead') {
    const ribMat = makeMat(0x9e9580);
    const spine = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.05, 0.34, 6)), ribMat);
    spine.position.y = 0.25;
    bodyGroup.add(spine);
    // Individual curved ribs
    for (const ry of [0.22, 0.29, 0.36]) {
      const rib = new THREE.Mesh(track(new THREE.TorusGeometry(0.11, 0.016, 5, 10, Math.PI * 1.4)), boneMat);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.2;
      rib.position.y = ry;
      bodyGroup.add(rib);
    }
    // Sculpted skull + jaw
    const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.115, 8, 7)), boneMat);
    skull.position.y = 0.52;
    skull.scale.set(0.95, 1.05, 1.0);
    bodyGroup.add(skull);
    const jaw = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.05, 0.1)), boneMat);
    jaw.position.set(0, 0.43, 0.04);
    bodyGroup.add(jaw);
    // Rusty curved cutlass
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.32, 0.08)), metalMat);
    blade.position.set(0.23, 0.36, 0.12);
    blade.rotation.z = -0.35;
    bodyGroup.add(blade);
  } else if (arch === 'kraken') {
    const skinMat = makeMat(0x365062);
    const mantleProf = [
      new THREE.Vector2(0.0, 0.14),
      new THREE.Vector2(0.16, 0.18),
      new THREE.Vector2(0.21, 0.36),
      new THREE.Vector2(0.15, 0.54),
      new THREE.Vector2(0.0, 0.62),
    ];
    const mantle = new THREE.Mesh(track(new THREE.LatheGeometry(mantleProf, 10)), skinMat);
    mantle.castShadow = true;
    bodyGroup.add(mantle);
    // 6 curling organic tentacles
    for (let t = 0; t < 6; t++) {
      const ang = (t / 6) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      bodyGroup.add(
        makeCurvedTube(
          [
            new THREE.Vector3(ca * 0.12, 0.2, sa * 0.12),
            new THREE.Vector3(ca * 0.28, 0.14, sa * 0.28),
            new THREE.Vector3(ca * 0.34, 0.28, sa * 0.34),
          ],
          0.034,
          skinMat
        )
      );
    }
  } else if (arch === 'witch') {
    const robeMat = makeMat(0x3d2246);
    const robeProf = [
      new THREE.Vector2(0.0, 0.06),
      new THREE.Vector2(0.22, 0.06),
      new THREE.Vector2(0.17, 0.28),
      new THREE.Vector2(0.12, 0.46),
      new THREE.Vector2(0.05, 0.52),
    ];
    const robe = new THREE.Mesh(track(new THREE.LatheGeometry(robeProf, 10)), robeMat);
    robe.castShadow = true;
    bodyGroup.add(robe);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.1, 8, 7)), makeMat(0x788e64));
    head.position.y = 0.56;
    bodyGroup.add(head);
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.24, 0.025, 10)), darkMat);
    brim.position.y = 0.64;
    bodyGroup.add(brim);
    // Crooked witch hat tip
    bodyGroup.add(
      makeCurvedTube(
        [
          new THREE.Vector3(0, 0.64, 0),
          new THREE.Vector3(0.04, 0.78, -0.02),
          new THREE.Vector3(0.14, 0.86, -0.08),
        ],
        0.055,
        darkMat
      )
    );
    // Glowing potion staff
    const staff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.022, 0.58, 6)), woodWeaponMat);
    staff.position.set(0.22, 0.35, 0.08);
    bodyGroup.add(staff);
    const orb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.065, 0)), makeMat(0x52d65e, 0x24822c, 0.2));
    orb.position.set(0.22, 0.66, 0.08);
    bodyGroup.add(orb);
  } else if (arch === 'goblin') {
    const gobMat = makeMat(0x526e38);
    const tunicMat = makeMat(0x4a3220);
    const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.15, 0.24, 8)), tunicMat);
    torso.position.y = 0.2;
    torso.castShadow = true;
    bodyGroup.add(torso);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.115, 8, 7)), gobMat);
    head.position.y = 0.4;
    head.scale.set(1.1, 0.9, 1.0);
    bodyGroup.add(head);
    // Long curved goblin ears + hooked nose + glowing flask
    for (const sx of [-1, 1]) {
      bodyGroup.add(
        makeCurvedTube(
          [
            new THREE.Vector3(sx * 0.1, 0.41, 0),
            new THREE.Vector3(sx * 0.22, 0.45, -0.04),
            new THREE.Vector3(sx * 0.28, 0.41, -0.06),
          ],
          0.024,
          gobMat
        )
      );
    }
    const flask = new THREE.Mesh(track(new THREE.SphereGeometry(0.065, 7, 6)), makeMat(0x54d84c, 0x1d7018, 0.2));
    flask.position.set(0.2, 0.3, 0.14);
    bodyGroup.add(flask);
  } else if (arch === 'boss_demon' || arch === 'boss_angel') {
    const isAngel = arch === 'boss_angel';
    const bodyMat = makeMat(isAngel ? 0x9c8e70 : 0x631916, isAngel ? 0x241d0e : 0x280705);
    const armorMat = makeMat(isAngel ? 0xc9b57e : 0x2a2220, 0, 0.45);
    const torsoProf = [
      new THREE.Vector2(0.0, 0.08),
      new THREE.Vector2(0.14, 0.08),
      new THREE.Vector2(0.12, 0.26),
      new THREE.Vector2(0.22, 0.46),
      new THREE.Vector2(0.16, 0.56),
      new THREE.Vector2(0.0, 0.56),
    ];
    const torso = new THREE.Mesh(track(new THREE.LatheGeometry(torsoProf, 10)), bodyMat);
    torso.castShadow = true;
    bodyGroup.add(torso);
    // Armored pauldrons
    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 7, 6)), armorMat);
      pauldron.position.set(sx * 0.22, 0.48, 0);
      pauldron.scale.set(1.1, 0.75, 1.0);
      bodyGroup.add(pauldron);
    }
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 8, 7)), bodyMat);
    head.position.y = 0.64;
    bodyGroup.add(head);
    // Sculpted sweeping curved wings + curved ram horns
    for (const sx of [-1, 1]) {
      bodyGroup.add(
        makeCurvedTube(
          [
            new THREE.Vector3(sx * 0.12, 0.46, -0.1),
            new THREE.Vector3(sx * 0.38, 0.72, -0.18),
            new THREE.Vector3(sx * 0.52, 0.44, -0.14),
          ],
          0.048,
          makeMat(isAngel ? 0xd4c6a2 : 0x2a0e0e)
        )
      );
      bodyGroup.add(
        makeCurvedTube(
          [
            new THREE.Vector3(sx * 0.08, 0.72, 0.0),
            new THREE.Vector3(sx * 0.2, 0.84, -0.04),
            new THREE.Vector3(sx * 0.24, 0.94, 0.08),
          ],
          0.028,
          isAngel ? armorMat : darkMat
        )
      );
    }
  } else {
    // Minotaur / Armored Tavern Brute with muscular torso, pauldrons, curved horns & spiked club
    const bruteMat = makeMat(0x613524);
    const torsoProf = [
      new THREE.Vector2(0.0, 0.08),
      new THREE.Vector2(0.16, 0.08),
      new THREE.Vector2(0.14, 0.24),
      new THREE.Vector2(0.24, 0.42),
      new THREE.Vector2(0.18, 0.49),
      new THREE.Vector2(0.0, 0.49),
    ];
    const torso = new THREE.Mesh(track(new THREE.LatheGeometry(torsoProf, 10)), bruteMat);
    torso.castShadow = true;
    bodyGroup.add(torso);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 8, 7)), bruteMat);
    head.position.set(0, 0.55, 0.03);
    head.scale.set(1.0, 0.92, 1.15);
    bodyGroup.add(head);
    // Curved bull horns + armored shoulder + spiked wooden club
    for (const sx of [-1, 1]) {
      bodyGroup.add(
        makeCurvedTube(
          [
            new THREE.Vector3(sx * 0.09, 0.59, 0.02),
            new THREE.Vector3(sx * 0.21, 0.64, 0.06),
            new THREE.Vector3(sx * 0.22, 0.74, 0.12),
          ],
          0.026,
          boneMat
        )
      );
      const pauldron = new THREE.Mesh(track(new THREE.SphereGeometry(0.095, 7, 6)), metalMat);
      pauldron.position.set(sx * 0.22, 0.42, 0);
      bodyGroup.add(pauldron);
    }
    const club = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.026, 0.42, 7)), woodWeaponMat);
    club.position.set(0.28, 0.34, 0.14);
    club.rotation.z = -0.35;
    club.rotation.x = 0.25;
    bodyGroup.add(club);
  }

  // Glowing eyes facing forward (+Z) — skipped for single-eye Cyclops / Espressauron!
  if (!visual.singleEye) {
    const eyeY =
      arch === 'slime'
        ? 0.29
        : arch === 'goblin'
          ? 0.42
          : arch === 'boss_demon' || arch === 'boss_angel'
            ? 0.66
            : arch === 'siren' || arch === 'vampire_lich'
              ? 0.63
              : arch === 'witch'
                ? 0.57
                : 0.54;
    for (const sx of [-0.045, 0.045]) {
      const eye = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.026, 0.03)), eyeMat);
      eye.position.set(sx, eyeY, 0.13);
      bodyGroup.add(eye);
    }
  }

  // Base selection ring under creature
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: isSelected ? 0xe03a2a : isBoss ? 0xb58632 : 0x3b2d22,
      transparent: true,
      opacity: isSelected ? 0.85 : 0.45,
    })
  );
  const ring = new THREE.Mesh(track(new THREE.RingGeometry(0.19 * scale, 0.24 * scale, 12)), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  group.add(ring);

  // (Floating 3D candles removed to avoid overlapping rivals & nameplates; non-numeric HP hearts render cleanly on the creature nameplate!)
  const flames: THREE.Mesh[] = [];

  // (Enemy nameplates & HP hearts now render at native HD resolution glued at 60 FPS via direct DOM transform!)
  // Invisible generous raycast hitbox so clicking a creature is effortless
  const hitBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.46 * scale, 0.85 * scale, 0.46 * scale)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitBox.position.y = 0.42 * scale;
  hitBox.userData.raycastTarget = { kind: 'enemy', instanceId: slot.instanceId } satisfies RaycastTarget;
  group.add(hitBox);

  return {
    instanceId: slot.instanceId,
    group,
    bodyGroup,
    worldCenter: new THREE.Vector3(),
    isBoss,
    isLastHp,
    isWounded,
    hitPhase: 0,
    flames,
  };
}

function buildSeatedPlayer(params: {
  playerId: string;
  name: string;
  points: number;
  trophies: number;
  appearance: CharacterAppearance;
  facePhotoDataUrl: string | null;
  disablePhotos: boolean;
  isMe: boolean;
  isTurn: boolean;
  isDrunk: boolean;
  hasDrunkCard: boolean;
  drinkingMode: boolean;
  seatIndex: number;
  seatAngle: number;
  seatY: number;
  track: <T extends { dispose: () => void }>(item: T) => T;
}): PlayerRig {
  const {
    playerId,
    name,
    points,
    trophies,
    appearance,
    facePhotoDataUrl,
    disablePhotos,
    isMe,
    isTurn,
    isDrunk,
    hasDrunkCard,
    drinkingMode,
    seatIndex,
    seatAngle,
    seatY,
    track,
  } = params;

  const group = new THREE.Group();
  const torsoGroup = new THREE.Group();
  group.add(torsoGroup);

  // Body proportion scaling from customization!
  const bodyScaleX =
    appearance.body === 'orco' ? 1.18 : appearance.body === 'enano' ? 1.12 : appearance.body === 'elfo' ? 0.9 : appearance.body === 'mediano' ? 0.88 : 1.0;
  const bodyScaleY =
    appearance.body === 'enano' ? 0.86 : appearance.body === 'mediano' ? 0.84 : appearance.body === 'orco' ? 1.08 : appearance.body === 'elfo' ? 1.06 : 1.0;
  torsoGroup.scale.set(bodyScaleX, bodyScaleY, bodyScaleX);

  // Dwarf / Halfling Velvet Tavern Booster Cushion ("Almohadón para subir altura")!
  const cushionLift = appearance.seatCushion ? 0.28 : 0;
  if (appearance.seatCushion) {
    const cushionMat = track(
      new THREE.MeshLambertMaterial({ color: 0x8a1c22, flatShading: true })
    );
    const tasselMat = track(
      new THREE.MeshLambertMaterial({ color: 0xd9a83e, flatShading: true })
    );
    const cushion = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.34, 0.24, 10)), cushionMat);
    cushion.position.set(0, 0.08, -0.04);
    group.add(cushion);
    for (const [tx, tz] of [
      [-0.24, 0.16],
      [0.24, 0.16],
      [-0.24, -0.24],
      [0.24, -0.24],
    ]) {
      const tassel = new THREE.Mesh(track(new THREE.SphereGeometry(0.042, 6, 5)), tasselMat);
      tassel.position.set(tx, 0.02, tz);
      group.add(tassel);
    }
    torsoGroup.position.y = cushionLift;
  }

  const pal = CHARACTER_PALETTES[appearance.palette] ?? CHARACTER_PALETTES.carmesi;
  const primaryHex = new THREE.Color(pal.primary).multiplyScalar(0.82);
  const secondaryHex = new THREE.Color(pal.secondary).multiplyScalar(0.82);
  const trimHex = new THREE.Color(pal.trim);
  const skinColor = SKIN_HEX[appearance.body] ?? 0xb89678;

  // Stable non-snapped materials on player clothing so armor/apron/belt NEVER z-fight or glitch!
  const clothMat = track(
    new THREE.MeshStandardMaterial({
      color: primaryHex,
      roughness: 0.9,
      flatShading: true,
    })
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: secondaryHex,
      roughness: 0.85,
      flatShading: true,
    })
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: trimHex,
      roughness: 0.45,
      metalness: 0.55,
      flatShading: true,
    })
  );
  const metalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x72706c,
      roughness: 0.42,
      metalness: 0.68,
      flatShading: true,
    })
  );
  const woodPropMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4f321c,
      roughness: 0.85,
      flatShading: true,
    })
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: skinColor,
      roughness: 0.86,
      flatShading: true,
    })
  );

  // Wooden Slatted Tavern Chair behind every seated player
  const chairWoodMat = track(
    new THREE.MeshStandardMaterial({ color: 0x382416, roughness: 0.9, flatShading: true })
  );
  for (const cx of [-0.34, 0.34]) {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.04, 1.05, 6)), chairWoodMat);
    post.position.set(cx, 0.32, -0.36);
    group.add(post);
  }
  for (const cy of [0.32, 0.56, 0.78]) {
    const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.09, 0.04)), chairWoodMat);
    slat.position.set(0, cy, -0.36);
    group.add(slat);
  }

  // Sculpted Seated Torso (Lathe tunic + leather belt + class outfit details!)
  const torsoProf = [
    new THREE.Vector2(0.0, -0.08),
    new THREE.Vector2(0.28, -0.08),
    new THREE.Vector2(0.25, 0.22),
    new THREE.Vector2(0.31, 0.48),
    new THREE.Vector2(0.22, 0.58),
    new THREE.Vector2(0.0, 0.58),
  ];
  const torso = new THREE.Mesh(track(new THREE.LatheGeometry(torsoProf, 10)), clothMat);
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Outfit-specific visual details (cleanly offset outside torso so ZERO z-fighting occurs!)
  if (appearance.outfit === 'guerrero') {
    const breastplate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.28, 0.3, 10)), metalMat);
    breastplate.position.set(0, 0.35, 0.01);
    torsoGroup.add(breastplate);
  } else if (appearance.outfit === 'tabernero') {
    const apron = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.44, 0.04)), accentMat);
    apron.position.set(0, 0.24, 0.305);
    torsoGroup.add(apron);
  } else if (appearance.outfit === 'clerigo') {
    const stole = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.48, 0.04)), trimMat);
    stole.position.set(0, 0.28, 0.295);
    torsoGroup.add(stole);
  } else if (appearance.outfit === 'bardo' || appearance.outfit === 'mago') {
    const sash = new THREE.Mesh(track(new THREE.TorusGeometry(0.315, 0.032, 5, 12)), trimMat);
    sash.rotation.x = Math.PI / 2;
    sash.rotation.y = 0.45;
    sash.position.set(0, 0.36, 0.01);
    torsoGroup.add(sash);
  }

  // Leather belt cleanly outside waist (radius 0.285 > torso waist 0.25)
  const belt = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.285, 0.03, 5, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0x261810, roughness: 0.85, flatShading: true }))
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.14;
  torsoGroup.add(belt);

  // Rounded cloak mantle / armored pauldrons
  const padMat = appearance.outfit === 'guerrero' ? metalMat : accentMat;
  for (const sx of [-1, 1]) {
    const pad = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 8, 6)), padMat);
    pad.position.set(sx * 0.31, 0.49, 0);
    pad.scale.set(1.05, 0.78, 1.0);
    pad.castShadow = true;
    torsoGroup.add(pad);
  }

  // Left resting arm + CUSTOM HAND ACCESSORY (espada, baston, hacha, laud, jarra, daga)!
  const leftArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.065, 0.4, 7)), clothMat);
  leftArm.position.set(-0.34, 0.32, 0.12);
  leftArm.rotation.x = -0.55;
  torsoGroup.add(leftArm);

  if (appearance.handItem === 'espada') {
    const hilt = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.03, 0.04)), trimMat);
    hilt.position.set(-0.38, 0.44, 0.28);
    torsoGroup.add(hilt);
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.56, 0.02)), metalMat);
    blade.position.set(-0.38, 0.72, 0.28);
    torsoGroup.add(blade);
  } else if (appearance.handItem === 'baston') {
    const staff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.03, 0.88, 6)), woodPropMat);
    staff.position.set(-0.4, 0.54, 0.26);
    torsoGroup.add(staff);
    const orb = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.075, 0)),
      track(new THREE.MeshStandardMaterial({ color: 0x58c4e8, emissive: 0x1b6d8a, emissiveIntensity: 0.9, flatShading: true }))
    );
    orb.position.set(-0.4, 1.0, 0.26);
    torsoGroup.add(orb);
  } else if (appearance.handItem === 'libro') {
    const book = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.24, 0.06)), accentMat);
    book.position.set(-0.38, 0.44, 0.28);
    book.rotation.y = 0.35;
    torsoGroup.add(book);
    const pages = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.15, 0.21, 0.065)),
      track(new THREE.MeshStandardMaterial({ color: 0xe6dac0, roughness: 0.9, flatShading: true }))
    );
    pages.position.set(-0.37, 0.44, 0.28);
    pages.rotation.y = 0.35;
    torsoGroup.add(pages);
  } else if (appearance.handItem === 'jarra') {
    const handMug = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.075, 0.15, 8)), woodPropMat);
    handMug.position.set(-0.38, 0.46, 0.28);
    torsoGroup.add(handMug);
  } else if (appearance.handItem === 'laud') {
    const luteBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 8, 6)), woodPropMat);
    luteBody.position.set(-0.32, 0.36, 0.26);
    luteBody.scale.set(0.9, 1.15, 0.55);
    torsoGroup.add(luteBody);
    const luteNeck = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.38, 0.03)), woodPropMat);
    luteNeck.position.set(-0.38, 0.64, 0.24);
    luteNeck.rotation.z = 0.28;
    torsoGroup.add(luteNeck);
  } else if (appearance.handItem === 'daga') {
    const dagger = new THREE.Mesh(track(new THREE.ConeGeometry(0.035, 0.28, 4)), metalMat);
    dagger.position.set(-0.36, 0.48, 0.28);
    torsoGroup.add(dagger);
  }

  // Right articulated arm (lifts when playing card / slams table when attacking!)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.34, 0.46, 0.05);
  const rightArmMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.065, 0.42, 7)), clothMat);
  rightArmMesh.position.set(0, -0.16, 0.14);
  rightArmMesh.rotation.x = -0.68;
  rightArmPivot.add(rightArmMesh);
  torsoGroup.add(rightArmPivot);

  // ARTICULATED HEAD GROUP (turns to make eye contact when you look at this player!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.78, 0.02);
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.19, 10, 8)), skinMat);
  head.scale.set(0.95, 1.05, 0.92);
  head.castShadow = true;
  headGroup.add(head);

  // Elf pointy ears
  if (appearance.body === 'elfo') {
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(track(new THREE.ConeGeometry(0.035, 0.14, 4)), skinMat);
      ear.position.set(sx * 0.2, 0.02, 0);
      ear.rotation.z = -sx * 1.25;
      headGroup.add(ear);
    }
  }

  // Clearer face frame (+Z front of head) — crisp 160x160 uploaded photo OR burlap/bone mask
  const defaultMaskTex = track(createDefaultMaskTexture(seatIndex));
  const faceMat = track(
    new THREE.MeshStandardMaterial({
      map: defaultMaskTex,
      roughness: 0.72,
    })
  );
  const facePlane = new THREE.Mesh(track(new THREE.PlaneGeometry(0.31, 0.33)), faceMat);
  facePlane.position.set(0, 0.01, 0.185);
  headGroup.add(facePlane);

  if (facePhotoDataUrl && !disablePhotos) {
    loadLofiFaceTexture(facePhotoDataUrl, (clearTex) => {
      faceMat.map = clearTex;
      faceMat.needsUpdate = true;
    });
  }

  // ALL Headgear Customizations (attached to headGroup so they turn with the head!)
  if (appearance.extra === 'sombrero' || (appearance.extra === 'ninguno' && appearance.outfit === 'mago')) {
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.29, 0.04, 8)), accentMat);
    brim.position.set(0, 0.15, 0);
    headGroup.add(brim);
    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.18, 0.36, 7)), accentMat);
    cone.position.set(0, 0.34, -0.02);
    headGroup.add(cone);
  } else if (appearance.extra === 'corona') {
    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.16, 0.11, 7)), trimMat);
    crown.position.set(0, 0.18, 0);
    headGroup.add(crown);
  } else if (appearance.extra === 'barba') {
    const beard = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.14, 0.28, 6)),
      track(new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.95, flatShading: true }))
    );
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.18, 0.14);
    headGroup.add(beard);
  } else if (appearance.extra === 'trenza') {
    const braid = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.045, 0.03, 0.36, 6)),
      track(new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.9, flatShading: true }))
    );
    braid.position.set(0.16, -0.06, -0.06);
    braid.rotation.z = 0.22;
    headGroup.add(braid);
  } else if (appearance.extra === 'cuernos' || appearance.body === 'tiefling') {
    const hornMat = track(new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.85, flatShading: true }));
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(track(new THREE.ConeGeometry(0.038, 0.2, 5)), hornMat);
      horn.position.set(sx * 0.14, 0.18, 0);
      horn.rotation.z = -sx * 0.5;
      headGroup.add(horn);
    }
  } else if (appearance.outfit === 'picaro') {
    // Back cowl only so it never clips through the face photo!
    const hood = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 8, 7, Math.PI * 0.65, Math.PI * 1.7)), clothMat);
    hood.position.set(0, 0.03, -0.05);
    headGroup.add(hood);
  }

  // TABLETOP PERSONAL PROPS — positioned strictly at tableTopLocalY so NOTHING ever clips into the table!
  const tableTopLocalY = -seatY + 0.005;

  // 1. Heavy Carved Drinking Tankard with Handle & Ale Foam
  const mugMat = track(
    new THREE.MeshStandardMaterial({
      color: drinkingMode ? 0x8f4c24 : 0x4a3628,
      roughness: 0.75,
      metalness: 0.25,
      flatShading: true,
    })
  );
  const mugMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.082, 0.095, 0.18, 9)), mugMat);
  mugMesh.position.set(-0.42, tableTopLocalY + 0.09, 0.68);
  mugMesh.castShadow = true;
  const mugHandle = new THREE.Mesh(track(new THREE.TorusGeometry(0.052, 0.015, 5, 8, Math.PI)), mugMat);
  mugHandle.position.set(-0.082, 0.0, 0);
  mugHandle.rotation.z = Math.PI / 2;
  mugMesh.add(mugHandle);
  const foam = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.078, 0.078, 0.028, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xe6dac0, roughness: 0.95, flatShading: true }))
  );
  foam.position.y = 0.095;
  mugMesh.add(foam);
  group.add(mugMesh);

  // 2. High-Resolution Bolted Metal Bar Plaque with Name + 7-Segment Green LED Score
  if (!isMe) {
    const plaqueTex = track(createSeatPlaqueTexture(name, points, isTurn));
    const plaqueMat = track(
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.65,
      })
    );
    const plaque = new THREE.Mesh(track(new THREE.BoxGeometry(0.74, 0.25, 0.04)), plaqueMat);
    plaque.position.set(0, tableTopLocalY + 0.125, 0.72);
    plaque.rotation.x = -0.24;
    group.add(plaque);
  }

  // 3. Stacked Trophy Skulls (resting cleanly ON the table!)
  if (trophies > 0) {
    const skullMat = track(new THREE.MeshStandardMaterial({ color: 0xb8ab90, roughness: 0.85, flatShading: true }));
    const shown = Math.min(trophies, 6);
    for (let i = 0; i < shown; i++) {
      const skull = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.048, 0)), skullMat);
      skull.position.set(
        0.38 + (i % 3) * 0.085,
        tableTopLocalY + 0.045 + Math.floor(i / 3) * 0.08,
        0.62 + (i % 2) * 0.06
      );
      group.add(skull);
    }
  }

  // 4. Physical Drunk Card lying face-up cleanly ON the table!
  if (hasDrunkCard) {
    const drunkCardMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x5c6e3b,
        roughness: 0.9,
        flatShading: true,
      })
    );
    const dCard = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.012, 0.25)), drunkCardMat);
    dCard.position.set(0.42, tableTopLocalY + 0.008, 0.76);
    dCard.rotation.y = 0.18;
    group.add(dCard);
  }

  // Invisible click hitbox on rivals so clicking a rival looks at them
  if (!isMe) {
    const hitBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.85, 1.2, 0.65)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitBox.position.set(0, 0.55, 0.1);
    hitBox.userData.raycastTarget = { kind: 'player', playerId } satisfies RaycastTarget;
    group.add(hitBox);
  }

  return {
    playerId,
    isMe,
    seatAngle,
    seatPos: new THREE.Vector3(),
    headWorldPos: new THREE.Vector3(),
    group,
    torsoGroup,
    headGroup,
    rightArm: rightArmPivot,
    mugMesh,
    isTurn,
    isDrunk,
  };
}

export function createTableEntities(scene: THREE.Scene): TableEntitiesHandle {
  const group = new THREE.Group();
  scene.add(group);

  let dynamicDisposables: Array<{ dispose: () => void }> = [];
  const staticDisposables: Array<{ dispose: () => void }> = [];
  const trackStatic = <T extends { dispose: () => void }>(item: T): T => {
    staticDisposables.push(item);
    return item;
  };

  // Sub-groups that rebuild cleanly when state changes
  const creaturesLayer = new THREE.Group();
  const playersLayer = new THREE.Group();
  const cardsLayer = new THREE.Group();
  const decksLayer = new THREE.Group();
  group.add(creaturesLayer, playersLayer, cardsLayer, decksLayer);

  // Static physical props: Tavern Bell ("LISTO") + Active Turn Bone Die
  const rustTex = trackStatic(createRustMetalTexture());
  const bellGroup = new THREE.Group();
  bellGroup.position.set(0.92, 0.0, 1.62);
  const bellBase = new THREE.Mesh(
    trackStatic(new THREE.CylinderGeometry(0.13, 0.15, 0.04, 10)),
    trackStatic(new THREE.MeshStandardMaterial({ map: rustTex, roughness: 0.7, metalness: 0.5, flatShading: true }))
  );
  bellBase.position.y = 0.02;
  bellGroup.add(bellBase);
  const bellDomeMat = trackStatic(
    new THREE.MeshStandardMaterial({
      color: 0xb88b35,
      roughness: 0.35,
      metalness: 0.78,
      flatShading: true,
    })
  );
  const bellDome = new THREE.Mesh(
    trackStatic(new THREE.SphereGeometry(0.115, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    bellDomeMat
  );
  bellDome.position.y = 0.035;
  bellDome.castShadow = true;
  bellGroup.add(bellDome);
  const bellButton = new THREE.Mesh(
    trackStatic(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 8)),
    bellDomeMat
  );
  bellButton.position.y = 0.155;
  bellGroup.add(bellButton);
  const bellHit = new THREE.Mesh(
    trackStatic(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 8)),
    trackStatic(new THREE.MeshBasicMaterial({ visible: false }))
  );
  bellHit.position.y = 0.1;
  bellHit.userData.raycastTarget = { kind: 'bell' } satisfies RaycastTarget;
  bellGroup.add(bellHit);
  group.add(bellGroup);

  // Active Turn Bone Die
  const turnDie = new THREE.Mesh(
    trackStatic(new THREE.BoxGeometry(0.11, 0.11, 0.11)),
    trackStatic(new THREE.MeshStandardMaterial({ color: 0xd8cdb2, roughness: 0.75, flatShading: true }))
  );
  turnDie.castShadow = true;
  turnDie.position.set(0, 0.06, 1.45);
  group.add(turnDie);

  const monsterBackTex = trackStatic(createCardBackTexture('#6E1F1A'));
  const spellBackTex = trackStatic(createCardBackTexture('#1D3B54'));

  let creatureRigs: CreatureRig[] = [];
  let playerRigs: PlayerRig[] = [];
  let cardRigs: Card3DRig[] = [];
  let interactables: THREE.Object3D[] = [bellHit];
  let isSpellWindow = false;
  let mySeatAngle = 0;
  let lastSyncKey = '';

  const clearDynamic = () => {
    creaturesLayer.clear();
    playersLayer.clear();
    cardsLayer.clear();
    decksLayer.clear();
    dynamicDisposables.forEach((d) => d.dispose());
    dynamicDisposables = [];
    creatureRigs = [];
    playerRigs = [];
    cardRigs = [];
    interactables = [bellHit];
  };

  const syncState: TableEntitiesHandle['syncState'] = ({
    gameState,
    room,
    myPlayerId,
    selectedEnemyId,
    selectedHandIdx,
    disablePhotos,
    locallyHiddenPhotos,
    spellNames,
    enemyNames,
    playableHandIndices,
  }) => {
    isSpellWindow = gameState.phase === 'SPELL_WINDOW';

    // Build compact key so we only rebuild geometry when relevant table state changes
    const me = gameState.players.find((p) => p.id === myPlayerId);
    const myHand = me?.hand ?? [];
    const syncKey = JSON.stringify({
      phase: gameState.phase,
      activeIdx: gameState.activePlayerIndex,
      mCount: gameState.monsterDeckCount,
      sCount: gameState.spellDeckCount,
      dCount: gameState.spellDiscardCount,
      dungeon: gameState.dungeon.map((d) => `${d.instanceId}:${d.damage}:${d.protectedThisTurn}`),
      players: gameState.players.map((p) => `${p.id}:${p.currentPoints}:${p.defeatedEnemies.length}:${p.activeDrunkCardId}`),
      photos: room.players.map((rp) => `${rp.id}:${Boolean(rp.facePhotoDataUrl)}:${rp.facePhotoHiddenByHost}:${JSON.stringify(rp.appearance)}`),
      selectedEnemyId,
      selectedHandIdx,
      disablePhotos,
      hidden: locallyHiddenPhotos,
      hand: myHand,
      playable: [...playableHandIndices],
    });

    if (syncKey === lastSyncKey) return;
    lastSyncKey = syncKey;

    clearDynamic();
    const track = <T extends { dispose: () => void }>(item: T): T => {
      dynamicDisposables.push(item);
      return item;
    };

    const bossPresent = gameState.dungeon.some((d) => getEnemyById(d.cardId).type === 'boss');
    const arenaScale = bossPresent ? 1.22 : 1.0;

    // 1. Build Physical Monster & Spell Decks resting cleanly ON y = 0.0 tabletop
    const mHeight = Math.max(0.03, Math.min(0.32, gameState.monsterDeckCount * 0.014));
    const mDeck = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, mHeight, 0.34)),
      track(new THREE.MeshStandardMaterial({ map: monsterBackTex, roughness: 0.9, flatShading: true }))
    );
    mDeck.position.set(-1.32 * arenaScale, mHeight / 2 + 0.004, -0.35 * arenaScale);
    mDeck.rotation.y = 0.24;
    mDeck.castShadow = true;
    decksLayer.add(mDeck);

    const sHeight = Math.max(0.03, Math.min(0.32, gameState.spellDeckCount * 0.011));
    const sDeck = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.22, sHeight, 0.32)),
      track(new THREE.MeshStandardMaterial({ map: spellBackTex, roughness: 0.9, flatShading: true }))
    );
    sDeck.position.set(1.34 * arenaScale, sHeight / 2 + 0.004, -0.25 * arenaScale);
    sDeck.rotation.y = -0.32;
    sDeck.castShadow = true;
    decksLayer.add(sDeck);

    if (gameState.spellDiscardCount > 0) {
      const dHeight = Math.max(0.02, Math.min(0.24, gameState.spellDiscardCount * 0.01));
      const dPile = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.22, dHeight, 0.32)),
        track(new THREE.MeshStandardMaterial({ color: 0x8f8064, roughness: 0.95, flatShading: true }))
      );
      dPile.position.set(1.42 * arenaScale, dHeight / 2 + 0.004, 0.22 * arenaScale);
      dPile.rotation.y = 0.42;
      decksLayer.add(dPile);
    }

    // 2. TRUE FIXED WORLD SEATING: every player keeps their real physical seat in the cantina!
    const players = gameState.players;
    const total = Math.max(1, players.length);
    const myIdx = Math.max(
      0,
      players.findIndex((p) => p.id === myPlayerId)
    );
    mySeatAngle = (myIdx / total) * Math.PI * 2;

    // Position the player's personal Brass Bell & 3D Card Fan at YOUR physical seat!
    cardsLayer.rotation.y = mySeatAngle;
    const bellLocal = new THREE.Vector3(0.92 * arenaScale, 0.004, 1.62 * arenaScale).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      mySeatAngle
    );
    bellGroup.position.copy(bellLocal);
    bellGroup.rotation.y = mySeatAngle;

    // 3. Build 3D Creatures inside the Central Sunken Pit (rotated toward your seat so you see their front)
    creaturesLayer.rotation.y = mySeatAngle;
    const count = gameState.dungeon.length;
    gameState.dungeon.forEach((slot, idx) => {
      const rig = buildLowPolyCreature(
        slot,
        selectedEnemyId === slot.instanceId,
        track
      );
      const spreadX =
        (count === 1 ? 0 : count === 2 ? (idx === 0 ? -0.44 : 0.44) : (idx - 1) * 0.54) * arenaScale;
      const spreadZ = (count === 3 && idx === 1 ? -0.26 : 0.06) * arenaScale;
      const baseY = rig.isBoss ? -0.16 : -0.3;
      rig.group.position.set(spreadX, baseY, spreadZ);
      const worldCenter = new THREE.Vector3(spreadX, baseY + (rig.isBoss ? 0.92 : 0.38), spreadZ)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), mySeatAngle);
      rig.worldCenter.copy(worldCenter);
      creaturesLayer.add(rig.group);
      creatureRigs.push(rig);

      rig.group.traverse((obj) => {
        if (obj.userData.raycastTarget) interactables.push(obj);
      });
    });

    // 4. Build Seated Players at their TRUE FIXED WORLD ANGLES (expands cleanly when Boss enlarges table!)
    const seatRadius = bossPresent ? 3.12 : 2.62;
    players.forEach((p, idx) => {
      const isMe = p.id === myPlayerId;
      const lobbyP = room.players.find((rp) => rp.id === p.id);
      const isTurn = gameState.players[gameState.activePlayerIndex]?.id === p.id;
      const hidePhoto =
        disablePhotos ||
        Boolean(lobbyP?.facePhotoHiddenByHost) ||
        Boolean(locallyHiddenPhotos[p.id]);

      const angle = (idx / total) * Math.PI * 2;
      const sx = Math.sin(angle) * seatRadius;
      const sz = Math.cos(angle) * seatRadius;
      const seatY = isMe ? -0.28 : -0.18;

      const rig = buildSeatedPlayer({
        playerId: p.id,
        name: p.name,
        points: p.currentPoints,
        trophies: p.defeatedEnemies.length,
        appearance: lobbyP?.appearance ?? {
          body: 'humano',
          outfit: 'guerrero',
          extra: 'ninguno',
          handItem: 'espada',
          expression: 'serio',
          palette: 'carmesi',
        },
        facePhotoDataUrl: hidePhoto ? null : (lobbyP?.facePhotoDataUrl ?? null),
        disablePhotos: hidePhoto,
        isMe,
        isTurn,
        isDrunk: Boolean(p.activeDrunkCardId),
        hasDrunkCard: !gameState.variants.seriousEurogamer && Boolean(p.activeDrunkCardId),
        drinkingMode: gameState.variants.drinkingMode,
        seatIndex: idx,
        seatAngle: angle,
        seatY,
        track,
      });

      rig.group.position.set(sx, seatY, sz);
      // Face the center of the table (0, seatY, 0)
      rig.group.lookAt(0, seatY, 0);
      rig.seatPos.set(sx, 0, sz);
      const cushionBoost = lobbyP?.appearance?.seatCushion ? 0.28 : 0;
      rig.headWorldPos.set(sx, seatY + 0.78 + cushionBoost, sz);
      rig.torsoGroup.userData.baseY = cushionBoost;
      playersLayer.add(rig.group);
      playerRigs.push(rig);

      rig.group.traverse((obj) => {
        if (obj.userData.raycastTarget) interactables.push(obj);
      });

      // Position the Active Turn Bone Die cleanly ON top of the table in front of the active player
      if (isTurn) {
        const dieR = 1.62;
        turnDie.position.set(Math.sin(angle) * dieR, 0.06, Math.cos(angle) * dieR);
      }
    });

    // 4. Build 3D Physical Fanned Hand Cards FACING THE PLAYER (upright & clearly readable!)
    const cardCount = myHand.length;
    myHand.forEach((cardId, idx) => {
      const def = getSpellById(cardId);
      const selected = selectedHandIdx === idx;
      const playable = playableHandIndices.has(idx);
      const title = spellNames[cardId] ?? def.id;
      const cardTex = track(createSpellCard3DTexture(title, def.speed, selected));
      const cardBackMat = track(
        new THREE.MeshStandardMaterial({ map: spellBackTex, roughness: 0.9 })
      );
      const cardEdgeMat = track(
        new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.9 })
      );
      const cardFrontMat = track(
        new THREE.MeshStandardMaterial({
          map: cardTex,
          roughness: 0.72,
          emissive: selected ? 0x2a1f0c : 0x100c08,
          emissiveIntensity: 0.45,
        })
      );
      // BoxGeometry face order: +x, -x, +y (top/front), -y (back), +z, -z
      const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.014, 0.45)), [
        cardEdgeMat,
        cardEdgeMat,
        cardFrontMat,
        cardBackMat,
        cardEdgeMat,
        cardEdgeMat,
      ]);

      const centerOffset = idx - (cardCount - 1) / 2;
      const cx = centerOffset * 0.34 + 0.14;
      const cz = 1.98 + Math.abs(centerOffset) * 0.04;
      const cy = 0.25 + idx * 0.005 + (selected ? 0.12 : 0);

      // Tilt +1.05 rad around X so the +Y front face points directly toward the player's camera!
      const baseTiltX = selected ? 1.18 : 0.98;
      const fanRotY = -centerOffset * 0.11;
      mesh.position.set(cx, cy, cz);
      mesh.rotation.set(baseTiltX, fanRotY, 0);
      mesh.castShadow = true;
      mesh.userData.raycastTarget = { kind: 'card', handIndex: idx } satisfies RaycastTarget;
      cardsLayer.add(mesh);
      interactables.push(mesh);

      cardRigs.push({
        handIndex: idx,
        mesh,
        basePos: new THREE.Vector3(cx, cy, cz),
        baseRot: new THREE.Euler(baseTiltX, fanRotY, 0),
        selected,
        playable,
      });
    });
  };

  const tmpToRival = new THREE.Vector3();

  const update: TableEntitiesHandle['update'] = (
    timeSec,
    hoveredTarget,
    attackingPlayerId,
    bellBounce,
    cameraWorldPos,
    cameraLookDir
  ) => {
    // Low-frequency stop-motion time step (~9 FPS) for creepy Buckshot/PS1 creature feel!
    const stopMotionTime = Math.floor(timeSec * 9) / 9;

    // Animate pit creatures in stop-motion
    for (let i = 0; i < creatureRigs.length; i++) {
      const c = creatureRigs[i];
      const bob = Math.sin(stopMotionTime * 3.1 + i * 1.7) * 0.035;
      c.bodyGroup.position.y = bob;
      c.bodyGroup.rotation.y = Math.sin(stopMotionTime * 1.5 + i) * 0.12;
      if (c.isLastHp) {
        c.bodyGroup.position.x = Math.sin(stopMotionTime * 28.0) * 0.025;
      } else {
        c.bodyGroup.position.x = 0;
      }

      // Flicker burning HP candles
      for (let f = 0; f < c.flames.length; f++) {
        const fl = c.flames[f];
        const flick = 0.85 + Math.sin(timeSec * 19 + f * 2.3 + i) * 0.22;
        fl.scale.set(1, flick, 1);
      }
    }

    // Animate seated players (breathing, drunk sway, attack slam, AND EYE-CONTACT HEAD TRACKING!)
    for (let i = 0; i < playerRigs.length; i++) {
      const p = playerRigs[i];
      const breathe = Math.sin(timeSec * 1.9 + i * 1.1) * 0.015;
      const baseY = (p.torsoGroup.userData.baseY as number) || 0;
      p.torsoGroup.position.y = baseY + breathe;
      p.torsoGroup.rotation.z = p.isDrunk ? Math.sin(timeSec * 1.4 + i) * 0.065 : 0;

      const isAttacking = attackingPlayerId === p.playerId;
      const targetArmX = isAttacking ? -0.95 : p.isTurn ? -0.18 : 0;
      p.rightArm.rotation.x += (targetArmX - p.rightArm.rotation.x) * 0.22;

      // Eye-contact: when you look at a rival, they turn their head to look straight at your camera!
      if (!p.isMe) {
        tmpToRival.subVectors(p.headWorldPos, cameraWorldPos).normalize();
        const gazeDot = tmpToRival.dot(cameraLookDir);
        const isHovered = hoveredTarget?.kind === 'player' && hoveredTarget.playerId === p.playerId;
        let targetHeadYaw = 0;
        if (gazeDot > 0.82 || isHovered) {
          // Angle from rival's head to our camera in world space
          const worldAngleToCam = Math.atan2(
            cameraWorldPos.x - p.headWorldPos.x,
            cameraWorldPos.z - p.headWorldPos.z
          );
          // Rival's torso faces the table center (angle = seatAngle + Math.PI)
          const torsoFacing = p.seatAngle + Math.PI;
          let relYaw = worldAngleToCam - torsoFacing;
          while (relYaw > Math.PI) relYaw -= Math.PI * 2;
          while (relYaw < -Math.PI) relYaw += Math.PI * 2;
          targetHeadYaw = Math.max(-1.25, Math.min(1.25, relYaw));
        }
        p.headGroup.rotation.y += (targetHeadYaw - p.headGroup.rotation.y) * 0.14;
      }
    }

    // Animate 3D hand cards on hover (lifts toward player's eyes)
    for (const c of cardRigs) {
      const isHovered = hoveredTarget?.kind === 'card' && hoveredTarget.handIndex === c.handIndex;
      const liftY = isHovered && !c.selected ? 0.11 : 0;
      const tiltX = isHovered && !c.selected ? 1.16 : c.baseRot.x;
      c.mesh.position.y += (c.basePos.y + liftY - c.mesh.position.y) * 0.25;
      c.mesh.rotation.x += (tiltX - c.mesh.rotation.x) * 0.25;
    }

    // Animate Tavern Bell pulse during SPELL_WINDOW + bounce when struck
    const bellHover = hoveredTarget?.kind === 'bell';
    bellDomeMat.emissive.setHex(isSpellWindow || bellHover ? 0x6b4a10 : 0x000000);
    bellDomeMat.emissiveIntensity = isSpellWindow ? 0.45 + Math.sin(timeSec * 6) * 0.25 : bellHover ? 0.35 : 0;
    bellGroup.scale.setScalar(1 + bellBounce * 0.14);

    // Subtle rotation on the Active Turn Bone Die
    turnDie.rotation.y = Math.floor(timeSec * 6) * 0.08;
  };

  const getEnemyWorldPos = (instanceId: string) => {
    const found = creatureRigs.find((c) => c.instanceId === instanceId);
    return found ? found.worldCenter.clone() : null;
  };

  const getPlayerHeadWorldPos = (playerId: string) => {
    const found = playerRigs.find((p) => p.playerId === playerId);
    return found ? found.headWorldPos.clone() : null;
  };

  const getAllProjectedAnchors: TableEntitiesHandle['getAllProjectedAnchors'] = (
    camera,
    width,
    height
  ) => {
    const tmp = new THREE.Vector3();
    const project = (v: THREE.Vector3) => {
      tmp.copy(v).project(camera);
      return {
        x: (tmp.x * 0.5 + 0.5) * width,
        y: (-tmp.y * 0.5 + 0.5) * height,
        visible: tmp.z < 1 && tmp.z > -1,
      };
    };

    const enemies = creatureRigs.map((c) => {
      const p = project(new THREE.Vector3(c.worldCenter.x, c.worldCenter.y + (c.isBoss ? 0.8 : 0.55), c.worldCenter.z));
      return { instanceId: c.instanceId, ...p };
    });

    const players = playerRigs.map((pl) => {
      const p = project(new THREE.Vector3(pl.headWorldPos.x, pl.headWorldPos.y + 0.35, pl.headWorldPos.z));
      return { playerId: pl.playerId, isMe: pl.isMe, ...p };
    });

    return { enemies, players };
  };

  const dispose = () => {
    clearDynamic();
    scene.remove(group);
    staticDisposables.forEach((d) => d.dispose());
  };

  return {
    group,
    syncState,
    update,
    getMySeatAngle: () => mySeatAngle,
    getInteractables: () => interactables,
    getEnemyWorldPos,
    getPlayerHeadWorldPos,
    getAllProjectedAnchors,
    dispose,
  };
}
