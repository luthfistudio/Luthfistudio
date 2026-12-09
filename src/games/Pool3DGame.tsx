import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Palette } from 'lucide-react';
import * as THREE from 'three';
import { GraphicsQuality, POOL_CUES, POOL_TABLES, PoolState, RoomPlayer } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { lockTopDownCamera } from '../utils/cameraFit';
import { playPoolClack, playPoolCueHit, playPoolPocket, playPoolRailBounce } from '../utils/soundFx';
import {
  createFeltTexture,
  createPoolBallTexture,
  createPoolCueButtTexture,
  createPoolFloorDamaskTexture,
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
  onOpenShop?: () => void;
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

/** Ikon bola biliar mini berwarna (Polos 1–7, Bola 8, dan Belang 9–15) untuk bar status di atas meja. */
const MiniPoolBall: React.FC<{
  id: number;
  pocketed: boolean;
  highlight?: boolean;
}> = ({ id, pocketed, highlight = false }) => {
  const color = BALL_BADGE_HEX[id] || '#111827';
  const isStripe = id >= 9 && id <= 15;

  return (
    <span
      title={`Bola #${id}${pocketed ? ' (Sudah masuk)' : ' (Belum masuk)'}`}
      className={`relative inline-flex h-4 w-4 sm:h-5 sm:w-5 shrink-0 items-center justify-center rounded-full overflow-hidden shadow transition-all ${
        pocketed
          ? 'opacity-15 grayscale scale-75 border border-white/15'
          : highlight
            ? 'ring-2 ring-emerald-400 scale-105 border border-white/80'
            : 'border border-white/60'
      }`}
      style={{ backgroundColor: isStripe ? '#f8fafc' : color }}
    >
      {isStripe && (
        <span
          className="absolute inset-x-0 top-[23%] bottom-[23%]"
          style={{ backgroundColor: color }}
        />
      )}
      <span className="relative z-10 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-white text-[7px] sm:text-[8px] font-black leading-none text-slate-950 font-mono-num">
        {id}
      </span>
      <span className="pointer-events-none absolute top-0.5 left-1 h-0.5 w-1 rounded-full bg-white/60" />
    </span>
  );
};

/** Membuat tekstur bayangan kontak gelap lembut di bawah bola tanpa halo putih. */
function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 28);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.16)');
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
  hitBallId: number | null;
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

  let hitBall: { id: number; x: number; z: number } | null = null;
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
      hitBall = { id: b.id, x: b.x, z: b.z };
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
      hitBallId: hitBall.id,
      hitBallX: hitBall.x,
      hitBallZ: hitBall.z,
      deflectX: hitBall.x + (nx / len) * 0.36,
      deflectZ: hitBall.z + (nz / len) * 0.36,
    };
  }

  return {
    endX,
    endZ,
    hitBallId: null,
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
  onOpenShop,
  onAction,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stickSliderRef = useRef<HTMLDivElement>(null);
  const sliderMaskRef = useRef<HTMLDivElement>(null);
  const sliderStickRef = useRef<HTMLDivElement>(null);
  const sliderPercentRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<StudioRig | null>(null);
  const stateRef = useRef<PoolState>(poolState);
  const mySeatRef = useRef<number | null>(mySeat);
  const onActionRef = useRef(onAction);
  const easyModeRef = useRef(easyMode);
  const skinRef = useRef({ cueId, tableId, decalId });
  const applySkinFnRef = useRef<() => void>(() => {});

  const [aimAngle, setAimAngle] = useState(0);
  const [pullPower, setPullPower] = useState(0);
  const [cuePlacement, setCuePlacement] = useState<{ x: number; z: number }>({ x: -0.56, z: 0 });
  const [isAnimating, setIsAnimating] = useState(false);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const [hintBallId, setHintBallId] = useState<number | null>(null);

  const aimAngleRef = useRef(aimAngle);
  const powerRef = useRef(0);
  const cuePlacementRef = useRef(cuePlacement);
  const hintBallIdRef = useRef<number | null>(hintBallId);
  const cueStrikeRef = useRef(0);
  const aimActiveRef = useRef(false);
  const powerDragRef = useRef(false);
  const nudgeIntervalRef = useRef<number | null>(null);
  const isPortraitTableRef = useRef(false);
  const dropAnimsRef = useRef<Map<number, { startMs: number; px: number; pz: number }>>(new Map());

  useEffect(() => {
    skinRef.current = { cueId, tableId, decalId };
    applySkinFnRef.current();
  }, [cueId, tableId, decalId]);

  useEffect(() => {
    aimAngleRef.current = aimAngle;
  }, [aimAngle]);

  useEffect(() => {
    powerRef.current = pullPower;
  }, [pullPower]);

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
    startMs: number;
    elapsedSec: number;
    lastAudioIdx: number;
    pairCooldown: Map<string, number>;
    railCooldown: Map<number, number>;
    playing: boolean;
  }>({
    shotCount: poolState.shotCount,
    frames: [],
    startMs: 0,
    elapsedSec: 0,
    lastAudioIdx: -1,
    pairCooldown: new Map(),
    railCooldown: new Map(),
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
      aimActiveRef.current = false;
      dropAnimsRef.current.clear();
      if (cueStrikeRef.current <= 0) {
        cueStrikeRef.current = 0.1;
      }
      animRef.current = {
        shotCount: poolState.shotCount,
        frames: poolState.lastAnimationFrames,
        startMs: performance.now(),
        elapsedSec: 0,
        lastAudioIdx: 0,
        pairCooldown: new Map(),
        railCooldown: new Map(),
        playing: true,
      };
      setIsAnimating(true);
      playPoolCueHit(poolState.lastShotPower || 0.7);
    }

    if (poolState.currentSeat !== mySeatRef.current) {
      aimActiveRef.current = false;
    }

    if (poolState.shotCount > prevShotCount) {
      const nowPocketed = poolState.balls.filter((b) => b.id !== 0 && b.pocketed).length;
      let notice: string | null = null;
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
        const t = window.setTimeout(() => setEventBanner(null), 2200);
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
      aimActiveRef.current = true;
      setAimAngle(hint.angle);
      setHintBallId(hint.ballId);
      setEventBanner(`Bidikan diarahkan ke Bola #${hint.ballId}`);
      window.setTimeout(() => setEventBanner(null), 2200);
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

    /** Mengunci kamera biliar lebih dekat tepat dari atas meja beserta rel kembalian bola di kanan. */
    const lockTableCamera = () => {
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      lockTopDownCamera(camera, w, h, {
        halfWidth: 1.32,
        halfDepth: 0.69,
        boardY: TABLE_Y,
        rotateForPortrait: true,
        margin: w < h ? 1.09 : 1.07,
      });
    };

    const sceneGeos: THREE.BufferGeometry[] = [];
    const floorTex = createPoolFloorDamaskTexture(renderer);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.08,
    });
    const floorGeo = new THREE.PlaneGeometry(18, 18);
    sceneGeos.push(floorGeo);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Meja Biliar 3D Real-Life dengan karpet, rel mahoni clearcoat, siku krom/emas & rel kembalian bola
    const tableGroup = new THREE.Group();
    const initTable = POOL_TABLES.find((t) => t.id === skinRef.current.tableId) || POOL_TABLES[0];
    const initCue = POOL_CUES.find((c) => c.id === skinRef.current.cueId) || POOL_CUES[0];

    let feltTex = createFeltTexture(renderer, initTable.feltBaseHex, initTable.feltHiHex, skinRef.current.decalId);
    let woodTex = createWoodTexture(renderer, initTable.woodHex, initTable.woodGrainHex);

    const feltMat = new THREE.MeshStandardMaterial({
      map: feltTex,
      roughness: 0.96,
      metalness: 0,
      envMapIntensity: 0.22,
    });
    const cushionMat = new THREE.MeshStandardMaterial({ color: initTable.cushionHex, roughness: 0.74, metalness: 0.02, envMapIntensity: 0.25 });
    const woodMat = new THREE.MeshPhysicalMaterial({
      map: woodTex,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
    });
    const pocketTrimMat = new THREE.MeshPhysicalMaterial({
      color: initTable.pocketTrimHex,
      roughness: 0.16,
      metalness: 0.92,
      clearcoat: 0.45,
      clearcoatRoughness: 0.1,
    });
    const returnRailMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.94,
      roughness: 0.16,
    });
    const pearlGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    });
    const pocketMat = new THREE.MeshStandardMaterial({ color: 0x030406, roughness: 0.95 });

    const bedGeo = new THREE.BoxGeometry(2.26, 0.06, 1.14);
    sceneGeos.push(bedGeo);
    const bed = new THREE.Mesh(bedGeo, feltMat);
    bed.position.set(0, TABLE_Y - 0.03, 0);
    bed.receiveShadow = true;
    tableGroup.add(bed);

    // Bantalan karet berlapis kain berpotongan miring (angled pocket jaws persis meja turnamen asli)
    const makeExtrudedCushion = (pts: Array<[number, number]>, height: number, bevel = 0.003) => {
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
      shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
      });
      g.rotateX(Math.PI / 2);
      sceneGeos.push(g);
      return g;
    };

    const cushH = 0.031;
    const cushY = TABLE_Y + 0.034;
    // Note: rotateX(+Math.PI/2) maps shape (x, y) -> world (x, z = +y) and depth -> -y
    // Bantalan Utara (z = -0.562..-0.588) & Selatan (z = +0.562..+0.588)
    for (const signZ of [-1, 1]) {
      for (const sideX of [-1, 1]) {
        const innerZ = signZ * 0.56;
        const outerZ = signZ * 0.586;
        const cornerOuterX = sideX * 1.072;
        const cornerInnerX = sideX * 1.028;
        const midInnerX = sideX * 0.062;
        const midOuterX = sideX * 0.08;
        const pts: Array<[number, number]> =
          sideX < 0
            ? [
                [cornerOuterX, outerZ],
                [midOuterX, outerZ],
                [midInnerX, innerZ],
                [cornerInnerX, innerZ],
              ]
            : [
                [midOuterX, outerZ],
                [cornerOuterX, outerZ],
                [cornerInnerX, innerZ],
                [midInnerX, innerZ],
              ];
        const geo = makeExtrudedCushion(pts, cushH, 0.0025);
        const mesh = new THREE.Mesh(geo, cushionMat);
        mesh.position.y = cushY;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        tableGroup.add(mesh);
      }
    }

    // Bantalan Kiri & Kanan (ujung meja dengan sudut mulut lubang 45 derajat)
    for (const signX of [-1, 1]) {
      const innerX = signX * 1.12;
      const outerX = signX * 1.148;
      const pts: Array<[number, number]> = [
        [outerX, -0.514],
        [outerX, 0.514],
        [innerX, 0.468],
        [innerX, -0.468],
      ];
      const geo = makeExtrudedCushion(pts, cushH, 0.0025);
      const mesh = new THREE.Mesh(geo, cushionMat);
      mesh.position.y = cushY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tableGroup.add(mesh);
    }

    // Rangka kayu mahoni luar berlapis pernis mengilap + bibir pemisah
    const railH = 0.072;
    const railThick = 0.114;
    const longRailGeo = new THREE.BoxGeometry(2.495, railH, railThick);
    const shortRailGeo = new THREE.BoxGeometry(railThick, railH, 1.17);
    sceneGeos.push(longRailGeo, shortRailGeo);

    const railN = new THREE.Mesh(longRailGeo, woodMat);
    railN.position.set(0, TABLE_Y + 0.014, -0.635);
    railN.castShadow = true;
    railN.receiveShadow = true;
    tableGroup.add(railN);

    const railS = railN.clone();
    railS.position.z = 0.635;
    tableGroup.add(railS);

    const railW = new THREE.Mesh(shortRailGeo, woodMat);
    railW.position.set(-1.195, TABLE_Y + 0.014, 0);
    railW.castShadow = true;
    tableGroup.add(railW);

    const railE = railW.clone();
    railE.position.x = 1.195;
    tableGroup.add(railE);

    // Plat Sudut Logam Krom Memeluk Lubang & Pelat Tengah Meja (persis foto referensi)
    const buildCornerCastingGeo = () => {
      const s = new THREE.Shape();
      // Sudut kanan-bawah template di ruang lokal relatif ke pusat lubang sudut
      s.moveTo(-0.118, 0.056);
      s.lineTo(0.032, 0.056);
      s.quadraticCurveTo(0.068, 0.056, 0.068, 0.018);
      s.lineTo(0.068, -0.118);
      s.lineTo(-0.004, -0.118);
      s.lineTo(-0.004, -0.022);
      s.absarc(-0.022, -0.022, 0.056, 0, Math.PI * 0.5, false);
      s.lineTo(-0.118, -0.004);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.076,
        bevelEnabled: true,
        bevelThickness: 0.0045,
        bevelSize: 0.0045,
        bevelSegments: 3,
      });
      g.rotateX(Math.PI / 2);
      sceneGeos.push(g);
      return g;
    };

    const buildMidCastingGeo = () => {
      const s = new THREE.Shape();
      s.moveTo(-0.088, -0.004);
      s.lineTo(-0.088, 0.062);
      s.quadraticCurveTo(0, 0.078, 0.088, 0.062);
      s.lineTo(0.088, -0.004);
      s.lineTo(0.054, -0.004);
      s.absarc(0, 0.004, 0.054, 0, Math.PI, false);
      s.lineTo(-0.088, -0.004);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.076,
        bevelEnabled: true,
        bevelThickness: 0.0045,
        bevelSize: 0.0045,
        bevelSegments: 3,
      });
      g.rotateX(Math.PI / 2);
      sceneGeos.push(g);
      return g;
    };

    const cornerCastingGeo = buildCornerCastingGeo();
    const midCastingGeo = buildMidCastingGeo();

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cast = new THREE.Mesh(cornerCastingGeo, pocketTrimMat);
        cast.position.set(sx * 1.132, TABLE_Y + 0.054, sz * 0.576);
        cast.scale.set(sx, 1, sz);
        cast.castShadow = true;
        tableGroup.add(cast);
      }
    }
    for (const sz of [-1, 1]) {
      const midCast = new THREE.Mesh(midCastingGeo, pocketTrimMat);
      midCast.position.set(0, TABLE_Y + 0.054, sz * 0.582);
      midCast.scale.set(1, 1, sz);
      midCast.castShadow = true;
      tableGroup.add(midCast);
    }

    // 18 Titik berlian mutiara berbentuk belah ketupat flush di sepanjang rel kayu
    const diamondShape = new THREE.Shape();
    diamondShape.moveTo(0, -0.011);
    diamondShape.lineTo(0.0075, 0);
    diamondShape.lineTo(0, 0.011);
    diamondShape.lineTo(-0.0075, 0);
    diamondShape.closePath();
    const sightGeo = new THREE.ExtrudeGeometry(diamondShape, {
      depth: 0.003,
      bevelEnabled: false,
    });
    sightGeo.rotateX(Math.PI / 2);
    sceneGeos.push(sightGeo);

    for (const sx of [-0.84, -0.56, -0.28, 0.28, 0.56, 0.84]) {
      for (const sz of [-0.635, 0.635]) {
        const dot = new THREE.Mesh(sightGeo, pearlGlowMat);
        dot.position.set(sx, TABLE_Y + 0.052, sz);
        tableGroup.add(dot);
      }
    }
    for (const sz of [-0.28, 0, 0.28]) {
      for (const sx of [-1.195, 1.195]) {
        const dot = new THREE.Mesh(sightGeo, pearlGlowMat);
        dot.rotation.y = Math.PI / 2;
        dot.position.set(sx, TABLE_Y + 0.052, sz);
        tableGroup.add(dot);
      }
    }

    const apronGeo = new THREE.BoxGeometry(2.43, 0.14, 1.3);
    const legGeo = new THREE.CylinderGeometry(0.055, 0.038, TABLE_Y - 0.12, 16);
    sceneGeos.push(apronGeo, legGeo);

    const apron = new THREE.Mesh(apronGeo, woodMat);
    apron.position.set(0, TABLE_Y - 0.1, 0);
    tableGroup.add(apron);

    for (const [lx, lz] of [[-1.02, -0.5], [1.02, -0.5], [-1.02, 0.5], [1.02, 0.5]]) {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(lx, (TABLE_Y - 0.12) / 2, lz);
      leg.castShadow = true;
      tableGroup.add(leg);
    }

    // 6 Lubang meja cekung hitam pekat dengan bibir kulit gelap persis foto referensi
    const pocketCoords: Array<[number, number, boolean]> = [
      [-1.11, -0.554, true],
      [0, -0.578, false],
      [1.11, -0.554, true],
      [-1.11, 0.554, true],
      [0, 0.578, false],
      [1.11, 0.554, true],
    ];
    const pocketWellMat = new THREE.MeshStandardMaterial({ color: 0x020203, roughness: 0.98 });
    const pocketLeatherMat = new THREE.MeshStandardMaterial({ color: 0x161215, roughness: 0.72, metalness: 0.08 });
    const cornerHoleGeo = new THREE.CylinderGeometry(0.057, 0.044, 0.038, 32);
    const sideHoleGeo = new THREE.CylinderGeometry(0.052, 0.04, 0.038, 32);
    const cornerRimGeo = new THREE.TorusGeometry(0.059, 0.0085, 12, 32);
    const sideRimGeo = new THREE.TorusGeometry(0.054, 0.008, 12, 32);
    sceneGeos.push(cornerHoleGeo, sideHoleGeo, cornerRimGeo, sideRimGeo);

    for (const [px, pz, isCorner] of pocketCoords) {
      const pMesh = new THREE.Mesh(isCorner ? cornerHoleGeo : sideHoleGeo, pocketMat);
      pMesh.position.set(px, TABLE_Y - 0.011, pz);
      tableGroup.add(pMesh);

      const well = new THREE.Mesh(isCorner ? cornerHoleGeo : sideHoleGeo, pocketWellMat);
      well.scale.set(0.86, 1.1, 0.86);
      well.position.set(px, TABLE_Y - 0.016, pz);
      tableGroup.add(well);

      const collar = new THREE.Mesh(isCorner ? cornerRimGeo : sideRimGeo, pocketLeatherMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(px, TABLE_Y + 0.004, pz);
      tableGroup.add(collar);
    }

    // Rel Kembalian Bola Krom Ganda di Sisi Kanan Meja (persis seperti foto referensi)
    const trayCurveLeft = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.245, TABLE_Y - 0.01, -0.49),
      new THREE.Vector3(1.295, TABLE_Y - 0.01, -0.47),
      new THREE.Vector3(1.295, TABLE_Y - 0.01, 0.51),
      new THREE.Vector3(1.275, TABLE_Y - 0.01, 0.54),
    ]);
    const trayCurveRight = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.245, TABLE_Y - 0.01, -0.535),
      new THREE.Vector3(1.345, TABLE_Y - 0.01, -0.51),
      new THREE.Vector3(1.345, TABLE_Y - 0.01, 0.535),
      new THREE.Vector3(1.28, TABLE_Y - 0.01, 0.55),
    ]);
    const trayRailGeoL = new THREE.TubeGeometry(trayCurveLeft, 28, 0.0065, 10, false);
    const trayRailGeoR = new THREE.TubeGeometry(trayCurveRight, 28, 0.0065, 10, false);
    const trayEndGeo = new THREE.BoxGeometry(0.068, 0.014, 0.014);
    sceneGeos.push(trayRailGeoL, trayRailGeoR, trayEndGeo);

    tableGroup.add(new THREE.Mesh(trayRailGeoL, returnRailMat));
    tableGroup.add(new THREE.Mesh(trayRailGeoR, returnRailMat));
    const trayStopper = new THREE.Mesh(trayEndGeo, pocketTrimMat);
    trayStopper.position.set(1.318, TABLE_Y - 0.01, 0.545);
    tableGroup.add(trayStopper);

    scene.add(tableGroup);

    // 16 Bola Biliar halus + bayangan kontak lembut + bola mini yang berbaris di rel kanan saat masuk lubang
    const ballGeo = new THREE.SphereGeometry(BALL_R, 28, 20);
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(BALL_R * 2.55, BALL_R * 2.55);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });

    const ballMeshes = new Map<number, THREE.Mesh>();
    const returnBallMeshes = new Map<number, THREE.Mesh>();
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

      if (id >= 1) {
        const retMesh = new THREE.Mesh(ballGeo, mat);
        retMesh.scale.setScalar(0.82);
        retMesh.visible = false;
        scene.add(retMesh);
        returnBallMeshes.set(id, retMesh);
      }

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

    // Ring garis pinggir bola: Hijau = KITA, Merah = MUSUH
    const ownerRingGeo = new THREE.RingGeometry(BALL_R * 1.02, BALL_R * 1.24, 36);
    const ownerRings = new Map<number, { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }>();
    for (let id = 1; id <= 15; id++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ownerRingGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      ownerRings.set(id, { mesh, mat });
    }

    // Stik Biliar Real-Life Komposit (bumper karet, gagang tatah bermotif, lilitan grip, cincin sambungan logam, shaft maple/karbon, ferrule & tip)
    const cueGroup = new THREE.Group();
    const tipMat = new THREE.MeshStandardMaterial({ color: initCue.tipHex, roughness: 0.88 });
    const tipGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.012, 14);
    sceneGeos.push(tipGeo);
    const tipMesh = new THREE.Mesh(tipGeo, tipMat);
    tipMesh.rotation.z = Math.PI / 2;
    tipMesh.position.x = -0.006;

    const ferruleMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.22, clearcoat: 0.5 });
    const ferruleGeo = new THREE.CylinderGeometry(0.0062, 0.0066, 0.026, 14);
    sceneGeos.push(ferruleGeo);
    const ferruleMesh = new THREE.Mesh(ferruleGeo, ferruleMat);
    ferruleMesh.rotation.z = Math.PI / 2;
    ferruleMesh.position.x = -0.024;

    const shaftMat = new THREE.MeshPhysicalMaterial({
      color: initCue.shaftHex,
      roughness: 0.26,
      clearcoat: 0.35,
    });
    const shaftGeo = new THREE.CylinderGeometry(0.0066, 0.0112, 0.68, 16);
    sceneGeos.push(shaftGeo);
    const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
    shaftMesh.rotation.z = Math.PI / 2;
    shaftMesh.position.x = -0.376;

    const jointMat = new THREE.MeshPhysicalMaterial({
      color: initCue.ringHex,
      metalness: 0.9,
      roughness: 0.16,
    });
    const jointGeo = new THREE.CylinderGeometry(0.0114, 0.0116, 0.022, 16);
    sceneGeos.push(jointGeo);
    const jointMesh = new THREE.Mesh(jointGeo, jointMat);
    jointMesh.rotation.z = Math.PI / 2;
    jointMesh.position.x = -0.725;

    let cueButtTex = createPoolCueButtTexture(renderer, initCue);
    const buttMat = new THREE.MeshPhysicalMaterial({
      map: cueButtTex,
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 0.78,
      clearcoatRoughness: 0.12,
    });
    const buttGeo = new THREE.CylinderGeometry(0.0115, 0.0156, 0.56, 18);
    sceneGeos.push(buttGeo);
    const buttMesh = new THREE.Mesh(buttGeo, buttMat);
    buttMesh.rotation.z = Math.PI / 2;
    buttMesh.rotation.x = Math.PI / 2;
    buttMesh.position.x = -1.015;

    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85 });
    const bumperGeo = new THREE.CylinderGeometry(0.0152, 0.0142, 0.022, 16);
    sceneGeos.push(bumperGeo);
    const bumperMesh = new THREE.Mesh(bumperGeo, bumperMat);
    bumperMesh.rotation.z = Math.PI / 2;
    bumperMesh.position.x = -1.305;

    cueGroup.add(tipMesh, ferruleMesh, shaftMesh, jointMesh, buttMesh, bumperMesh);
    scene.add(cueGroup);

    // Fungsi pembaruan tekstur & warna meja/stik secara langsung saat pemain mengganti skin di Toko
    applySkinFnRef.current = () => {
      const tItem = POOL_TABLES.find((t) => t.id === skinRef.current.tableId) || POOL_TABLES[0];
      const cItem = POOL_CUES.find((c) => c.id === skinRef.current.cueId) || POOL_CUES[0];

      const nextFelt = createFeltTexture(renderer, tItem.feltBaseHex, tItem.feltHiHex, skinRef.current.decalId);
      const nextWood = createWoodTexture(renderer, tItem.woodHex, tItem.woodGrainHex);
      const nextCueButt = createPoolCueButtTexture(renderer, cItem);

      feltMat.map = nextFelt;
      feltMat.needsUpdate = true;
      woodMat.map = nextWood;
      woodMat.needsUpdate = true;
      cushionMat.color.setHex(tItem.cushionHex);
      pocketTrimMat.color.set(tItem.pocketTrimHex);

      tipMat.color.set(cItem.tipHex);
      shaftMat.color.set(cItem.shaftHex);
      jointMat.color.set(cItem.ringHex);
      buttMat.map = nextCueButt;
      buttMat.needsUpdate = true;

      feltTex.dispose();
      woodTex.dispose();
      cueButtTex.dispose();
      feltTex = nextFelt;
      woodTex = nextWood;
      cueButtTex = nextCueButt;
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

    const ghostRingMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const ghostRing = new THREE.Mesh(
      new THREE.RingGeometry(BALL_R * 0.78, BALL_R * 1.14, 28),
      ghostRingMat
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

    const updateAimFromPoint = (pt: THREE.Vector3, mode: 'aim' | 'placeCue', commitState = false) => {
      const st = stateRef.current;
      const clampedX = Math.max(-1.08, Math.min(1.08, pt.x));
      const clampedZ = Math.max(-0.52, Math.min(0.52, pt.z));

      aimActiveRef.current = true;

      if (mode === 'placeCue' && st.ballInHand) {
        const nextPos = { x: clampedX, z: clampedZ };
        cuePlacementRef.current = nextPos;
        if (commitState) setCuePlacement(nextPos);
        return;
      }

      const cue = st.balls.find((b) => b.id === 0);
      if (!cue) return;
      const cx = st.ballInHand ? cuePlacementRef.current.x : cue.x;
      const cz = st.ballInHand ? cuePlacementRef.current.z : cue.z;
      if (Math.hypot(pt.x - cx, pt.z - cz) < 0.022) return;
      const ang = Math.atan2(pt.z - cz, pt.x - cx);
      aimAngleRef.current = ang;
      if (commitState) setAimAngle(ang);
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
      updateAimFromPoint(pt, activeDragMode, false);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activeDragMode === 'none') return;
      const pt = getHitOnFelt(e);
      if (pt) updateAimFromPoint(pt, activeDragMode, false);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activeDragMode !== 'none') {
        if (activeDragMode === 'placeCue') {
          setCuePlacement({ ...cuePlacementRef.current });
        } else {
          setAimAngle(aimAngleRef.current);
        }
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
      isPortraitTableRef.current = w < h;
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
        if (status === gl.UNSIGNALED) frameId = window.setTimeout(poll, 2);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = requestAnimationFrame(cb);
        }
      };
      frameId = requestAnimationFrame(poll);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.033);

      const st = stateRef.current;
      let frameA = st.balls;
      let frameB = st.balls;
      let alpha = 0;

      // Interpolasi 60fps berbasis waktu nyata (performance.now) agar bola tidak pernah melambat/macet saat FPS turun
      if (animRef.current.playing) {
        const frames = animRef.current.frames;
        if (frames.length <= 1) {
          animRef.current.playing = false;
          setIsAnimating(false);
        } else {
          animRef.current.elapsedSec = Math.max(0, (performance.now() - animRef.current.startMs) / 1000);
          const fIdx = animRef.current.elapsedSec * 60;
          const lastIdx = frames.length - 1;
          const clampedIdx = Math.min(lastIdx, Math.max(0, fIdx));
          const idx0 = Math.floor(clampedIdx);
          const idx1 = Math.min(lastIdx, idx0 + 1);
          frameA = frames[idx0];
          frameB = frames[idx1];
          alpha = clampedIdx - idx0;

          if (idx0 > animRef.current.lastAudioIdx) {
            const startStep = Math.max(1, animRef.current.lastAudioIdx + 1);
            let clacksThisTick = 0;
            for (let k = startStep; k <= idx0; k++) {
              const prevF = frames[k - 1];
              const currF = frames[k];
              const prev2F = k >= 2 ? frames[k - 2] : null;
              if (!prevF || !currF) continue;

              for (let i = 0; i < currF.length; i++) {
                const cb = currF[i];
                const pb = prevF[i];
                if (pb && !pb.pocketed && cb.pocketed) {
                  playPoolPocket();
                  if (!dropAnimsRef.current.has(cb.id)) {
                    let nearPx = pb.x;
                    let nearPz = pb.z;
                    let bestD = Infinity;
                    for (const [px, pz] of pocketCoords) {
                      const d = Math.hypot(pb.x - px, pb.z - pz);
                      if (d < bestD) {
                        bestD = d;
                        nearPx = px;
                        nearPz = pz;
                      }
                    }
                    dropAnimsRef.current.set(cb.id, {
                      startMs: performance.now(),
                      px: nearPx,
                      pz: nearPz,
                    });
                  }
                }

                if (prev2F && !cb.pocketed && pb && !pb.pocketed && !prev2F[i]?.pocketed) {
                  const p2b = prev2F[i];
                  const vx1 = (pb.x - p2b.x) * 60;
                  const vx2 = (cb.x - pb.x) * 60;
                  const vz1 = (pb.z - p2b.z) * 60;
                  const vz2 = (cb.z - pb.z) * 60;
                  const nearRailX = Math.abs(cb.x) >= FELT_HALF_W - BALL_R * 0.45 && vx1 * vx2 < -0.04;
                  const nearRailZ = Math.abs(cb.z) >= FELT_HALF_H - BALL_R * 0.45 && vz1 * vz2 < -0.04;
                  if (nearRailX || nearRailZ) {
                    const lastHit = animRef.current.railCooldown.get(cb.id) ?? -99;
                    if (k - lastHit > 7) {
                      animRef.current.railCooldown.set(cb.id, k);
                      const spd = Math.hypot(vx1, vz1);
                      playPoolRailBounce(Math.min(1, Math.max(0.18, spd / 3.2)));
                    }
                  }
                }
              }

              if (clacksThisTick < 3) {
                for (let i = 0; i < currF.length; i++) {
                  const a = currF[i];
                  const pa = prevF[i];
                  if (a.pocketed || !pa || pa.pocketed) continue;
                  for (let j = i + 1; j < currF.length; j++) {
                    const b = currF[j];
                    const pb = prevF[j];
                    if (b.pocketed || !pb || pb.pocketed) continue;
                    const distNow = Math.hypot(a.x - b.x, a.z - b.z);
                    const distPrev = Math.hypot(pa.x - pb.x, pa.z - pb.z);
                    if (distNow <= BALL_R * 2.15 && (distPrev > BALL_R * 2.02 || k === 1)) {
                      const key = `${a.id}-${b.id}`;
                      const lastPair = animRef.current.pairCooldown.get(key) ?? -99;
                      if (k - lastPair > 5) {
                        animRef.current.pairCooldown.set(key, k);
                        const relSpd = Math.hypot((a.x - pa.x) - (b.x - pb.x), (a.z - pa.z) - (b.z - pb.z)) * 60;
                        if (relSpd > 0.14) {
                          playPoolClack(Math.min(1, Math.max(0.2, relSpd / 3.4)));
                          clacksThisTick++;
                          if (clacksThisTick >= 3) break;
                        }
                      }
                    }
                  }
                  if (clacksThisTick >= 3) break;
                }
              }
            }
            animRef.current.lastAudioIdx = idx0;
          }

          if (fIdx >= lastIdx) {
            animRef.current.playing = false;
            setIsAnimating(false);
          }
        }
      }

      const refSeat = mySeatRef.current !== null && st.activeSeats.includes(mySeatRef.current)
        ? mySeatRef.current
        : (st.activeSeats[0] ?? 0);
      const refGroup = st.seatGroups[refSeat] ?? null;
      const otherSeat = st.activeSeats.find((s) => s !== refSeat);
      const otherGroup = otherSeat !== undefined ? (st.seatGroups[otherSeat] ?? null) : null;
      const myGroupCleared =
        refGroup !== null &&
        !frameA.some(
          (b) =>
            !b.pocketed &&
            ((refGroup === 'solids' && b.id >= 1 && b.id <= 7) ||
              (refGroup === 'stripes' && b.id >= 9 && b.id <= 15))
        );
      const enemyGroupCleared =
        otherGroup !== null &&
        !frameA.some(
          (b) =>
            !b.pocketed &&
            ((otherGroup === 'solids' && b.id >= 1 && b.id <= 7) ||
              (otherGroup === 'stripes' && b.id >= 9 && b.id <= 15))
        );
      const nineLow =
        st.mode === '9ball'
          ? frameA.filter((b) => b.id >= 1 && b.id <= 9 && !b.pocketed).sort((a, b) => a.id - b.id)[0]?.id ?? null
          : null;

      // Sembunyikan bola yang masuk lubang dengan animasi jatuh mulus lalu tampilkan di rel kembalian kanan
      let returnSlot = 0;
      const nowPerf = performance.now();
      for (let id = 0; id <= 15; id++) {
        const mesh = ballMeshes.get(id);
        const sh = ballShadows.get(id);
        const oRing = ownerRings.get(id);
        const retMesh = returnBallMeshes.get(id);
        if (!mesh || !sh) continue;
        const ba = frameA.find((b) => b.id === id);
        if (!ba || ba.pocketed) {
          const drop = dropAnimsRef.current.get(id);
          const dropElapsed = drop ? (nowPerf - drop.startMs) / 145 : 99;
          if (drop && dropElapsed < 1) {
            mesh.visible = true;
            mesh.scale.setScalar(1 - dropElapsed * 0.42);
            mesh.position.set(
              mesh.position.x + (drop.px - mesh.position.x) * 0.35,
              BALL_Y - dropElapsed * 0.038,
              mesh.position.z + (drop.pz - mesh.position.z) * 0.35
            );
            sh.visible = false;
          } else {
            mesh.visible = false;
            mesh.scale.setScalar(1);
            sh.visible = false;
          }
          if (oRing) oRing.mesh.visible = false;
          if (retMesh && ba && ba.pocketed && id >= 1) {
            retMesh.visible = true;
            retMesh.position.set(1.318, TABLE_Y + 0.005, 0.49 - returnSlot * (BALL_R * 1.78));
            returnSlot++;
          } else if (retMesh) {
            retMesh.visible = false;
          }
          continue;
        }
        if (retMesh) retMesh.visible = false;
        mesh.scale.setScalar(1);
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
        if (dist > 0.000005 && dist < 0.5) {
          _axis.set(_vecB.z, 0, -_vecB.x).normalize();
          _quat.setFromAxisAngle(_axis, dist / BALL_R);
          mesh.quaternion.premultiply(_quat);
        }
        mesh.position.copy(_vecA);
        sh.position.set(bx, TABLE_Y + 0.0014, bz);
        if (oRing) oRing.mesh.visible = false;
      }

      const cueMesh = ballMeshes.get(0);
      const isTurnNow = mySeatRef.current !== null && st.currentSeat === mySeatRef.current && st.winnerSeat === null;
      const showCue = !animRef.current.playing && st.winnerSeat === null && cueMesh && cueMesh.visible && isTurnNow;
      const showAimGuides = Boolean(showCue && aimActiveRef.current);

      let highlightId = hintBallIdRef.current;
      if (highlightId === null && showAimGuides && easyModeRef.current) {
        highlightId = getPoolHintShot(st, mySeatRef.current!)?.ballId ?? null;
      }
      const hBall = highlightId !== null ? frameA.find((b) => b.id === highlightId && !b.pocketed) : null;
      if (hBall && showAimGuides) {
        targetHighlightRing.position.set(hBall.x, TABLE_Y + 0.006, hBall.z);
        targetHighlightRing.visible = true;
      } else {
        targetHighlightRing.visible = false;
      }

      cueGroup.visible = Boolean(showCue);
      aimBeam.visible = showAimGuides;
      aimLine.visible = showAimGuides;
      ghostRing.visible = showAimGuides;

      if (cueStrikeRef.current > 0) {
        cueStrikeRef.current = Math.max(0, cueStrikeRef.current - dt);
      }

      if (showCue && cueMesh) {
        const ang = aimAngleRef.current;
        const strikeForward = cueStrikeRef.current > 0 ? Math.sin((cueStrikeRef.current / 0.14) * Math.PI) * 0.08 : 0;
        const pullBack = Math.max(0.015, 0.04 + powerRef.current * 0.24 - strikeForward);
        const cx = cueMesh.position.x;
        const cz = cueMesh.position.z;

        cueGroup.position.set(cx - Math.cos(ang) * pullBack, BALL_Y + 0.015, cz - Math.sin(ang) * pullBack);
        cueGroup.rotation.set(0, -ang, -0.045);

        if (showAimGuides) {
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

          // Garis pinggir Hijau (KITA) / Merah (MUSUH) HANYA muncul pada 1 bola yang sedang dibidik
          let targetIsEnemy = false;
          if (preview.hitBallId !== null) {
            if (st.mode === '9ball') {
              targetIsEnemy = nineLow !== null && preview.hitBallId !== nineLow;
            } else if (refGroup !== null) {
              const hId = preview.hitBallId;
              const isOurs =
                (refGroup === 'solids' && hId >= 1 && hId <= 7) ||
                (refGroup === 'stripes' && hId >= 9 && hId <= 15) ||
                (hId === 8 && myGroupCleared);
              targetIsEnemy = !isOurs;
            } else {
              targetIsEnemy = preview.hitBallId === 8;
            }

            const targetedRing = ownerRings.get(preview.hitBallId);
            const targetedMesh = ballMeshes.get(preview.hitBallId);
            if (targetedRing && targetedMesh && targetedMesh.visible) {
              targetedRing.mesh.visible = true;
              targetedRing.mesh.position.set(targetedMesh.position.x, TABLE_Y + 0.0032, targetedMesh.position.z);
              targetedRing.mat.color.setHex(targetIsEnemy ? 0xef4444 : 0x22c55e);
              targetedRing.mat.opacity = 0.98;
            }
          }

          ghostRingMat.color.setHex(
            preview.hitBallId !== null ? (targetIsEnemy ? 0xef4444 : 0x22c55e) : 0xfef08a
          );
          deflectBeamMat.color.setHex(targetIsEnemy ? 0xef4444 : 0x22c55e);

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
      floorTex.dispose();
      cueButtTex.dispose();
      feltMat.dispose();
      cushionMat.dispose();
      woodMat.dispose();
      pocketTrimMat.dispose();
      returnRailMat.dispose();
      tipMat.dispose();
      ferruleMat.dispose();
      shaftMat.dispose();
      jointMat.dispose();
      buttMat.dispose();
      bumperMat.dispose();
      pearlGlowMat.dispose();
      pocketMat.dispose();
      pocketWellMat.dispose();
      pocketLeatherMat.dispose();
      floorMat.dispose();
      sceneGeos.forEach((g) => g.dispose());
      ballGeo.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      targetRingGeo.dispose();
      targetRingMat.dispose();
      ownerRingGeo.dispose();
      ownerRings.forEach((r) => r.mat.dispose());
      ghostRingMat.dispose();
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

  useEffect(() => {
    const clearAllDrags = () => {
      powerDragRef.current = false;
      if (nudgeIntervalRef.current !== null) {
        window.clearInterval(nudgeIntervalRef.current);
        nudgeIntervalRef.current = null;
      }
    };
    window.addEventListener('blur', clearAllDrags);
    window.addEventListener('pointerup', clearAllDrags);
    return () => {
      clearAllDrags();
      window.removeEventListener('blur', clearAllDrags);
      window.removeEventListener('pointerup', clearAllDrags);
    };
  }, []);

  const stopNudgeHold = () => {
    if (nudgeIntervalRef.current !== null) {
      window.clearInterval(nudgeIntervalRef.current);
      nudgeIntervalRef.current = null;
    }
    setAimAngle(aimAngleRef.current);
  };

  const nudgeAim = (deltaRad: number) => {
    if (!isMyTurn || isAnimating) return;
    aimActiveRef.current = true;
    aimAngleRef.current += deltaRad;
    setAimAngle(aimAngleRef.current);
  };

  const aimCardinalScreen = (screenTheta: number) => {
    if (!isMyTurn || isAnimating) return;
    const worldAngle = isPortraitTableRef.current ? Math.PI / 2 + screenTheta : screenTheta;
    aimActiveRef.current = true;
    aimAngleRef.current = worldAngle;
    setAimAngle(worldAngle);
  };

  const startNudgeHold = (deltaRad: number) => {
    if (!isMyTurn || isAnimating) return;
    stopNudgeHold();
    nudgeAim(deltaRad);
    nudgeIntervalRef.current = window.setInterval(() => {
      if (!aimActiveRef.current) aimActiveRef.current = true;
      aimAngleRef.current += deltaRad * 0.65;
    }, 32);
  };

  const updateSliderVisualDom = (val: number) => {
    powerRef.current = val;
    if (sliderMaskRef.current) {
      sliderMaskRef.current.style.height = `${(1 - val) * 100}%`;
    }
    if (sliderStickRef.current) {
      sliderStickRef.current.style.transform = `translateY(${val * 34}%)`;
    }
    if (sliderPercentRef.current) {
      sliderPercentRef.current.textContent = val > 0.04 ? `${Math.round(val * 100)}%` : 'GESER';
    }
  };

  const fireShot = (chosenPower: number) => {
    if (!isMyTurn || isAnimating) return;
    const clamped = Math.max(0.16, Math.min(1, chosenPower));
    aimActiveRef.current = false;
    cueStrikeRef.current = 0.14;
    updateSliderVisualDom(0);
    setPullPower(0);
    onAction({
      type: 'shot',
      angle: aimAngleRef.current,
      power: clamped,
      cuePos: poolState.ballInHand ? cuePlacementRef.current : undefined,
    });
  };

  /** Menggeser stik ke bawah untuk menarik kekuatan, lalu otomatis lepas tembak saat dilepas. */
  const updatePowerFromPointer = (clientY: number): number => {
    const el = stickSliderRef.current;
    if (!el || !isMyTurn || isAnimating) return powerRef.current;
    const rect = el.getBoundingClientRect();
    const ratio = (clientY - rect.top) / Math.max(rect.height, 1);
    const clamped = Number(Math.max(0, Math.min(1, ratio)).toFixed(3));
    aimActiveRef.current = true;
    updateSliderVisualDom(clamped);
    return clamped;
  };

  const seatA = poolState.activeSeats?.[0] ?? 0;
  const seatB = poolState.activeSeats?.[1] ?? 1;
  const myBarSeat = mySeat !== null && poolState.activeSeats.includes(mySeat) ? mySeat : seatA;
  const enemyBarSeat = poolState.activeSeats.find((s) => s !== myBarSeat) ?? seatB;

  const myPlayer = players.find((p) => p.seatIndex === myBarSeat);
  const enemyPlayer = players.find((p) => p.seatIndex === enemyBarSeat);

  const myGroup = poolState.seatGroups?.[myBarSeat] ?? null;
  const enemyGroup = poolState.seatGroups?.[enemyBarSeat] ?? null;

  const isBallPocketed = (id: number) => Boolean(poolState.balls.find((b) => b.id === id)?.pocketed);

  const myGroupIds = myGroup === 'stripes' ? [9, 10, 11, 12, 13, 14, 15] : [1, 2, 3, 4, 5, 6, 7];
  const enemyGroupIds = enemyGroup === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
  const myGroupCleared = myGroup !== null && myGroupIds.every((id) => isBallPocketed(id));
  const myRemainingCount = myGroupIds.filter((id) => !isBallPocketed(id)).length;
  const enemyRemainingCount = enemyGroupIds.filter((id) => !isBallPocketed(id)).length;

  const modeLabel =
    poolState.mode === '9ball'
      ? '9 BALL'
      : poolState.mode === 'tournament'
        ? poolState.tournament?.roundName || 'TURNAMEN'
        : '8 BALL';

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
          ? `${activeTurnPlayer.displayName} membidik...`
          : 'Giliran lawan...'
        : poolState.ballInHand
          ? 'Geser bola putih, arahkan panah, tarik & lepas stik'
          : lowestNine
            ? `Target Bola #${lowestNine} — Tarik & lepas stik kiri`
            : myGroupCleared
              ? 'Masukkan Bola #8 (Hitam)'
              : 'Bidik dengan panah lalu tarik & lepas stik kiri';

  const equippedCue = POOL_CUES.find((c) => c.id === cueId) || POOL_CUES[0];

  return (
    <div className="relative flex h-full w-full flex-row overflow-hidden bg-[#05070b]">
      {/* Panel Sisi Kiri: Sisa Bola + Pengarah Tanda Panah Saja + Stik Tarik-Lepas Panjang */}
      <aside className="z-20 flex w-[92px] sm:w-[116px] shrink-0 flex-col justify-between gap-1.5 border-r border-white/10 bg-[#0b1120] p-1.5 text-white overflow-y-auto">
        {/* Bagian Atas: Mode & Sisa Bola KITA vs MUSUH */}
        <div className="flex flex-col gap-1 shrink-0">
          <div className="rounded-lg border border-amber-300/35 bg-gradient-to-r from-[#7e22ce]/85 to-[#581c87]/90 px-1 py-0.5 text-center">
            <div className="text-[8px] sm:text-[9px] font-black tracking-wider text-amber-200 truncate">
              {modeLabel}
            </div>
            {poolState.potAmount > 0 && (
              <div className="text-[8px] font-bold text-white font-mono-num">
                {poolState.potAmount.toLocaleString('id-ID')}
              </div>
            )}
          </div>

          {poolState.mode === '9ball' ? (
            <div className="rounded-xl border border-white/12 bg-[#121a2f] p-1 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <PlayerAvatar
                  displayName={myPlayer?.displayName || 'Kita'}
                  avatarColor={myPlayer?.avatarColor}
                  avatarUrl={myPlayer?.avatarUrl}
                  isBot={myPlayer?.isBot}
                  size="xs"
                  highlightRing="self"
                />
                <PlayerAvatar
                  displayName={enemyPlayer?.displayName || 'Musuh'}
                  avatarColor={enemyPlayer?.avatarColor}
                  avatarUrl={enemyPlayer?.avatarUrl}
                  isBot={enemyPlayer?.isBot}
                  size="xs"
                  highlightRing="enemy"
                />
              </div>
              <div className="grid grid-cols-3 gap-0.5 justify-items-center">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => (
                  <MiniPoolBall
                    key={id}
                    id={id}
                    pocketed={isBallPocketed(id)}
                    highlight={lowestNine === id}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {/* Bola KITA (Hijau) */}
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/35 p-1">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <div className="flex items-center gap-1 min-w-0">
                    <PlayerAvatar
                      displayName={myPlayer?.displayName || 'Kita'}
                      avatarColor={myPlayer?.avatarColor}
                      avatarUrl={myPlayer?.avatarUrl}
                      isBot={myPlayer?.isBot}
                      size="xs"
                      highlightRing="self"
                    />
                    <span className="text-[8px] font-black text-emerald-300 truncate">KITA</span>
                  </div>
                  <span className="text-[9px] font-black text-emerald-300 font-mono-num">
                    {myRemainingCount}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-0.5 justify-items-center">
                  {myGroupIds.map((id) => (
                    <MiniPoolBall
                      key={id}
                      id={id}
                      pocketed={isBallPocketed(id)}
                      highlight={myGroup !== null && !isBallPocketed(id)}
                    />
                  ))}
                  {myGroup !== null && (
                    <MiniPoolBall
                      id={8}
                      pocketed={isBallPocketed(8)}
                      highlight={myGroupCleared && !isBallPocketed(8)}
                    />
                  )}
                </div>
              </div>

              {/* Bola MUSUH / BOT (Merah) */}
              <div className="rounded-xl border border-rose-400/35 bg-rose-950/35 p-1">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <div className="flex items-center gap-1 min-w-0">
                    <PlayerAvatar
                      displayName={enemyPlayer?.displayName || 'Musuh'}
                      avatarColor={enemyPlayer?.avatarColor}
                      avatarUrl={enemyPlayer?.avatarUrl}
                      isBot={enemyPlayer?.isBot}
                      size="xs"
                      highlightRing="enemy"
                    />
                    <span className="text-[8px] font-black text-rose-300 truncate">
                      {enemyPlayer?.isBot ? 'BOT' : 'MSH'}
                    </span>
                  </div>
                  <span className="text-[9px] font-black text-rose-300 font-mono-num">
                    {enemyRemainingCount}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-0.5 justify-items-center">
                  {enemyGroupIds.map((id) => (
                    <MiniPoolBall key={id} id={id} pocketed={isBallPocketed(id)} />
                  ))}
                  {enemyGroup !== null && (
                    <MiniPoolBall id={8} pocketed={isBallPocketed(8)} />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bagian Tengah Kiri: Tombol Pengarah Stik Tanda Panah Saja */}
        <div className="shrink-0 rounded-xl border border-cyan-400/25 bg-[#121a2f] p-1">
          <div className="grid w-full grid-cols-3 gap-1">
            <div />
            <button
              type="button"
              disabled={!isMyTurn || isAnimating}
              onClick={() => aimCardinalScreen(-Math.PI / 2)}
              aria-label="Panah atas"
              className="flex h-8 items-center justify-center rounded-lg border border-cyan-400/35 bg-[#1e293b] text-cyan-200 hover:border-cyan-400 active:bg-cyan-600/35 disabled:opacity-35"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <div />

            <button
              type="button"
              disabled={!isMyTurn || isAnimating}
              onPointerDown={() => startNudgeHold(-0.025)}
              onPointerUp={stopNudgeHold}
              onPointerLeave={stopNudgeHold}
              onPointerCancel={stopNudgeHold}
              aria-label="Panah kiri"
              className="flex h-8 items-center justify-center rounded-lg border border-white/20 bg-[#1e293b] text-cyan-200 hover:border-cyan-400 active:bg-cyan-600/35 disabled:opacity-35"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={!isMyTurn || isAnimating}
              onClick={() => aimCardinalScreen(Math.PI / 2)}
              aria-label="Panah bawah"
              className="flex h-8 items-center justify-center rounded-lg border border-white/20 bg-[#1e293b] text-cyan-200 hover:border-cyan-400 active:bg-cyan-600/35 disabled:opacity-35"
            >
              <ArrowDown className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={!isMyTurn || isAnimating}
              onPointerDown={() => startNudgeHold(0.025)}
              onPointerUp={stopNudgeHold}
              onPointerLeave={stopNudgeHold}
              onPointerCancel={stopNudgeHold}
              aria-label="Panah kanan"
              className="flex h-8 items-center justify-center rounded-lg border border-white/20 bg-[#1e293b] text-cyan-200 hover:border-cyan-400 active:bg-cyan-600/35 disabled:opacity-35"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Bagian Bawah Kiri: Tombol Stik Tarik-Lepas Panjang (Cukup Geser ke Bawah & Lepas untuk Menembak) */}
        <div className="flex flex-1 min-h-[195px] flex-col items-center gap-1.5 rounded-xl border border-white/15 bg-[#121a2f] p-1.5">
          <div
            ref={sliderPercentRef}
            className="text-[9px] font-black tracking-wide text-amber-300 font-mono-num"
          >
            {pullPower > 0.04 ? `${Math.round(pullPower * 100)}%` : 'GESER'}
          </div>

          <div
            ref={stickSliderRef}
            onPointerDown={(e) => {
              if (!isMyTurn || isAnimating) return;
              powerDragRef.current = true;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              updatePowerFromPointer(e.clientY);
            }}
            onPointerMove={(e) => {
              if (!powerDragRef.current && e.buttons !== 1) return;
              updatePowerFromPointer(e.clientY);
            }}
            onPointerUp={(e) => {
              if (powerDragRef.current) {
                powerDragRef.current = false;
                try {
                  e.currentTarget.releasePointerCapture?.(e.pointerId);
                } catch {
                  // abaikan
                }
                const releasedPower = powerRef.current;
                if (releasedPower >= 0.12) {
                  fireShot(releasedPower);
                } else {
                  updateSliderVisualDom(0);
                  setPullPower(0);
                }
              }
            }}
            onPointerCancel={() => {
              powerDragRef.current = false;
              updateSliderVisualDom(0);
              setPullPower(0);
            }}
            className={`relative flex-1 min-h-[155px] w-11 rounded-full border-2 border-white/35 bg-gradient-to-b from-[#22c55e] via-[#eab308] to-[#dc2626] touch-none overflow-hidden flex justify-center shadow-[inset_0_2px_10px_rgba(0,0,0,0.65)] ${
              isMyTurn && !isAnimating ? 'cursor-ns-resize' : 'opacity-45 cursor-not-allowed'
            }`}
            title="Geser stik ke bawah lalu lepas untuk menembak"
          >
            <div
              ref={sliderMaskRef}
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/58"
              style={{ height: '100%' }}
            />
            <div
              ref={sliderStickRef}
              className="pointer-events-none relative z-10 flex w-2.5 flex-col items-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
              style={{
                height: '66%',
                transform: 'translateY(0%)',
              }}
            >
              <div className="h-1.5 w-1.5 rounded-t-full" style={{ backgroundColor: equippedCue.tipHex }} />
              <div className="h-2 w-1.5 bg-white" />
              <div className="w-1.5 flex-1" style={{ backgroundColor: equippedCue.shaftHex }} />
              <div className="h-1.5 w-2" style={{ backgroundColor: equippedCue.ringHex }} />
              <div className="h-12 w-2 rounded-b-sm" style={{ backgroundColor: equippedCue.buttHex }} />
            </div>
          </div>

          {onOpenShop && (
            <button
              type="button"
              onClick={onOpenShop}
              title="Pilih Stik & Meja Biliar"
              className="flex h-7 w-full shrink-0 items-center justify-center gap-1 rounded-lg border border-white/25 bg-[#1e293b] text-[9px] font-bold text-amber-300 hover:border-amber-400 transition-colors"
            >
              <Palette className="h-3.5 w-3.5" />
              <span>Stik</span>
            </button>
          )}
        </div>
      </aside>

      {/* Viewport Meja 3D Kanan — Bersih Tanpa Tertutup Bar Bola atau Kontrol */}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        <div ref={mountRef} className="h-full w-full touch-none" />

        <GameOverlayChrome
          turnHint={turnHint}
          subInfo={
            myGroup === null && poolState.mode !== '9ball'
              ? 'Meja terbuka'
              : 'Hijau = Kita · Merah = Musuh'
          }
          isMyTurn={isMyTurn}
          isFinished={poolState.winnerSeat !== null}
          eventBanner={eventBanner}
        />
      </div>
    </div>
  );
};
