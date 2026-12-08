import React, { useEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import * as THREE from 'three';
import { GraphicsQuality, RoomPlayer, SnakesState } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { lockTopDownCamera } from '../utils/cameraFit';
import { playChime, playDiceRattle, playWoodTap } from '../utils/soundFx';
import {
  createDiceFaceTexture,
  createSnakeSkinTexture,
  createStudioScene,
  createWoodTexture,
  StudioRig,
} from '../utils/threeSetup';

interface SnakesLadders3DGameProps {
  snakesState: SnakesState;
  players?: RoomPlayer[];
  mySeat: number | null;
  graphicsQuality: GraphicsQuality;
  easyMode: boolean;
  hintSignal?: number;
  onAction: (action: Record<string, unknown>) => void;
}

const BOARD_SIZE = 2.5;
const CELL = BOARD_SIZE / 10;
const HALF = BOARD_SIZE / 2;
const BOARD_Y = 0.08;

const SEAT_COLORS = [0xef4444, 0x22c55e, 0xf59e0b, 0x3b82f6];
const SEAT_HEX = ['#ef4444', '#22c55e', '#f59e0b', '#3b82f6'];
const SEAT_NAMES = ['Merah', 'Hijau', 'Kuning', 'Biru'];
const SEAT_PAWN_LABELS = ['👑 Mahkota', '💎 Kristal', '🛡️ Perisai', '🚀 Menara'];
const SNAKE_SKIN_PALETTES: Array<[string, string]> = [
  ['#15803d', '#86efac'],
  ['#be123c', '#fda4af'],
  ['#4338ca', '#a5b4fc'],
  ['#c2410c', '#fdba74'],
  ['#0369a1', '#7dd3fc'],
  ['#7e22ce', '#d8b4fe'],
  ['#a21caf', '#f0abfc'],
  ['#4d7c0f', '#bef264'],
];

/** Mengubah nomor petak Ular Tangga (1..100) menjadi koordinat 3D dunia (x, z) zig-zag. */
function tileToXZ(tile: number): [number, number] {
  const safe = Math.max(1, Math.min(100, tile));
  const idx = safe - 1;
  const rowFromBottom = Math.floor(idx / 10);
  const colInRow = idx % 10;
  const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
  return [(col - 4.5) * CELL, (4.5 - rowFromBottom) * CELL];
}

/** Membuat tekstur papan Ular Tangga 10x10 resolusi tinggi bernuansa klasik hangat. */
function createSnakesBoardTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const cellPx = 1024 / 10;
  const tilePalette = ['#f4ecd8', '#d5e4cf', '#f3dec3', '#d5e3ed'];

  for (let tile = 1; tile <= 100; tile++) {
    const idx = tile - 1;
    const rowFromBottom = Math.floor(idx / 10);
    const colInRow = idx % 10;
    const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
    const x = col * cellPx;
    const y = (9 - rowFromBottom) * cellPx;

    if (tile === 1) {
      ctx.fillStyle = '#bfe3ca';
    } else if (tile === 100) {
      ctx.fillStyle = '#f8df8c';
    } else {
      ctx.fillStyle = tilePalette[(rowFromBottom + col) % tilePalette.length];
    }
    ctx.fillRect(x, y, cellPx, cellPx);

    ctx.strokeStyle = 'rgba(30, 41, 59, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, cellPx - 2, cellPx - 2);

    ctx.fillStyle = tile === 100 ? '#78350f' : tile === 1 ? '#065f46' : '#1e293b';
    ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(String(tile), x + 9, y + 8);

    if (tile === 1) {
      ctx.fillStyle = '#065f46';
      ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MULAI', x + cellPx / 2, y + cellPx * 0.65);
    } else if (tile === 100) {
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('JUARA', x + cellPx / 2, y + cellPx * 0.65);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/**
 * Membuat pion 3D Ular Tangga dengan bentuk berbeda per kursi
 * serta pedestal KITA (Hijau Zamrud) vs MUSUH (Merah) yang sangat mudah dibedakan.
 */
function createSnakesPawnGroup(seat: number): {
  group: THREE.Group;
  bodyMat: THREE.MeshPhysicalMaterial;
  pedMat: THREE.MeshBasicMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: SEAT_COLORS[seat % 4],
    roughness: 0.18,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    metalness: 0.55,
    roughness: 0.25,
  });
  const pedMat = new THREE.MeshBasicMaterial({
    color: SEAT_COLORS[seat % 4],
    side: THREE.DoubleSide,
  });
  mats.push(bodyMat, trimMat, pedMat);

  const pedGeo = new THREE.RingGeometry(0.056, 0.078, 24);
  const discGeo = new THREE.CylinderGeometry(0.054, 0.058, 0.016, 22);
  geos.push(pedGeo, discGeo);

  const ped = new THREE.Mesh(pedGeo, pedMat);
  ped.rotation.x = -Math.PI / 2;
  ped.position.y = 0.003;

  const disc = new THREE.Mesh(discGeo, bodyMat);
  disc.position.y = 0.009;
  disc.castShadow = true;
  group.add(ped, disc);

  if (seat === 0) {
    // Kursi 0: Mahkota Raja
    const bodyGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.085, 20);
    const tipGeo = new THREE.ConeGeometry(0.015, 0.04, 8);
    const orbGeo = new THREE.SphereGeometry(0.016, 10, 10);
    geos.push(bodyGeo, tipGeo, orbGeo);

    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.06;
    body.castShadow = true;
    group.add(body);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const tip = new THREE.Mesh(tipGeo, trimMat);
      tip.position.set(Math.cos(a) * 0.025, 0.116, Math.sin(a) * 0.025);
      group.add(tip);
    }
    const orb = new THREE.Mesh(orbGeo, trimMat);
    orb.position.y = 0.125;
    group.add(orb);
  } else if (seat === 1) {
    // Kursi 1: Kristal Berlian
    const spireGeo = new THREE.CylinderGeometry(0.022, 0.042, 0.075, 6);
    const gemGeo = new THREE.OctahedronGeometry(0.036, 0);
    geos.push(spireGeo, gemGeo);

    const spire = new THREE.Mesh(spireGeo, bodyMat);
    spire.position.y = 0.054;
    spire.castShadow = true;

    const gem = new THREE.Mesh(gemGeo, trimMat);
    gem.position.y = 0.125;
    gem.castShadow = true;
    group.add(spire, gem);
  } else if (seat === 2) {
    // Kursi 2: Perisai Bintang
    const colGeo = new THREE.BoxGeometry(0.06, 0.095, 0.032);
    const capGeo = new THREE.SphereGeometry(0.028, 12, 10);
    geos.push(colGeo, capGeo);

    const col = new THREE.Mesh(colGeo, bodyMat);
    col.position.y = 0.064;
    col.castShadow = true;

    const cap = new THREE.Mesh(capGeo, trimMat);
    cap.position.y = 0.125;
    group.add(col, cap);
  } else {
    // Kursi 3: Menara Roket
    const towerGeo = new THREE.CylinderGeometry(0.03, 0.042, 0.082, 16);
    const coneGeo = new THREE.ConeGeometry(0.036, 0.06, 16);
    geos.push(towerGeo, coneGeo);

    const tower = new THREE.Mesh(towerGeo, bodyMat);
    tower.position.y = 0.058;
    tower.castShadow = true;

    const cone = new THREE.Mesh(coneGeo, trimMat);
    cone.position.y = 0.126;
    cone.castShadow = true;
    group.add(tower, cone);
  }

  return {
    group,
    bodyMat,
    pedMat,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export const SnakesLadders3DGame: React.FC<SnakesLadders3DGameProps> = ({
  snakesState,
  players = [],
  mySeat,
  graphicsQuality,
  easyMode,
  hintSignal = 0,
  onAction,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<StudioRig | null>(null);
  const stateRef = useRef<SnakesState>(snakesState);
  const diceSpinRef = useRef(0);
  const syncPedestalsRef = useRef<(seat: number | null) => void>(() => {});
  const syncPawnColorsRef = useRef<(plist: RoomPlayer[]) => void>(() => {});
  const [eventBanner, setEventBanner] = useState<string | null>(null);

  useEffect(() => {
    syncPedestalsRef.current(mySeat);
  }, [mySeat]);

  useEffect(() => {
    syncPawnColorsRef.current(players);
  }, [players]);

  useEffect(() => {
    if (!hintSignal) return;
    setEventBanner('Tekan LEMPAR DADU — capai Petak 100 lebih dulu!');
    const t = window.setTimeout(() => setEventBanner(null), 2400);
    return () => clearTimeout(t);
  }, [hintSignal]);

  // Deteksi kejadian penting (naik tangga, turun ular, dadu 6, menang)
  useEffect(() => {
    const prev = stateRef.current;
    stateRef.current = snakesState;

    if (snakesState.diceValue !== null && snakesState.statusMessage !== prev.statusMessage) {
      diceSpinRef.current = 0.7;
      playDiceRattle();
    }

    let notice: string | null = null;
    if (snakesState.lastEvent === 'win' && snakesState.winnerSeat !== null) {
      playChime();
      notice = `Pemain ${SEAT_NAMES[snakesState.winnerSeat]} Menang!`;
    } else if (snakesState.lastEvent === 'ladder') {
      playChime();
      notice = 'Naik Tangga!';
    } else if (snakesState.lastEvent === 'snake') {
      playWoodTap();
      notice = 'Awas Turun Ular!';
    } else if (snakesState.lastEvent === 'bonus6') {
      playWoodTap();
      notice = 'Dadu 6! Lempar lagi!';
    } else if (snakesState.lastEvent === 'move' && snakesState.statusMessage !== prev.statusMessage) {
      playWoodTap();
    }

    if (notice) {
      setEventBanner(notice);
      const t = window.setTimeout(() => setEventBanner(null), 2500);
      return () => clearTimeout(t);
    }
  }, [snakesState]);

  useEffect(() => {
    rigRef.current?.applyQuality(graphicsQuality);
  }, [graphicsQuality]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rig = createStudioScene(container, graphicsQuality, {
      bgColor: 0x06080c,
      fogDensity: 0.035,
      cameraFov: 40,
      cameraPos: [0, 3.6, 0],
    });
    rigRef.current = rig;
    const { renderer, scene, camera, isSoftwareGl } = rig;

    const lockSnakesCamera = () => {
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      lockTopDownCamera(camera, w, h, {
        halfWidth: 1.38,
        halfDepth: 1.42,
        boardY: BOARD_Y,
        margin: w < h ? 1.09 : 1.07,
      });
    };

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];

    // Alas lantai hutan & bingkai kayu mahoni meja permainan
    const groundGeo = new THREE.PlaneGeometry(16, 16);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x09130f, roughness: 0.9, metalness: 0.04 });
    disposableGeos.push(groundGeo);
    disposableMats.push(groundMat);
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const woodTex = createWoodTexture(renderer, '#4a2410', '#1e0d05');
    const woodMat = new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.34, clearcoat: 0.5 });
    disposableMats.push(woodMat);
    const frameGeo = new THREE.BoxGeometry(BOARD_SIZE + 0.24, 0.08, BOARD_SIZE + 0.28);
    disposableGeos.push(frameGeo);
    const baseFrame = new THREE.Mesh(frameGeo, woodMat);
    baseFrame.position.set(0, BOARD_Y / 2, 0.02);
    baseFrame.receiveShadow = true;
    baseFrame.castShadow = true;
    scene.add(baseFrame);

    // Dekorasi Batu & Semak Rimba 3D di 4 Sudut Papan + Mahkota Juara di Petak 100
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
    const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
    const bushGeo = new THREE.DodecahedronGeometry(0.056, 1);
    const stoneGeo = new THREE.DodecahedronGeometry(0.042, 0);
    disposableGeos.push(bushGeo, stoneGeo);
    disposableMats.push(leafMat, leafLightMat, stoneMat);

    const cPos = HALF + 0.06;
    for (const [bx, bz] of [[-cPos, -cPos], [cPos, -cPos], [-cPos, cPos], [cPos, cPos]]) {
      const b1 = new THREE.Mesh(bushGeo, leafMat);
      b1.position.set(bx, BOARD_Y + 0.028, bz);
      b1.castShadow = true;
      const b2 = new THREE.Mesh(bushGeo, leafLightMat);
      b2.scale.setScalar(0.72);
      b2.position.set(bx * 0.94, BOARD_Y + 0.045, bz * 0.95);
      const stn = new THREE.Mesh(stoneGeo, stoneMat);
      stn.position.set(bx * 0.91, BOARD_Y + 0.02, bz * 0.99);
      scene.add(b1, b2, stn);
    }

    const [winX, winZ] = tileToXZ(100);
    const crownStarGeo = new THREE.OctahedronGeometry(0.045, 0);
    const crownStarMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
      metalness: 0.85,
      roughness: 0.18,
    });
    disposableGeos.push(crownStarGeo);
    disposableMats.push(crownStarMat);
    const trophy100 = new THREE.Mesh(crownStarGeo, crownStarMat);
    trophy100.position.set(winX + 0.045, BOARD_Y + 0.075, winZ - 0.045);
    scene.add(trophy100);

    const boardTex = createSnakesBoardTexture(renderer);
    const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.56 });
    const boardGeo = new THREE.BoxGeometry(BOARD_SIZE, 0.016, BOARD_SIZE);
    disposableMats.push(boardMat);
    disposableGeos.push(boardGeo);
    const boardTop = new THREE.Mesh(boardGeo, boardMat);
    boardTop.position.y = BOARD_Y + 0.004;
    boardTop.receiveShadow = true;
    scene.add(boardTop);

    // Bangun Tangga Bambu 3D realistis lengkap dengan ikatan tali
    const ladderMat = new THREE.MeshPhysicalMaterial({ color: 0xd99b43, roughness: 0.28, clearcoat: 0.4 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x5c3415, roughness: 0.85 });
    disposableMats.push(ladderMat, ropeMat);
    const upVec = new THREE.Vector3(0, 1, 0);

    for (const ld of snakesState.ladders) {
      const [fx, fz] = tileToXZ(ld.from);
      const [tx, tz] = tileToXZ(ld.to);
      const p1 = new THREE.Vector3(fx, BOARD_Y + 0.026, fz);
      const p2 = new THREE.Vector3(tx, BOARD_Y + 0.026, tz);
      const delta = p2.clone().sub(p1);
      const len = delta.length();
      const dirN = delta.clone().normalize();
      const perp = new THREE.Vector3(-dirN.z, 0, dirN.x).normalize();
      const mid = p1.clone().addScaledVector(delta, 0.5);

      const railGeo = new THREE.CylinderGeometry(0.012, 0.012, len, 10);
      disposableGeos.push(railGeo);
      const railQuat = new THREE.Quaternion().setFromUnitVectors(upVec, dirN);

      for (const side of [-0.048, 0.048]) {
        const rail = new THREE.Mesh(railGeo, ladderMat);
        rail.position.copy(mid).addScaledVector(perp, side);
        rail.quaternion.copy(railQuat);
        rail.castShadow = true;
        scene.add(rail);
      }

      const rungCount = Math.max(4, Math.floor(len / 0.11));
      const rungGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.106, 8);
      const knotGeo = new THREE.SphereGeometry(0.014, 8, 8);
      disposableGeos.push(rungGeo, knotGeo);
      const rungQuat = new THREE.Quaternion().setFromUnitVectors(upVec, perp);

      for (let i = 1; i < rungCount; i++) {
        const t = i / rungCount;
        const centerPt = p1.clone().lerp(p2, t);
        const rung = new THREE.Mesh(rungGeo, ladderMat);
        rung.position.copy(centerPt);
        rung.quaternion.copy(rungQuat);
        rung.castShadow = true;
        scene.add(rung);

        for (const side of [-0.048, 0.048]) {
          const knot = new THREE.Mesh(knotGeo, ropeMat);
          knot.position.copy(centerPt).addScaledVector(perp, side);
          scene.add(knot);
        }
      }
    }

    // Bangun Ular 3D Hidup dengan tekstur kulit bersisik, kepala viper bermata emas & lidah bercabang bergerak
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    const tongueMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const headGeo = new THREE.SphereGeometry(0.033, 16, 12);
    const eyeGeo = new THREE.SphereGeometry(0.0078, 8, 8);
    const pupilGeo = new THREE.SphereGeometry(0.0044, 8, 8);
    const tongueGeo = new THREE.BoxGeometry(0.005, 0.0025, 0.03);
    disposableMats.push(eyeMat, pupilMat, tongueMat);
    disposableGeos.push(headGeo, eyeGeo, pupilGeo, tongueGeo);

    const livingSnakes: Array<{
      headGroup: THREE.Group;
      tongue: THREE.Mesh;
      basePos: THREE.Vector3;
      baseYaw: number;
      phase: number;
    }> = [];

    snakesState.snakes.forEach((sn, idx) => {
      const [fx, fz] = tileToXZ(sn.from);
      const [tx, tz] = tileToXZ(sn.to);
      const pStart = new THREE.Vector3(fx, BOARD_Y + 0.028, fz);
      const pEnd = new THREE.Vector3(tx, BOARD_Y + 0.018, tz);
      const delta = pEnd.clone().sub(pStart);
      const perp = new THREE.Vector3(-delta.z, 0, delta.x).normalize();
      const waveAmp = Math.min(0.16, Math.max(0.08, delta.length() * 0.12));

      const pts: THREE.Vector3[] = [];
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const pt = pStart.clone().lerp(pEnd, t);
        const sideWave = Math.sin(t * Math.PI * 2.5) * waveAmp * (1 - t * 0.25);
        pt.addScaledVector(perp, sideWave);
        pt.y = BOARD_Y + 0.022 + Math.sin(t * Math.PI) * 0.018;
        pts.push(pt);
      }

      const [primaryHex, stripeHex] = SNAKE_SKIN_PALETTES[idx % SNAKE_SKIN_PALETTES.length];
      const skinTex = createSnakeSkinTexture(renderer, primaryHex, stripeHex);
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.022, 12, false);
      const snakeMat = new THREE.MeshPhysicalMaterial({
        map: skinTex,
        roughness: 0.22,
        metalness: 0.08,
        clearcoat: 0.72,
        clearcoatRoughness: 0.14,
      });
      disposableGeos.push(tubeGeo);
      disposableMats.push(snakeMat);

      const body = new THREE.Mesh(tubeGeo, snakeMat);
      body.castShadow = true;
      body.receiveShadow = true;
      scene.add(body);

      // Kepala Ular Hidup di titik pangkal ular
      const headGroup = new THREE.Group();
      const yaw = Math.atan2(pEnd.x - pStart.x, pEnd.z - pStart.z) + Math.PI;
      headGroup.position.set(pStart.x, BOARD_Y + 0.036, pStart.z);
      headGroup.rotation.y = yaw;

      const head = new THREE.Mesh(headGeo, snakeMat);
      head.scale.set(1.12, 0.72, 1.38);
      head.castShadow = true;
      headGroup.add(head);

      const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
      const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
      eyeL.position.set(-0.017, 0.016, 0.016);
      eyeR.position.set(0.017, 0.016, 0.016);

      const pupL = new THREE.Mesh(pupilGeo, pupilMat);
      const pupR = new THREE.Mesh(pupilGeo, pupilMat);
      pupL.position.set(-0.018, 0.018, 0.021);
      pupR.position.set(0.018, 0.018, 0.021);

      const tongue = new THREE.Mesh(tongueGeo, tongueMat);
      tongue.position.set(0, -0.002, 0.044);

      headGroup.add(eyeL, eyeR, pupL, pupR, tongue);
      scene.add(headGroup);

      livingSnakes.push({
        headGroup,
        tongue,
        basePos: headGroup.position.clone(),
        baseYaw: yaw,
        phase: idx * 1.15,
      });
    });

    const activeRingGeo = new THREE.RingGeometry(0.08, 0.102, 24);
    const activeRingMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide });
    disposableGeos.push(activeRingGeo);
    disposableMats.push(activeRingMat);

    const pawnControllers = new Map<number, ReturnType<typeof createSnakesPawnGroup>>();
    for (let s = 0; s < 4; s++) {
      const pc = createSnakesPawnGroup(s);
      const [sx, sz] = tileToXZ(snakesState.positions[s] ?? 1);
      const ox = s % 2 === 0 ? -0.048 : 0.048;
      const oz = s < 2 ? -0.048 : 0.048;
      pc.group.position.set(sx + ox, BOARD_Y + 0.012, sz + oz);
      pc.group.visible = snakesState.activeSeats.includes(s);
      scene.add(pc.group);
      pawnControllers.set(s, pc);
    }

    const syncPedestals = (localSeat: number | null) => {
      for (const [s, pc] of pawnControllers.entries()) {
        if (localSeat === null) pc.pedMat.color.setHex(SEAT_COLORS[s]);
        else pc.pedMat.color.setHex(s === localSeat ? 0x10b981 : 0xef4444);
      }
    };
    const syncPawnColors = (plist: RoomPlayer[]) => {
      for (const [s, pc] of pawnControllers.entries()) {
        const rp = plist.find((pl) => pl.seatIndex === s);
        pc.bodyMat.color.set(rp?.pawnColor || SEAT_HEX[s % 4]);
      }
    };
    syncPedestals(mySeat);
    syncPawnColors(players);
    syncPedestalsRef.current = syncPedestals;
    syncPawnColorsRef.current = syncPawnColors;

    const activeRing = new THREE.Mesh(activeRingGeo, activeRingMat);
    activeRing.rotation.x = -Math.PI / 2;
    activeRing.position.y = BOARD_Y + 0.019;
    scene.add(activeRing);

    // Dadu 3D di pinggir bawah bingkai kayu agar tidak menutupi angka petak
    const diceMats = [1, 2, 3, 4, 5, 6].map(
      (n) => new THREE.MeshPhysicalMaterial({ map: createDiceFaceTexture(renderer, n), roughness: 0.28, clearcoat: 0.4 })
    );
    const dieGeo = new THREE.BoxGeometry(0.115, 0.115, 0.115);
    disposableGeos.push(dieGeo);
    diceMats.forEach((m) => disposableMats.push(m));
    const dieMesh = new THREE.Mesh(dieGeo, diceMats);
    dieMesh.position.set(HALF + 0.04, BOARD_Y + 0.075, HALF + 0.05);
    dieMesh.castShadow = true;
    scene.add(dieMesh);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      lockSnakesCamera();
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

    const diceRotations: Record<number, [number, number, number]> = {
      1: [0, 0, Math.PI / 2],
      2: [0, 0, -Math.PI / 2],
      3: [0, 0, 0],
      4: [Math.PI, 0, 0],
      5: [-Math.PI / 2, 0, 0],
      6: [Math.PI / 2, 0, 0],
    };

    interface SnakeStepSeg {
      from: number;
      to: number;
      dur: number;
      isSlide: boolean;
    }
    const pawnVisuals = new Map<
      number,
      { curTile: number; knownTarget: number; queue: SnakeStepSeg[]; active: (SnakeStepSeg & { progress: number }) | null }
    >();
    for (let s = 0; s < 4; s++) {
      const initTile = stateRef.current.positions[s] ?? 1;
      pawnVisuals.set(s, { curTile: initTile, knownTarget: initTile, queue: [], active: null });
    }

    let elapsed = 0;
    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.033);
      elapsed += dt;
      const st = stateRef.current;

      // Gerakan hidup halus: ular menjulurkan lidah & bergoyang ringan, piala 100 berputar
      trophy100.rotation.y = elapsed * 1.3;
      trophy100.position.y = BOARD_Y + 0.075 + Math.sin(elapsed * 2.4) * 0.008;
      for (const snk of livingSnakes) {
        snk.headGroup.rotation.y = snk.baseYaw + Math.sin(elapsed * 2.1 + snk.phase) * 0.14;
        snk.headGroup.position.y = snk.basePos.y + Math.sin(elapsed * 3.0 + snk.phase) * 0.0035;
        const flick = Math.max(0.25, Math.sin(elapsed * 4.5 + snk.phase * 2));
        snk.tongue.scale.z = flick;
      }

      for (const [seat, pc] of pawnControllers.entries()) {
        const pawn = pc.group;
        const active = st.activeSeats.includes(seat);
        pawn.visible = active;
        if (!active) continue;
        const tile = st.positions[seat] ?? 1;
        const ox = seat % 2 === 0 ? -0.048 : 0.048;
        const oz = seat < 2 ? -0.048 : 0.048;
        const vis = pawnVisuals.get(seat)!;

        if (tile !== vis.knownTarget) {
          const startTile = vis.knownTarget;
          vis.knownTarget = tile;
          const matchingLadder = st.ladders.find((l) => l.to === tile && l.from > startTile && l.from - startTile <= 6);
          const matchingSnake = st.snakes.find((sn) => sn.to === tile && sn.from > startTile && sn.from - startTile <= 6);
          const triggerTile = matchingLadder?.from ?? matchingSnake?.from ?? tile;

          for (let step = startTile; step < triggerTile; step++) {
            vis.queue.push({ from: step, to: step + 1, dur: 0.11, isSlide: false });
          }
          if (triggerTile !== tile) {
            vis.queue.push({ from: triggerTile, to: tile, dur: 0.56, isSlide: true });
          }
        }

        let remDt = dt;
        while (remDt > 0) {
          if (!vis.active) {
            if (vis.queue.length === 0) break;
            vis.active = { ...vis.queue.shift()!, progress: 0 };
          }
          const timeLeft = (1 - vis.active.progress) * vis.active.dur;
          if (remDt >= timeLeft) {
            remDt -= timeLeft;
            vis.curTile = vis.active.to;
            vis.active = null;
          } else {
            vis.active.progress += remDt / vis.active.dur;
            remDt = 0;
          }
        }

        if (vis.active) {
          const t = vis.active.progress;
          const ease = vis.active.isSlide
            ? (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
            : 0.5 - 0.5 * Math.cos(t * Math.PI);
          const [fx, fz] = tileToXZ(vis.active.from);
          const [tx, tz] = tileToXZ(vis.active.to);
          pawn.position.x = fx + (tx - fx) * ease + ox;
          pawn.position.z = fz + (tz - fz) * ease + oz;
          const hopHeight = vis.active.isSlide ? 0.05 : 0.08;
          pawn.position.y = BOARD_Y + 0.012 + Math.sin(t * Math.PI) * hopHeight;
        } else {
          const [tx, tz] = tileToXZ(vis.curTile);
          pawn.position.x = tx + ox;
          pawn.position.z = tz + oz;
          const idleBob = seat === st.currentSeat && st.winnerSeat === null ? Math.sin(elapsed * 4.2) * 0.007 : 0;
          pawn.position.y = BOARD_Y + 0.012 + Math.max(0, idleBob);
        }

        if (seat === st.currentSeat && st.winnerSeat === null) {
          activeRing.position.set(pawn.position.x, BOARD_Y + 0.019, pawn.position.z);
          activeRing.visible = true;
        }
      }

      if (st.winnerSeat !== null) activeRing.visible = false;

      if (diceSpinRef.current > 0) {
        diceSpinRef.current = Math.max(0, diceSpinRef.current - dt);
        dieMesh.rotation.x += dt * 16;
        dieMesh.rotation.y += dt * 19;
        dieMesh.position.y = BOARD_Y + 0.075 + Math.sin((diceSpinRef.current / 0.7) * Math.PI) * 0.2;
      } else {
        const face = st.diceValue || 6;
        const [rx, ry, rz] = diceRotations[face] || diceRotations[6];
        dieMesh.rotation.x = THREE.MathUtils.damp(dieMesh.rotation.x, rx, 12, dt);
        dieMesh.rotation.y = THREE.MathUtils.damp(dieMesh.rotation.y, ry, 12, dt);
        dieMesh.rotation.z = THREE.MathUtils.damp(dieMesh.rotation.z, rz, 12, dt);
        dieMesh.position.y = BOARD_Y + 0.075;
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
      woodTex.dispose();
      boardTex.dispose();
      pawnControllers.forEach((pc) => pc.dispose());
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      });
      rig.dispose();
    };
  }, []);

  const isMyTurn = mySeat !== null && snakesState.currentSeat === mySeat && snakesState.winnerSeat === null;
  const subInfo = snakesState.activeSeats
    .map((s) => `${SEAT_NAMES[s]}:${snakesState.positions[s] ?? 1}`)
    .join(' ');

  const turnHint =
    snakesState.winnerSeat !== null
      ? snakesState.statusMessage
      : isMyTurn
        ? easyMode
          ? 'Giliran kamu! Tekan LEMPAR DADU di bawah untuk maju ke Petak 100'
          : 'Giliran kamu: lempar dadu'
        : `Menunggu giliran Pemain ${SEAT_NAMES[snakesState.currentSeat] || snakesState.currentSeat + 1}...`;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full touch-none" />

      <GameOverlayChrome
        turnHint={turnHint}
        subInfo={subInfo}
        isMyTurn={isMyTurn}
        isFinished={snakesState.winnerSeat !== null}
        eventBanner={eventBanner}
        matchupStrip={
          players.length > 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] text-white shadow">
              {snakesState.activeSeats.map((s) => {
                const rp = players.find((pl) => pl.seatIndex === s);
                const isSelf = mySeat !== null && s === mySeat;
                const pawnHex = rp?.pawnColor || SEAT_HEX[s % 4];
                return (
                  <div key={s} className="flex items-center gap-1.5">
                    <PlayerAvatar
                      displayName={rp?.displayName || SEAT_NAMES[s]}
                      avatarColor={rp?.avatarColor || pawnHex}
                      avatarUrl={rp?.avatarUrl}
                      isBot={rp?.isBot}
                      size="xs"
                      highlightRing={mySeat === null ? 'none' : isSelf ? 'self' : 'enemy'}
                    />
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full border border-white/80 shrink-0"
                      style={{ backgroundColor: pawnHex }}
                      title="Warna Pion"
                    />
                    <span className={`font-bold ${isSelf ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {isSelf ? 'KITA' : rp?.isBot ? 'BOT' : 'MUSUH'}
                    </span>
                    <span className="text-white/85">{SEAT_PAWN_LABELS[s % 4]}</span>
                  </div>
                );
              })}
            </div>
          ) : undefined
        }
        bottomControls={
          <div className="flex items-center justify-center gap-3 rounded-2xl bg-black/35 border border-white/15 p-1.5 text-xs text-white shadow-lg">
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={() => onAction({ type: 'roll' })}
              className="flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-amber-500/80 px-6 text-sm font-extrabold text-black hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap"
            >
              <Dices className="h-5 w-5" />
              {snakesState.diceValue
                ? isMyTurn
                  ? `LEMPAR DADU (Terakhir ${snakesState.diceValue})`
                  : `Dadu: ${snakesState.diceValue}`
                : isMyTurn
                  ? 'LEMPAR DADU'
                  : 'Menunggu Giliran'}
            </button>
          </div>
        }
      />
    </div>
  );
};
