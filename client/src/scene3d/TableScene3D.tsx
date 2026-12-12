import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  getEnemyById,
  getSpellById,
  type ProjectedGameState,
  type SceneTheme,
} from '@dnd/shared';
import { buildCellarEnvironment } from './CellarEnvironment.js';
import { Ps1PostProcessor, type Ps1PostSettings } from './ps1PostProcess.js';
import { createTableEntities, type RaycastTarget } from './TableEntities.js';
import { useI18n } from '../i18n/I18nContext.js';
import type { PublicRoomSnapshot } from '../types/socket.js';

export interface TableScene3DProps {
  gameState: ProjectedGameState;
  room: PublicRoomSnapshot;
  myPlayerId: string;
  theme: SceneTheme;
  selectedEnemyId: string | null;
  selectedHandIdx: number | null;
  playableHandIndices: Set<number>;
  attackingPlayerId: string | null;
  bossDramatic: boolean;
  screenShake: boolean;
  chatBubbles: Record<string, string>;
  postSettings: Ps1PostSettings;
  cameraSway: boolean;
  reduceMotion: boolean;
  disablePhotos: boolean;
  locallyHiddenPhotos: Record<string, boolean>;
  lookAtHand: boolean;
  onSelectEnemy: (instanceId: string) => void;
  onInspectEnemy: (instanceId: string) => void;
  onSelectCard: (handIndex: number) => void;
  onRingBell: () => void;
  onSelectRival: (playerId: string) => void;
  onWebglFailed: () => void;
}

const DEFAULT_CAM_POS = new THREE.Vector3(0.52, 1.36, 3.32);
const DEFAULT_LOOK_AT = new THREE.Vector3(-0.02, 0.24, -0.35);
const HAND_CAM_POS = new THREE.Vector3(0.3, 1.24, 3.06);
const HAND_LOOK_AT = new THREE.Vector3(0.08, 0.22, 1.62);

// Base Euler direction from DEFAULT_CAM_POS looking toward DEFAULT_LOOK_AT
const BASE_YAW = Math.atan2(DEFAULT_LOOK_AT.x - DEFAULT_CAM_POS.x, DEFAULT_LOOK_AT.z - DEFAULT_CAM_POS.z);
const BASE_PITCH = Math.atan2(
  DEFAULT_LOOK_AT.y - DEFAULT_CAM_POS.y,
  Math.hypot(DEFAULT_LOOK_AT.x - DEFAULT_CAM_POS.x, DEFAULT_LOOK_AT.z - DEFAULT_CAM_POS.z)
);

export function TableScene3D({
  gameState,
  room,
  myPlayerId,
  theme,
  selectedEnemyId,
  selectedHandIdx,
  playableHandIndices,
  attackingPlayerId,
  bossDramatic,
  screenShake,
  chatBubbles,
  postSettings,
  cameraSway,
  reduceMotion,
  disablePhotos,
  locallyHiddenPhotos,
  lookAtHand,
  onSelectEnemy,
  onInspectEnemy,
  onSelectCard,
  onRingBell,
  onSelectRival,
  onWebglFailed,
}: TableScene3DProps) {
  const { cardName, cardText } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [hoveredEnemyId, setHoveredEnemyId] = useState<string | null>(null);
  const [hoveredKind, setHoveredKind] = useState<RaycastTarget['kind'] | null>(null);
  const [isLookingAround, setIsLookingAround] = useState(false);

  // Direct DOM refs for 60 FPS zero-drift native-HD enemy HP bars & speech bubbles (ZERO React re-renders!)
  const enemyLabelRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const bubbleRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  // Free head-look offsets (radians relative to base gaze; body stays seated!)
  const headYawTargetRef = useRef(0);
  const headPitchTargetRef = useRef(0);
  const headYawCurrentRef = useRef(0);
  const headPitchCurrentRef = useRef(0);

  // Refs for latest props inside RAF loop without recreating WebGL context
  const stateRef = useRef({
    gameState,
    room,
    myPlayerId,
    selectedEnemyId,
    selectedHandIdx,
    playableHandIndices,
    attackingPlayerId,
    bossDramatic,
    screenShake,
    postSettings,
    cameraSway,
    reduceMotion,
    disablePhotos,
    locallyHiddenPhotos,
    lookAtHand,
  });
  stateRef.current = {
    gameState,
    room,
    myPlayerId,
    selectedEnemyId,
    selectedHandIdx,
    playableHandIndices,
    attackingPlayerId,
    bossDramatic,
    screenShake,
    postSettings,
    cameraSway,
    reduceMotion,
    disablePhotos,
    locallyHiddenPhotos,
    lookAtHand,
  };

  const callbacksRef = useRef({
    onSelectEnemy,
    onInspectEnemy,
    onSelectCard,
    onRingBell,
    onSelectRival,
    onWebglFailed,
  });
  callbacksRef.current = {
    onSelectEnemy,
    onInspectEnemy,
    onSelectCard,
    onRingBell,
    onSelectRival,
    onWebglFailed,
  };

  const spellNamesRef = useRef<Record<string, string>>({});
  const enemyNamesRef = useRef<Record<string, string>>({});
  const me = gameState.players.find((p) => p.id === myPlayerId);
  if (me?.hand) {
    for (const cid of me.hand) {
      spellNamesRef.current[cid] = cardName(getSpellById(cid));
    }
  }
  for (const slot of gameState.dungeon) {
    enemyNamesRef.current[slot.cardId] = cardName(getEnemyById(slot.cardId));
  }

  const entitiesRef = useRef<ReturnType<typeof createTableEntities> | null>(null);
  const postRef = useRef<Ps1PostProcessor | null>(null);
  const lookAtRivalRef = useRef<{ playerId: string; until: number } | null>(null);
  const bellBounceRef = useRef(0);
  const blackoutRef = useRef(0);

  // Trigger dramatic brief blackout when Boss appears
  useEffect(() => {
    if (bossDramatic && !reduceMotion) {
      blackoutRef.current = 1.0;
    }
  }, [bossDramatic, reduceMotion]);

  // Update post-process uniforms whenever settings change
  useEffect(() => {
    const post = postRef.current;
    const el = mountRef.current;
    if (!post || !el) return;
    post.updateSettings(postSettings);
    const aspect = Math.max(0.5, (el.clientWidth || 1280) / Math.max(1, el.clientHeight || 720));
    post.resize(aspect, postSettings.resolution);
  }, [postSettings]);

  // Sync entities whenever game state changes (and trigger 1-shot shadow map refresh!)
  useEffect(() => {
    entitiesRef.current?.syncState({
      gameState,
      room,
      myPlayerId,
      selectedEnemyId,
      selectedHandIdx,
      disablePhotos,
      locallyHiddenPhotos,
      spellNames: spellNamesRef.current,
      enemyNames: enemyNamesRef.current,
      playableHandIndices,
    });
    if (rendererRef.current) {
      rendererRef.current.shadowMap.needsUpdate = true;
    }
  }, [
    gameState,
    room,
    myPlayerId,
    selectedEnemyId,
    selectedHandIdx,
    disablePhotos,
    locallyHiddenPhotos,
    playableHandIndices,
  ]);

  // Mount Three.js scene once per theme
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      callbacksRef.current.onWebglFailed();
      return;
    }

    const width = Math.max(320, el.clientWidth || window.innerWidth);
    const height = Math.max(240, el.clientHeight || window.innerHeight);
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.imageRendering = 'pixelated';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    rendererRef.current = renderer;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 30);
    camera.position.copy(DEFAULT_CAM_POS);
    camera.lookAt(DEFAULT_LOOK_AT);

    const cellar = buildCellarEnvironment(scene, theme);
    const entities = createTableEntities(scene);
    entitiesRef.current = entities;

    const post = new Ps1PostProcessor(width / height, stateRef.current.postSettings);
    postRef.current = post;

    // Initial state sync
    entities.syncState({
      gameState: stateRef.current.gameState,
      room: stateRef.current.room,
      myPlayerId: stateRef.current.myPlayerId,
      selectedEnemyId: stateRef.current.selectedEnemyId,
      selectedHandIdx: stateRef.current.selectedHandIdx,
      disablePhotos: stateRef.current.disablePhotos,
      locallyHiddenPhotos: stateRef.current.locallyHiddenPhotos,
      spellNames: spellNamesRef.current,
      enemyNames: enemyNamesRef.current,
      playableHandIndices: stateRef.current.playableHandIndices,
    });

    // Raycaster & free head-look drag state
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(0, 0);
    let hoveredTarget: RaycastTarget | null = null;
    let lastHoverEnemy: string | null = null;
    let lastHoverKind: RaycastTarget['kind'] | null = null;
    let isDraggingLook = false;
    let dragMovedPx = 0;
    let lastDragX = 0;
    let lastDragY = 0;
    let lastHoverRayTime = 0;

    const pickTarget = (clientX: number, clientY: number): RaycastTarget | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(entities.getInteractables(), false);
      if (hits.length > 0) {
        return (hits[0].object.userData.raycastTarget as RaycastTarget) ?? null;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 2) return;
      isDraggingLook = true;
      dragMovedPx = 0;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDraggingLook) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        dragMovedPx += Math.hypot(dx, dy);
        if (dragMovedPx >= 5) {
          lookAtRivalRef.current = null;
          // Free head rotation: yaw ±150° (±2.62 rad), pitch -40°..+50° (-0.68..+0.88 rad)
          headYawTargetRef.current = Math.max(
            -2.62,
            Math.min(2.62, headYawTargetRef.current - dx * 0.0055)
          );
          headPitchTargetRef.current = Math.max(
            -0.68,
            Math.min(0.88, headPitchTargetRef.current - dy * 0.0045)
          );
          setIsLookingAround(
            Math.abs(headYawTargetRef.current) > 0.14 || Math.abs(headPitchTargetRef.current) > 0.14
          );
        }
        return;
      }

      const nowMs = performance.now();
      if (nowMs - lastHoverRayTime < 50) return; // Throttle hover raycast to 20Hz for 60 FPS!
      lastHoverRayTime = nowMs;

      const target = pickTarget(e.clientX, e.clientY);
      hoveredTarget = target;
      const enemyId = target?.kind === 'enemy' ? target.instanceId : null;
      if (enemyId !== lastHoverEnemy) {
        lastHoverEnemy = enemyId;
        setHoveredEnemyId(enemyId);
      }
      const k = target?.kind ?? null;
      if (k !== lastHoverKind) {
        lastHoverKind = k;
        setHoveredKind(k);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDraggingLook) return;
      const wasClick = dragMovedPx < 6 && e.button === 0;
      isDraggingLook = false;
      if (!wasClick) return;

      const nowMs = performance.now();
      if (nowMs - lastHoverRayTime < 50) return; // Throttle hover raycast to 20Hz for 60 FPS!
      lastHoverRayTime = nowMs;

      const target = pickTarget(e.clientX, e.clientY);
      if (!target) {
        lookAtRivalRef.current = null;
        return;
      }
      if (target.kind === 'enemy') {
        callbacksRef.current.onSelectEnemy(target.instanceId);
      } else if (target.kind === 'card') {
        callbacksRef.current.onSelectCard(target.handIndex);
      } else if (target.kind === 'bell') {
        bellBounceRef.current = 1.0;
        callbacksRef.current.onRingBell();
      } else if (target.kind === 'player') {
        lookAtRivalRef.current = { playerId: target.playerId, until: performance.now() + 2600 };
        callbacksRef.current.onSelectRival(target.playerId);
      }
    };

    const onDblClick = () => {
      headYawTargetRef.current = 0;
      headPitchTargetRef.current = 0;
      lookAtRivalRef.current = null;
      setIsLookingAround(false);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        headYawTargetRef.current = Math.min(2.62, headYawTargetRef.current + 0.28);
        setIsLookingAround(true);
      } else if (e.key === 'ArrowRight') {
        headYawTargetRef.current = Math.max(-2.62, headYawTargetRef.current - 0.28);
        setIsLookingAround(true);
      } else if (e.key === 'ArrowUp') {
        headPitchTargetRef.current = Math.min(0.88, headPitchTargetRef.current + 0.2);
        setIsLookingAround(true);
      } else if (e.key === 'ArrowDown') {
        headPitchTargetRef.current = Math.max(-0.68, headPitchTargetRef.current - 0.2);
        setIsLookingAround(true);
      } else if (e.key === ' ') {
        headYawTargetRef.current = 0;
        headPitchTargetRef.current = 0;
        lookAtRivalRef.current = null;
        setIsLookingAround(false);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('dblclick', onDblClick);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    // Resize observer
    const onResize = () => {
      const w = Math.max(320, el.clientWidth || window.innerWidth);
      const h = Math.max(240, el.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      post.resize(w / h, stateRef.current.postSettings.resolution);
    };
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObs?.observe(el);

    // Camera interpolation vectors (rotated around Y by your physical seat angle!)
    const yAxis = new THREE.Vector3(0, 1, 0);
    const seatCamPos = (base: THREE.Vector3, angle: number) => base.clone().applyAxisAngle(yAxis, angle);
    const initAngle = entities.getMySeatAngle();
    const currentCamPos = seatCamPos(DEFAULT_CAM_POS, initAngle);
    const currentLookAt = seatCamPos(DEFAULT_LOOK_AT, initAngle);
    const desiredCamPos = currentCamPos.clone();
    const desiredLookAt = currentLookAt.clone();
    const camLookDir = new THREE.Vector3();

    camera.position.copy(currentCamPos);
    camera.lookAt(currentLookAt);

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) return;

      const timeSec = (now - startTime) * 0.001;
      const st = stateRef.current;
      const bossPresent = st.gameState.dungeon.some((d) => getEnemyById(d.cardId).type === 'boss');
      const seatAngle = entities.getMySeatAngle();

      // Decay bell bounce & boss blackout
      bellBounceRef.current = Math.max(0, bellBounceRef.current - 0.08);
      if (blackoutRef.current > 0) {
        blackoutRef.current = Math.max(0, blackoutRef.current - 0.035);
      }

      // 1. Determine camera position (at YOUR physical seat, body stays seated!) & head-look direction
      const rivalGlance =
        lookAtRivalRef.current && now < lookAtRivalRef.current.until
          ? entities.getPlayerHeadWorldPos(lookAtRivalRef.current.playerId)
          : null;

      const lerpAlpha = st.reduceMotion ? 1.0 : 0.16;
      headYawCurrentRef.current += (headYawTargetRef.current - headYawCurrentRef.current) * lerpAlpha;
      headPitchCurrentRef.current += (headPitchTargetRef.current - headPitchCurrentRef.current) * lerpAlpha;

      const hasFreeHeadTurn =
        Math.abs(headYawCurrentRef.current) > 0.01 || Math.abs(headPitchCurrentRef.current) > 0.01;

      const bossCamScale = bossPresent ? 1.15 : 1.0;
      const myDefaultCam = seatCamPos(
        new THREE.Vector3(
          DEFAULT_CAM_POS.x * bossCamScale,
          DEFAULT_CAM_POS.y + (bossPresent ? 0.14 : 0),
          DEFAULT_CAM_POS.z * bossCamScale
        ),
        seatAngle
      );
      if (rivalGlance) {
        desiredCamPos.copy(myDefaultCam);
        desiredLookAt.copy(rivalGlance);
      } else if (st.lookAtHand && !hasFreeHeadTurn) {
        desiredCamPos.copy(seatCamPos(HAND_CAM_POS, seatAngle));
        desiredLookAt.copy(seatCamPos(HAND_LOOK_AT, seatAngle));
      } else {
        desiredCamPos.copy(myDefaultCam);
        const yaw = BASE_YAW + seatAngle + headYawCurrentRef.current;
        const pitch = Math.max(
          -1.05,
          Math.min(1.05, BASE_PITCH + headPitchCurrentRef.current + (bossPresent && !hasFreeHeadTurn ? 0.06 : 0))
        );
        const dist = 3.8;
        desiredLookAt.set(
          desiredCamPos.x + Math.sin(yaw) * Math.cos(pitch) * dist,
          desiredCamPos.y + Math.sin(pitch) * dist,
          desiredCamPos.z + Math.cos(yaw) * Math.cos(pitch) * dist
        );
      }

      // Subtle mouse head-sway & breathing when motion is enabled (only when not actively dragging)
      if (!st.reduceMotion && st.cameraSway && !isDraggingLook) {
        desiredLookAt.x += pointerNdc.x * 0.18;
        desiredLookAt.y += pointerNdc.y * 0.1;
        desiredCamPos.y += Math.sin(timeSec * 1.45) * 0.014;
      }

      currentCamPos.lerp(desiredCamPos, lerpAlpha);
      currentLookAt.lerp(desiredLookAt, lerpAlpha);

      camera.position.copy(currentCamPos);
      if (st.screenShake && !st.reduceMotion) {
        camera.position.x += (Math.random() - 0.5) * 0.07;
        camera.position.y += (Math.random() - 0.5) * 0.07;
      }
      camera.lookAt(currentLookAt);
      camera.getWorldDirection(camLookDir);

      // 2. Focus target spotlight on hovered or selected enemy
      const focusEnemyId =
        hoveredTarget?.kind === 'enemy' ? hoveredTarget.instanceId : st.selectedEnemyId;
      const focusPos = focusEnemyId ? entities.getEnemyWorldPos(focusEnemyId) : null;
      cellar.setTargetSpotlight(focusPos, Boolean(focusEnemyId && focusEnemyId === st.selectedEnemyId));

      // 3. Update cellar lights, stop-motion creatures, seated players (with eye-contact!), and render PS1 pass
      const flicker = cellar.update(timeSec, bossPresent, st.postSettings.clarityMode);
      entities.update(timeSec, hoveredTarget, st.attackingPlayerId, bellBounceRef.current, camera.position, camLookDir);
      post.render(renderer, scene, camera, timeSec, flicker, blackoutRef.current);

      // 4. Direct 60 FPS DOM transform for native-HD enemy HP bars & speech bubbles (ZERO React re-renders, ZERO drift!)
      const w = el.clientWidth || width;
      const h = el.clientHeight || height;
      camera.updateMatrixWorld();
      const proj = entities.getAllProjectedAnchors(camera, w, h);
      for (const anc of proj.enemies) {
        const node = enemyLabelRefs.current.get(anc.instanceId);
        if (!node) continue;
        if (!anc.visible || anc.x < -80 || anc.x > w + 80 || anc.y < 20 || anc.y > h + 40) {
          node.style.opacity = '0';
          node.style.pointerEvents = 'none';
        } else {
          node.style.opacity = '1';
          node.style.pointerEvents = 'auto';
          node.style.transform = `translate3d(${anc.x.toFixed(1)}px, ${Math.max(48, anc.y - 10).toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
      for (const anc of proj.players) {
        const node = bubbleRefs.current.get(anc.playerId);
        if (!node) continue;
        if (!anc.visible) {
          node.style.opacity = '0';
        } else {
          node.style.opacity = '1';
          node.style.transform = `translate3d(${anc.x.toFixed(1)}px, ${Math.max(54, anc.y - 12).toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('dblclick', onDblClick);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      cellar.dispose();
      entities.dispose();
      post.dispose();
      renderer.dispose();
      rendererRef.current = null;
      entitiesRef.current = null;
      postRef.current = null;
    };
  }, [theme]);

  return (
    <div
      className={[
        'relative w-full h-full overflow-hidden select-none bg-[#080605]',
        hoveredKind ? 'cursor-pointer' : 'cursor-default',
      ].join(' ')}
    >
      {/* Low-res PS1 WebGL Viewport */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Subtle Free Head-Look Hint + Quick Reset Button */}
      <div className="pointer-events-none absolute top-2 left-3 z-20 flex items-center gap-2">
        <span className="bg-[rgba(12,9,7,0.72)] border border-[#403428] px-2 py-0.5 font-mono text-[10px] text-[#bfb293]">
          ARRASTRA O FLECHAS: GIRAR CABEZA
        </span>
        {isLookingAround && (
          <button
            type="button"
            onClick={() => {
              headYawTargetRef.current = 0;
              headPitchTargetRef.current = 0;
              lookAtRivalRef.current = null;
              setIsLookingAround(false);
            }}
            className="pointer-events-auto crt-btn crt-btn-green px-2 py-0.5 text-[10px] cursor-pointer"
          >
            CENTRAR VISTA
          </button>
        )}
      </div>

      {/* Non-laggy Top-Center Ability Banner when hovering or selecting a creature */}
      {(() => {
        const activeId = hoveredEnemyId ?? selectedEnemyId;
        const activeSlot = activeId
          ? gameState.dungeon.find((d) => d.instanceId === activeId) ?? null
          : null;
        if (!activeSlot) return null;
        const def = getEnemyById(activeSlot.cardId);
        const triggerLabel =
          def.trigger === 'onReveal'
            ? 'AL REVELAR'
            : def.trigger === 'onDeath'
              ? 'AL MORIR'
              : def.trigger === 'permanent'
                ? 'PERMANENTE'
                : null;
        return (
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-[rgba(14,11,9,0.9)] border border-[#7c6646] px-3 py-1 font-mono text-[11px] text-[#e6d8b5]">
            <span className="font-bold text-[#f2c86b]">{cardName(def).toUpperCase()}</span>
            {triggerLabel && (
              <span>
                <span className="text-[#84f293] font-bold">{triggerLabel}:</span> {cardText(def)}
              </span>
            )}
            <button
              type="button"
              onClick={() => onInspectEnemy(activeSlot.instanceId)}
              className="pointer-events-auto crt-btn px-1.5 py-0.5 text-[9px] cursor-pointer"
            >
              INFO
            </button>
          </div>
        );
      })()}

      {/* 60 FPS Native-HD Enemy Nameplates + HP Hearts glued directly to each monster's 3D hitbox (ZERO lag, ZERO blur!) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {gameState.dungeon.map((slot) => {
          const def = getEnemyById(slot.cardId);
          const isSelected = selectedEnemyId === slot.instanceId;
          const isHovered = hoveredEnemyId === slot.instanceId;
          const remHp = Math.max(0, def.hp - slot.damage);
          return (
            <button
              key={slot.instanceId}
              ref={(node) => {
                if (node) enemyLabelRefs.current.set(slot.instanceId, node);
                else enemyLabelRefs.current.delete(slot.instanceId);
              }}
              type="button"
              onClick={() => onSelectEnemy(slot.instanceId)}
              onDoubleClick={() => onInspectEnemy(slot.instanceId)}
              aria-label={`${cardName(def)} — Vida ${remHp} de ${def.hp}`}
              style={{
                left: 0,
                top: 0,
                opacity: 0,
                willChange: 'transform',
              }}
              className={[
                'absolute px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wide border-2 cursor-pointer flex flex-col items-center gap-0.5 whitespace-nowrap shadow-[0_2px_0_rgba(0,0,0,0.85)]',
                isSelected
                  ? 'bg-[#6E1B16] text-[#FFF3D6] border-[#F0B948]'
                  : isHovered
                    ? 'bg-[#281F17] text-[#FFF3D6] border-[#D9A243]'
                    : 'bg-[rgba(14,11,9,0.92)] text-[#EFE2C2] border-[#6B5740]',
              ].join(' ')}
            >
              <span className="leading-none">
                {def.type === 'boss' ? '[JEFE] ' : ''}
                {cardName(def)} {'★'.repeat(Math.min(def.stars, 5))}
                {slot.protectedThisTurn ? ' [VIP]' : ''}
              </span>
              <span className="flex items-center gap-1 text-[13px] leading-none">
                {Array.from({ length: def.hp }).map((_, i) => (
                  <span
                    key={i}
                    className={
                      i < remHp
                        ? remHp === 1
                          ? 'text-[#ff3b2f]'
                          : 'text-[#f05246]'
                        : 'text-[#4d4137]'
                    }
                  >
                    {i < remHp ? '♥' : '♡'}
                  </span>
                ))}
              </span>
            </button>
          );
        })}

        {/* 60 FPS Direct-DOM Speech Bubbles over Seated Players */}
        {gameState.players.map((p) => {
          if (p.id === myPlayerId) return null;
          const bubble = chatBubbles[p.id];
          if (!bubble) return null;
          return (
            <div
              key={`bubble_${p.id}`}
              ref={(node) => {
                if (node) bubbleRefs.current.set(p.id, node);
                else bubbleRefs.current.delete(p.id);
              }}
              style={{ left: 0, top: 0, opacity: 0, willChange: 'transform' }}
              className="absolute max-w-[180px] bg-[#D8CAA8] text-[#140F0B] border-2 border-[#1F1711] px-2 py-1 font-mono text-[11px] font-bold uppercase leading-tight"
            >
              {bubble}
            </div>
          );
        })}
      </div>
    </div>
  );
}
