import React, { useEffect, useRef, useState } from 'react';
import { Target } from 'lucide-react';
import * as THREE from 'three';
import { GraphicsQuality, POOL_CUES, POOL_TABLES, PoolState, RoomPlayer } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { lockTopDownCamera } from '../utils/cameraFit';
import { playPoolClack, playPoolPocket } from '../utils/soundFx';
import {
  createFeltTexture,
  createPoolBallTexture,
  createStudioScene,
  createWoodTexture,
  StudioRig,
} from '../utils/threeSetup';
import { getPoolHintShot } from './gameGuides';

interface Pool3DGameProps {
  poolState: PoolState;
  players?: RoomPlayer[];
  mySeat: number | null;
  graphicsQuality: GraphicsQuality;
  easyMode: boolean;
  cueId?: string;
  tableId?: string;
  decalId?: string;
  hintSignal?: number;
  onAction: (action: Record<string, unknown>) => void;
}

const BALL_R = 0.0285;
const TABLE_Y = 0.78;
const BALL_Y = TABLE_Y + BALL_R;
const FELT_HALF_W = 1.12 - BALL_R;
const FELT_HALF_H = 0.56 - BALL_R;
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _quat = new THREE.Quaternion();

const BALL_BADGE_HEX: Record<number, string> = {
  1: '#eab308', 2: '#2563eb', 3: '#dc2626', 4: '#7c3aed',
  5: '#ea580c', 6: '#16a34a', 7: '#991b1b', 8: '#111827',
  9: '#eab308', 10: '#2563eb', 11: '#dc2626', 12: '#7c3aed',
  13: '#ea580c', 14: '#16a34a', 15: '#991b1b',
};

/** Membuat tekstur bayangan kontak lembut di bawah setiap bola biliar. */
function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** Menghitung titik benturan garis bidik dengan bola target atau bantalan meja. */
function computeAimPreview(
  cx: number,
  cz: number,
  ang: number,
  balls: PoolState['balls']
): {
  endX: number;
  endZ: number;
  hitBallX: number | null;
  hitBallZ: number | null;
  deflectX: number | null;
  deflectZ: number | null;
} {
  const dx = Math.cos(ang);
  const dz = Math.sin(ang);

  let bestT = 2.6;
  if (dx > 0.0001) bestT = Math.min(bestT, (FELT_HALF_W - cx) / dx);
  else if (dx < -0.0001) bestT = Math.min(bestT, (-FELT_HALF_W - cx) / dx);
  if (dz > 0.0001) bestT = Math.min(bestT, (FELT_HALF_H - cz) / dz);
  else if (dz < -0.0001) bestT = Math.min(bestT, (-FELT_HALF_H - cz) / dz);

  let hitBall: { x: number; z: number } | null = null;
  const minDist = BALL_R * 2;

  for (const b of balls) {
    if (b.id === 0 || b.pocketed) continue;
    const ox = b.x - cx;
    const oz = b.z - cz;
    const proj = ox * dx + oz * dz;
    if (proj <= 0) continue;
    const perpSq = ox * ox + oz * oz - proj * proj;
    if (perpSq >= minDist * minDist) continue;
    const thc = Math.sqrt(minDist * minDist - perpSq);
    const t = proj - thc;
    if (t > 0.01 && t < bestT) {
      bestT = t;
      hitBall = { x: b.x, z: b.z };
    }
  }

  bestT = Math.max(0.06, bestT);
  const endX = cx + dx * bestT;
  const endZ = cz + dz * bestT;

  if (hitBall) {
    const nx = hitBall.x - endX;
    const nz = hitBall.z - endZ;
    const len = Math.hypot(nx, nz) || 1;
    return {
      endX,
      endZ,
      hitBallX: hitBall.x,
      hitBallZ: hitBall.z,
      deflectX: hitBall.x + (nx / len) * 0.36,
      deflectZ: hitBall.z + (nz / len) * 0.36,
    };
  }

  return {
    endX,
    endZ,
    hitBallX: null,
    hitBallZ: null,
    deflectX: null,
    deflectZ: null,
  };
}

export const Pool3DGame: React.FC<Pool3DGameProps> = ({
  poolState,
  players = [],
  mySeat,
  graphicsQuality,
  easyMode,
  cueId = 'classic',
  tableId = 'emerald_classic',
  decalId = 'crown_8',
  hintSignal = 0,
  onAction,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stickSliderRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<StudioRig | null>(null);
  const stateRef = useRef<PoolState>(poolState);
  const mySeatRef = useRef<number | null>(mySeat);
  const onActionRef = useRef(onAction);
  const easyModeRef = useRef(easyMode);
  const skinRef = useRef({ cueId, tableId, decalId });
  const applySkinFnRef = useRef<() => void>(() => {});

  const [aimAngle, setAimAngle] = useState(0);
  const [power, setPower] = useState(0.68);
  const [cuePlacement, setCuePlacement] = useState<{ x: number; z: number }>({ x: -0.56, z: 0 });
  const [isAnimating, setIsAnimating] = useState(false);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const [hintBallId, setHintBallId] = useState<number | null>(null);

  const aimAngleRef = useRef(aimAngle);
  const powerRef = useRef(power);
  const cuePlacementRef = useRef(cuePlacement);
  const hintBallIdRef = useRef<number | null>(hintBallId);
  const cueStrikeRef = useRef(0);

  useEffect(() => {
    skinRef.current = { cueId, tableId, decalId };
    applySkinFnRef.current();
  }, [cueId, tableId, decalId]);

  useEffect(() => {
    aimAngleRef.current = aimAngle;
  }, [aimAngle]);

  useEffect(() => {
    powerRef.current = power;
  }, [power]);

  useEffect(() => {
    cuePlacementRef.current = cuePlacement;
  }, [cuePlacement]);

  useEffect(() => {
    easyModeRef.current = easyMode;
  }, [easyMode]);

  useEffect(() => {
    hintBallIdRef.current = hintBallId;
  }, [hintBallId]);

  useEffect(() => {
    mySeatRef.current = mySeat;
    onActionRef.current = onAction;
  }, [mySeat, onAction]);

  const animRef = useRef<{
    shotCount: number;
    frames: PoolState['lastAnimationFrames'];
    frameIdx: number;
    playing: boolean;
  }>({
    shotCount: poolState.shotCount,
    frames: [],
    frameIdx: 0,
    playing: false,
  });

  // Deteksi bola masuk, foul, ballInHand aman, atau pemenang + suara realistis
  useEffect(() => {
    const prevPocketed = stateRef.current.balls.filter((b) => b.id !== 0 && b.pocketed).length;
    const prevShotCount = stateRef.current.shotCount;
    const prevBallInHand = stateRef.current.ballInHand;
    stateRef.current = poolState;
    setHintBallId(null);

    if (poolState.ballInHand && (!prevBallInHand || poolState.shotCount > prevShotCount)) {
      // Pilih posisi aman di zona baulk agar bola putih tidak menabrak bola lain
      let px = -0.56;
      let pz = 0;
      for (const candZ of [0, -0.22, 0.22, -0.38, 0.38]) {
        const blocked = poolState.balls.some(
          (b) => b.id !== 0 && !b.pocketed && Math.hypot(b.x - px, b.z - candZ) < BALL_R * 2.3
        );
        if (!blocked) {
          pz = candZ;
          break;
        }
      }
      const nextPos = { x: px, z: pz };
      cuePlacementRef.current = nextPos;
      setCuePlacement(nextPos);
    }

    if (
      poolState.shotCount > animRef.current.shotCount &&
      poolState.lastAnimationFrames &&
      poolState.lastAnimationFrames.length > 0
    ) {
      if (typeof poolState.lastShotAngle === 'number') {
        aimAngleRef.current = poolState.lastShotAngle;
        setAimAngle(poolState.lastShotAngle);
      }
      cueStrikeRef.current = 0.14;
      animRef.current = {
        shotCount: poolState.shotCount,
        frames: poolState.lastAnimationFrames,
        frameIdx: 0,
        playing: true,
      };
      setIsAnimating(true);
      playPoolClack(poolState.lastShotPower || 0.7);
    }

    if (poolState.shotCount > prevShotCount) {
      const nowPocketed = poolState.balls.filter((b) => b.id !== 0 && b.pocketed).length;
      let notice: string | null = null;
      if (nowPocketed > prevPocketed) {
        window.setTimeout(() => playPoolPocket(), 200);
      }
      if (poolState.winnerSeat !== null) {
        const wName = players.find((p) => p.seatIndex === poolState.winnerSeat)?.displayName || `Pemain ${poolState.winnerSeat + 1}`;
        notice = `${wName} Menang!`;
      } else if (poolState.ballInHand) {
        notice = 'Foul! Bola putih di tangan';
      } else if (nowPocketed > prevPocketed) {
        notice = `Bola masuk! (+${nowPocketed - prevPocketed})`;
      }
      if (notice) {
        setEventBanner(notice);
        const t = window.setTimeout(() => setEventBanner(null), 2600);
        return () => clearTimeout(t);
      }
    }
  }, [poolState, players]);

  // Dengarkan tombol Hint dari main toolbar atas
  useEffect(() => {
    if (!hintSignal) return;
    const st = stateRef.current;
    const seat = mySeatRef.current;
    if (seat === null || st.currentSeat !== seat || st.winnerSeat !== null) return;
    const hint = getPoolHintShot(st, seat);
    if (hint) {
      aimAngleRef.current = hint.angle;
      setAimAngle(hint.angle);
      setHintBallId(hint.ballId);
      setEventBanner(`Bidikan diarahkan ke Bola #${hint.ballId}`);
      window.setTimeout(() => setEventBanner(null), 2400);
    }
  }, [hintSignal]);

  useEffect(() => {
    rigRef.current?.applyQuality(graphicsQuality);
  }, [graphicsQuality]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rig = createStudioScene(container, graphicsQuality, {
      bgColor: 0x05070b,
      fogDensity: 0.036,
      cameraFov: 39,
      cameraPos: [0, 3.0, 0],
    });
    rigRef.current = rig;
    const { renderer, scene, camera, isSoftwareGl } = rig;

    /** Mengunci kamera biliar lebih dekat tepat dari atas meja tanpa zoom/geser. */
    const lockTableCamera = () => {
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      lockTopDownCamera(camera, w, h, {
        halfWidth: 1.24,
        halfDepth: 0.67,
        boardY: TABLE_Y,
        rotateForPortrait: true,
        margin: w < h ? 1.09 : 1.07,
      });
    };

    const floorMat = new THREE.MeshStandardMaterial({ color: 0x0a0d14, roughness: 0.9, metalness: 0.05 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Meja Biliar 3D Mewah dengan warna karpet, kayu, decal & stik yang bisa dikustomisasi dari Toko
    const tableGroup = new THREE.Group();
    const initTable = POOL_TABLES.find((t) => t.id === skinRef.current.tableId) || POOL_TABLES[0];
    const initCue = POOL_CUES.find((c) => c.id === skinRef.current.cueId) || POOL_CUES[0];

    let feltTex = createFeltTexture(renderer, initTable.feltBaseHex, initTable.feltHiHex, skinRef.current.decalId);
    let woodTex = createWoodTexture(renderer, initTable.woodHex, initTable.woodGrainHex);

    const feltMat = new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.9, metalness: 0.01 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: initTable.cushionHex, roughness: 0.72, metalness: 0.03 });
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.3, metalness: 0.1 });
    const goldPlateMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84e,
      roughness: 0.22,
      metalness: 0.9,
      emissive: 0x3b2608,
      emissiveIntensity: 0.25,
    });
    const pearlGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    const pocketMat = new THREE.MeshStandardMaterial({ color: 0x030406, roughness: 0.95 });

    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.06, 1.14), feltMat);
    bed.position.set(0, TABLE_Y - 0.03, 0);
    bed.receiveShadow = true;
    tableGroup.add(bed);

    // Bantalan karet bagian dalam (beveled cushions)
    const cushionLongGeo = new THREE.BoxGeometry(0.97, 0.034, 0.024);
    const cushionShortGeo = new THREE.BoxGeometry(0.024, 0.034, 0.97);
    for (const sx of [-0.555, 0.555]) {
      for (const sz of [-0.57, 0.57]) {
        const c = new THREE.Mesh(cushionLongGeo, cushionMat);
        c.position.set(sx, TABLE_Y + 0.015, sz);
        c.receiveShadow = true;
        tableGroup.add(c);
      }
    }
    for (const sx of [-1.13, 1.13]) {
      const c = new THREE.Mesh(cushionShortGeo, cushionMat);
      c.position.set(sx, TABLE_Y + 0.015, 0);
      c.receiveShadow = true;
      tableGroup.add(c);
    }

    // Rangka kayu mahoni luar dengan trim emas
    const railH = 0.07;
    const railThick = 0.115;
    const longRailGeo = new THREE.BoxGeometry(2.49, railH, railThick);
    const shortRailGeo = new THREE.BoxGeometry(railThick, railH, 1.17);

    const railN = new THREE.Mesh(longRailGeo, woodMat);
    railN.position.set(0, TABLE_Y + 0.015, -0.628);
    railN.castShadow = true;
    railN.receiveShadow = true;
    tableGroup.add(railN);

    const railS = railN.clone();
    railS.position.z = 0.628;
    tableGroup.add(railS);

    const railW = new THREE.Mesh(shortRailGeo, woodMat);
    railW.position.set(-1.188, TABLE_Y + 0.015, 0);
    railW.castShadow = true;
    tableGroup.add(railW);

    const railE = railW.clone();
    railE.position.x = 1.188;
    tableGroup.add(railE);

    // Plat sudut emas mengilap (sculpted metallic gold corner plates) & jembatan pocket tengah
    const cornerArmGeo = new THREE.BoxGeometry(0.18, 0.074, 0.13);
    const cornerArmSideGeo = new THREE.BoxGeometry(0.13, 0.074, 0.18);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const armH = new THREE.Mesh(cornerArmGeo, goldPlateMat);
        armH.position.set(sx * 1.155, TABLE_Y + 0.016, sz * 0.622);
        tableGroup.add(armH);

        const armV = new THREE.Mesh(cornerArmSideGeo, goldPlateMat);
        armV.position.set(sx * 1.182, TABLE_Y + 0.016, sz * 0.595);
        tableGroup.add(armV);
      }
    }
    const midBridgeGeo = new THREE.BoxGeometry(0.15, 0.074, 0.125);
    for (const sz of [-0.628, 0.628]) {
      const bridge = new THREE.Mesh(midBridgeGeo, goldPlateMat);
      bridge.position.set(0, TABLE_Y + 0.016, sz);
      tableGroup.add(bridge);
    }

    // 18 Titik berlian bercahaya hangat di sepanjang rel kayu
    const sightGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.005, 12);
    for (const sx of [-0.84, -0.56, -0.28, 0.28, 0.56, 0.84]) {
      for (const sz of [-0.628, 0.628]) {
        const dot = new THREE.Mesh(sightGeo, pearlGlowMat);
        dot.position.set(sx, TABLE_Y + 0.052, sz);
        tableGroup.add(dot);
      }
    }
    for (const sz of [-0.28, 0, 0.28]) {
      for (const sx of [-1.188, 1.188]) {
        const dot = new THREE.Mesh(sightGeo, pearlGlowMat);
        dot.position.set(sx, TABLE_Y + 0.052, sz);
        tableGroup.add(dot);
      }
    }

    const apron = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.14, 1.29), woodMat);
    apron.position.set(0, TABLE_Y - 0.1, 0);
    tableGroup.add(apron);

    const legGeo = new THREE.CylinderGeometry(0.055, 0.038, TABLE_Y - 0.12, 16);
    for (const [lx, lz] of [[-1.02, -0.5], [1.02, -0.5], [-1.02, 0.5], [1.02, 0.5]]) {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(lx, (TABLE_Y - 0.12) / 2, lz);
      leg.castShadow = true;
      tableGroup.add(leg);
    }

    // 6 Lubang meja dengan ring emas tebal
    const pocketCoords: Array<[number, number]> = [
      [-1.11, -0.55], [0, -0.57], [1.11, -0.55],
      [-1.11, 0.55], [0, 0.57], [1.11, 0.55],
    ];
    const pocketGeo = new THREE.CylinderGeometry(0.056, 0.05, 0.028, 28);
    const collarGeo = new THREE.TorusGeometry(0.058, 0.01, 14, 32);
    for (const [px, pz] of pocketCoords) {
      const pMesh = new THREE.Mesh(pocketGeo, pocketMat);
      pMesh.position.set(px, TABLE_Y - 0.004, pz);
      tableGroup.add(pMesh);

      const collar = new THREE.Mesh(collarGeo, goldPlateMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(px, TABLE_Y + 0.01, pz);
      tableGroup.add(collar);
    }

    scene.add(tableGroup);

    // 16 Bola Biliar halus + bayangan kontak lembut
    const ballGeo = new THREE.SphereGeometry(BALL_R, 40, 28);
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(BALL_R * 2.55, BALL_R * 2.55);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });

    const ballMeshes = new Map<number, THREE.Mesh>();
    const ballShadows = new Map<number, THREE.Mesh>();
    const ballTextures: THREE.CanvasTexture[] = [];
    const ballMaterials: THREE.MeshPhysicalMaterial[] = [];

    for (let id = 0; id <= 15; id++) {
      const tex = createPoolBallTexture(renderer, id);
      ballTextures.push(tex);
      const mat = new THREE.MeshPhysicalMaterial({
        map: tex,
        roughness: 0.09,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });
      ballMaterials.push(mat);
      const mesh = new THREE.Mesh(ballGeo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      ballMeshes.set(id, mesh);

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = TABLE_Y + 0.0014;
      scene.add(sh);
      ballShadows.set(id, sh);
    }

    const targetRingGeo = new THREE.RingGeometry(BALL_R * 1.18, BALL_R * 1.54, 28);
    const targetRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    const targetHighlightRing = new THREE.Mesh(targetRingGeo, targetRingMat);
    targetHighlightRing.rotation.x = -Math.PI / 2;
    targetHighlightRing.visible = false;
    scene.add(targetHighlightRing);

    // Stik Biliar Komposit (bermotif kayu/karbon & warna tip dari Toko)
    const cueGroup = new THREE.Group();
    const tipMat = new THREE.MeshStandardMaterial({ color: initCue.tipHex, roughness: 0.9 });
    const tipMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.012, 12),
      tipMat
    );
    tipMesh.rotation.z = Math.PI / 2;
    tipMesh.position.x = -0.006;

    const ferruleMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.3 });
    const ferruleMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0062, 0.0065, 0.025, 12),
      ferruleMat
    );
    ferruleMesh.rotation.z = Math.PI / 2;
    ferruleMesh.position.x = -0.024;

    const shaftMat = new THREE.MeshStandardMaterial({ color: initCue.shaftHex, roughness: 0.3 });
    const shaftMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.011, 0.68, 12),
      shaftMat
    );
    shaftMesh.rotation.z = Math.PI / 2;
    shaftMesh.position.x = -0.375;

    const buttMat = new THREE.MeshStandardMaterial({ color: initCue.buttHex, roughness: 0.35, metalness: 0.18 });
    const buttMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.015, 0.56, 12),
      buttMat
    );
    buttMesh.rotation.z = Math.PI / 2;
    buttMesh.position.x = -0.995;

    cueGroup.add(tipMesh, ferruleMesh, shaftMesh, buttMesh);
    scene.add(cueGroup);

    // Fungsi pembaruan tekstur & warna meja/stik secara langsung saat pemain mengganti skin di Toko
    applySkinFnRef.current = () => {
      const tItem = POOL_TABLES.find((t) => t.id === skinRef.current.tableId) || POOL_TABLES[0];
      const cItem = POOL_CUES.find((c) => c.id === skinRef.current.cueId) || POOL_CUES[0];

      const nextFelt = createFeltTexture(renderer, tItem.feltBaseHex, tItem.feltHiHex, skinRef.current.decalId);
      const nextWood = createWoodTexture(renderer, tItem.woodHex, tItem.woodGrainHex);
      feltMat.map = nextFelt;
      feltMat.needsUpdate = true;
      woodMat.map = nextWood;
      woodMat.needsUpdate = true;
      cushionMat.color.setHex(tItem.cushionHex);
      tipMat.color.set(cItem.tipHex);
      shaftMat.color.set(cItem.shaftHex);
      buttMat.color.set(cItem.buttHex);

      feltTex.dispose();
      woodTex.dispose();
      feltTex = nextFelt;
      woodTex = nextWood;
    };

    // Jalur bidik mengilap (translucent white beam + crisp center line + orange deflection beam)
    const aimBeamGeo = new THREE.PlaneGeometry(1, BALL_R * 1.45);
    const aimBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const aimBeam = new THREE.Mesh(aimBeamGeo, aimBeamMat);
    aimBeam.rotation.x = -Math.PI / 2;
    scene.add(aimBeam);

    const aimPositions = new Float32Array(6);
    const aimLineGeo = new THREE.BufferGeometry();
    aimLineGeo.setAttribute('position', new THREE.BufferAttribute(aimPositions, 3));
    const aimLineMat = new THREE.LineBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.92 });
    const aimLine = new THREE.Line(aimLineGeo, aimLineMat);
    scene.add(aimLine);

    const deflectBeamGeo = new THREE.PlaneGeometry(1, BALL_R * 1.15);
    const deflectBeamMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const deflectBeam = new THREE.Mesh(deflectBeamGeo, deflectBeamMat);
    deflectBeam.rotation.x = -Math.PI / 2;
    deflectBeam.visible = false;
    scene.add(deflectBeam);

    const ghostRing = new THREE.Mesh(
      new THREE.RingGeometry(BALL_R * 0.78, BALL_R * 1.14, 28),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    ghostRing.rotation.x = -Math.PI / 2;
    scene.add(ghostRing);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const feltPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_Y);
    const hitPoint = new THREE.Vector3();
    let activeDragMode: 'none' | 'aim' | 'placeCue' = 'none';

    const getHitOnFelt = (e: PointerEvent): THREE.Vector3 | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      return raycaster.ray.intersectPlane(feltPlane, hitPoint) ? hitPoint : null;
    };

    const updateAimFromPoint = (pt: THREE.Vector3, mode: 'aim' | 'placeCue') => {
      const st = stateRef.current;
      const clampedX = Math.max(-1.08, Math.min(1.08, pt.x));
      const clampedZ = Math.max(-0.52, Math.min(0.52, pt.z));

      if (mode === 'placeCue' && st.ballInHand) {
        const nextPos = { x: clampedX, z: clampedZ };
        cuePlacementRef.current = nextPos;
        setCuePlacement(nextPos);
        return;
      }

      const cue = st.balls.find((b) => b.id === 0);
      if (!cue) return;
      const cx = st.ballInHand ? cuePlacementRef.current.x : cue.x;
      const cz = st.ballInHand ? cuePlacementRef.current.z : cue.z;
      if (Math.hypot(pt.x - cx, pt.z - cz) < 0.022) return;
      const ang = Math.atan2(pt.z - cz, pt.x - cx);
      aimAngleRef.current = ang;
      setAimAngle(ang);
    };

    const onPointerDown = (e: PointerEvent) => {
      const st = stateRef.current;
      const canPlay =
        mySeatRef.current !== null &&
        st.currentSeat === mySeatRef.current &&
        st.winnerSeat === null &&
        !animRef.current.playing;
      if (!canPlay) return;

      const pt = getHitOnFelt(e);
      if (!pt) return;

      const cue = st.balls.find((b) => b.id === 0);
      const cx = cue ? (st.ballInHand ? cuePlacementRef.current.x : cue.x) : 0;
      const cz = cue ? (st.ballInHand ? cuePlacementRef.current.z : cue.z) : 0;
      const nearCueBall = Math.hypot(pt.x - cx, pt.z - cz) < 0.14;

      activeDragMode = st.ballInHand && nearCueBall ? 'placeCue' : 'aim';
      renderer.domElement.setPointerCapture?.(e.pointerId);
      updateAimFromPoint(pt, activeDragMode);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activeDragMode === 'none') return;
      const pt = getHitOnFelt(e);
      if (pt) updateAimFromPoint(pt, activeDragMode);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activeDragMode !== 'none') {
        activeDragMode = 'none';
        try {
          renderer.domElement.releasePointerCapture?.(e.pointerId);
        } catch {
          // abaikan
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      lockTableCamera();
      renderer.setSize(w, h);
    };
    onResize();
    window.addEventListener('resize', onResize);
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) frameId = window.setTimeout(poll, 4);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 16);
        }
      };
      frameId = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);

      const st = stateRef.current;
      let frameA = st.balls;
      let frameB = st.balls;
      let alpha = 0;

      // Interpolasi 60fps tanpa alokasi objek agar meluncur mulus tanpa patah-patah
      if (animRef.current.playing) {
        const frames = animRef.current.frames;
        const fIdx = animRef.current.frameIdx;
        const idx0 = Math.floor(fIdx);
        if (idx0 < frames.length) {
          const idx1 = Math.min(frames.length - 1, idx0 + 1);
          frameA = frames[idx0];
          frameB = frames[idx1];
          alpha = fIdx - idx0;
          animRef.current.frameIdx += dt * 60;
        } else {
          animRef.current.playing = false;
          setIsAnimating(false);
        }
      }

      // Sembunyikan bola yang tidak ada di mode (mis. 10..15 pada mode 9 Ball)
      for (let id = 0; id <= 15; id++) {
        const mesh = ballMeshes.get(id);
        const sh = ballShadows.get(id);
        if (!mesh || !sh) continue;
        const ba = frameA.find((b) => b.id === id);
        if (!ba || ba.pocketed) {
          mesh.visible = false;
          sh.visible = false;
          continue;
        }
        const bb = frameB.find((b) => b.id === id) || ba;

        mesh.visible = true;
        sh.visible = true;

        let bx = ba.x + (bb.x - ba.x) * alpha;
        let bz = ba.z + (bb.z - ba.z) * alpha;
        if (ba.id === 0 && st.ballInHand && !animRef.current.playing && mySeatRef.current === st.currentSeat) {
          bx = cuePlacementRef.current.x;
          bz = cuePlacementRef.current.z;
        }

        _vecA.set(bx, BALL_Y, bz);
        _vecB.subVectors(_vecA, mesh.position);
        const dist = _vecB.length();
        if (dist > 0.0001 && dist < 0.5) {
          _axis.set(_vecB.z, 0, -_vecB.x).normalize();
          _quat.setFromAxisAngle(_axis, dist / BALL_R);
          mesh.quaternion.premultiply(_quat);
        }
        mesh.position.copy(_vecA);
        sh.position.set(bx, TABLE_Y + 0.0014, bz);
      }

      const isTurnNow = mySeatRef.current !== null && st.currentSeat === mySeatRef.current && st.winnerSeat === null;
      let highlightId = hintBallIdRef.current;
      if (highlightId === null && isTurnNow && easyModeRef.current && !animRef.current.playing) {
        highlightId = getPoolHintShot(st, mySeatRef.current!)?.ballId ?? null;
      }
      const hBall = highlightId !== null ? frameA.find((b) => b.id === highlightId && !b.pocketed) : null;
      if (hBall && !animRef.current.playing) {
        targetHighlightRing.position.set(hBall.x, TABLE_Y + 0.006, hBall.z);
        targetHighlightRing.visible = true;
      } else {
        targetHighlightRing.visible = false;
      }

      const cueMesh = ballMeshes.get(0);
      const showAim = !animRef.current.playing && st.winnerSeat === null && cueMesh && cueMesh.visible;
      cueGroup.visible = Boolean(showAim);
      aimBeam.visible = Boolean(showAim);
      aimLine.visible = Boolean(showAim);
      ghostRing.visible = Boolean(showAim);

      if (cueStrikeRef.current > 0) {
        cueStrikeRef.current = Math.max(0, cueStrikeRef.current - dt);
      }

      if (showAim && cueMesh) {
        const ang = aimAngleRef.current;
        const strikeForward = cueStrikeRef.current > 0 ? Math.sin((cueStrikeRef.current / 0.14) * Math.PI) * 0.08 : 0;
        const pullBack = Math.max(0.015, 0.04 + powerRef.current * 0.24 - strikeForward);
        const cx = cueMesh.position.x;
        const cz = cueMesh.position.z;

        cueGroup.position.set(cx - Math.cos(ang) * pullBack, BALL_Y + 0.015, cz - Math.sin(ang) * pullBack);
        cueGroup.rotation.set(0, -ang, -0.045);

        const preview = computeAimPreview(cx, cz, ang, frameA);
        const beamLen = Math.max(0.05, Math.hypot(preview.endX - cx, preview.endZ - cz));
        aimBeam.scale.set(beamLen, 1, 1);
        aimBeam.position.set((cx + preview.endX) * 0.5, TABLE_Y + 0.004, (cz + preview.endZ) * 0.5);
        aimBeam.rotation.z = -ang;

        const aimPosAttr = aimLineGeo.getAttribute('position') as THREE.BufferAttribute;
        aimPosAttr.setXYZ(0, cx, TABLE_Y + 0.0055, cz);
        aimPosAttr.setXYZ(1, preview.endX, TABLE_Y + 0.0055, preview.endZ);
        aimPosAttr.needsUpdate = true;
        aimLineGeo.computeBoundingSphere();

        ghostRing.position.set(preview.endX, TABLE_Y + 0.0055, preview.endZ);

        if (preview.hitBallX !== null && preview.hitBallZ !== null && preview.deflectX !== null && preview.deflectZ !== null) {
          const defLen = Math.hypot(preview.deflectX - preview.hitBallX, preview.deflectZ - preview.hitBallZ);
          const defAng = Math.atan2(preview.deflectZ - preview.hitBallZ, preview.deflectX - preview.hitBallX);
          deflectBeam.scale.set(defLen, 1, 1);
          deflectBeam.position.set((preview.hitBallX + preview.deflectX) * 0.5, TABLE_Y + 0.0045, (preview.hitBallZ + preview.deflectZ) * 0.5);
          deflectBeam.rotation.z = -defAng;
          deflectBeam.visible = true;
        } else {
          deflectBeam.visible = false;
        }
      } else {
        deflectBeam.visible = false;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      feltTex.dispose();
      woodTex.dispose();
      feltMat.dispose();
      cushionMat.dispose();
      woodMat.dispose();
      tipMat.dispose();
      ferruleMat.dispose();
      shaftMat.dispose();
      buttMat.dispose();
      goldPlateMat.dispose();
      pearlGlowMat.dispose();
      pocketMat.dispose();
      floorMat.dispose();
      ballGeo.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      targetRingGeo.dispose();
      targetRingMat.dispose();
      ballTextures.forEach((t) => t.dispose());
      ballMaterials.forEach((m) => m.dispose());
      aimBeamGeo.dispose();
      aimBeamMat.dispose();
      aimLineGeo.dispose();
      aimLineMat.dispose();
      deflectBeamGeo.dispose();
      deflectBeamMat.dispose();
      rig.dispose();
    };
  }, []);

  const isMyTurn = mySeat !== null && poolState.currentSeat === mySeat && poolState.winnerSeat === null;

  const fireShot = (chosenPower = power) => {
    if (!isMyTurn || isAnimating) return;
    cueStrikeRef.current = 0.14;
    onAction({
      type: 'shot',
      angle: aimAngle,
      power: chosenPower,
      cuePos: poolState.ballInHand ? cuePlacement : undefined,
    });
  };

  /** Menggeser kekuatan stik dari kontrol vertikal transparan di sisi kiri */
  const updatePowerFromPointer = (clientY: number): number => {
    const el = stickSliderRef.current;
    if (!el || !isMyTurn || isAnimating) return power;
    const rect = el.getBoundingClientRect();
    const ratio = (clientY - rect.top) / Math.max(rect.height, 1);
    const clamped = Number(Math.max(0.18, Math.min(1, ratio)).toFixed(2));
    setPower(clamped);
    return clamped;
  };

  const pocketedBalls = poolState.balls.filter((b) => b.id !== 0 && b.pocketed);
  const seatA = poolState.activeSeats?.[0] ?? 0;
  const seatB = poolState.activeSeats?.[1] ?? 1;
  const p0 = players.find((p) => p.seatIndex === seatA);
  const p1 = players.find((p) => p.seatIndex === seatB);

  const modeLabel =
    poolState.mode === '9ball'
      ? '9 Ball'
      : poolState.mode === 'tournament'
        ? poolState.tournament?.round === 'final'
          ? 'Final Turnamen'
          : poolState.tournament?.round === 'semifinal_2'
            ? 'Semifinal 2'
            : 'Semifinal 1'
        : '8 Ball';

  const lowestNine =
    poolState.mode === '9ball'
      ? poolState.balls.filter((b) => b.id >= 1 && b.id <= 9 && !b.pocketed).sort((a, b) => a.id - b.id)[0]?.id
      : undefined;

  const activeTurnPlayer = players.find((p) => p.seatIndex === poolState.currentSeat);
  const turnHint = poolState.winnerSeat !== null
    ? poolState.statusMessage
    : isAnimating
      ? 'Bola sedang bergulir...'
      : !isMyTurn
        ? activeTurnPlayer?.isBot
          ? `${activeTurnPlayer.displayName} sedang membidik...`
          : 'Menunggu tembakan lawan...'
        : poolState.ballInHand
          ? 'Seret bola putih, bidik, lalu tekan TEMBAK'
          : lowestNine
            ? `Target Bola #${lowestNine} — Bidik lalu tekan TEMBAK`
            : 'Bidik garis lalu atur tenaga & TEMBAK';

  const parts: string[] = [modeLabel];
  if (p0 && p1) parts.push(`${p0.displayName} vs ${p1.displayName}`);
  if (poolState.potAmount > 0) parts.push(`Pot ${poolState.potAmount.toLocaleString('id-ID')} Poin`);
  const subInfo = parts.join(' · ');

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full touch-none" />

      <GameOverlayChrome
        turnHint={turnHint}
        subInfo={subInfo}
        isMyTurn={isMyTurn}
        eventBanner={eventBanner}
        leftControls={
          <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/15 bg-black/25 p-1.5 text-white">
            <div className="text-[10px] font-bold text-amber-300/90 font-mono-num">
              {Math.round(power * 100)}%
            </div>

            {/* Kontrol Geser Stik Vertikal Transparan (Tarik & Lepas atau Tembak) */}
            <div
              ref={stickSliderRef}
              onPointerDown={(e) => {
                if (!isMyTurn || isAnimating) return;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                updatePowerFromPointer(e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.buttons !== 1 && e.pointerType === 'mouse') return;
                updatePowerFromPointer(e.clientY);
              }}
              className="relative h-36 sm:h-44 w-9 rounded-xl border border-white/20 bg-black/30 touch-none cursor-ns-resize overflow-hidden flex justify-center"
              title="Geser stik ke bawah untuk mengatur tenaga tembakan"
            >
              <div
                className="absolute top-0 left-0 right-0 bg-gradient-to-b from-amber-400/35 to-amber-500/75"
                style={{ height: `${power * 100}%` }}
              />
              <div
                className="relative z-10 w-1.5 rounded-full bg-gradient-to-b from-blue-400 via-[#f5e7c8] to-[#4a2511]"
                style={{
                  height: '72%',
                  transform: `translateY(${power * 28}%)`,
                }}
              />
            </div>

            {/* Tombol Shoot Transparan di Sebelah Kiri */}
            <button
              type="button"
              onClick={() => fireShot(power)}
              disabled={!isMyTurn || isAnimating}
              className="flex min-h-[44px] w-14 flex-col items-center justify-center gap-0.5 rounded-xl border border-amber-400/50 bg-amber-500/35 px-1 py-1.5 text-[10px] font-extrabold text-amber-100 hover:bg-amber-500/60 disabled:opacity-30 transition-colors"
            >
              <Target className="h-3.5 w-3.5" />
              <span>{isAnimating ? 'Jalan' : 'TEMBAK'}</span>
            </button>
          </div>
        }
        rightControls={
          pocketedBalls.length > 0 ? (
            <div className="flex flex-col items-center gap-1 rounded-2xl border border-white/15 bg-black/25 p-1.5 max-h-[220px] overflow-y-auto">
              {pocketedBalls.slice(-7).map((b) => (
                <span
                  key={b.id}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/40 font-mono-num text-[10px] font-extrabold text-white shadow"
                  style={{ backgroundColor: BALL_BADGE_HEX[b.id] || '#1f2937' }}
                >
                  {b.id}
                </span>
              ))}
            </div>
          ) : undefined
        }
      />
    </div>
  );
};
