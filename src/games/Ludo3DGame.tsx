import React, { useEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import * as THREE from 'three';
import { GraphicsQuality, LudoState, RoomPlayer } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { lockTopDownCamera } from '../utils/cameraFit';
import { playDiceRattle, playWoodTap } from '../utils/soundFx';
import {
  createDiceFaceTexture,
  createStudioScene,
  createWoodTexture,
  StudioRig,
} from '../utils/threeSetup';
import { getLudoHintToken } from './gameGuides';

interface Ludo3DGameProps {
  ludoState: LudoState;
  players?: RoomPlayer[];
  mySeat: number | null;
  graphicsQuality: GraphicsQuality;
  easyMode: boolean;
  hintSignal?: number;
  onAction: (action: Record<string, unknown>) => void;
}

const CELL = 0.16;
const BOARD_Y = 0.08;

const OUTER_RING: Array<[number, number]> = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0], [8, 0],
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7], [14, 8],
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14], [6, 14],
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7], [0, 6],
];

const SEAT_START_OFFSET = [0, 13, 26, 39];

const HOME_BASES: Record<number, Array<[number, number]>> = {
  0: [[1.8, 1.8], [3.5, 1.8], [1.8, 3.5], [3.5, 3.5]],
  1: [[10.5, 1.8], [12.2, 1.8], [10.5, 3.5], [12.2, 3.5]],
  2: [[10.5, 10.5], [12.2, 10.5], [10.5, 12.2], [12.2, 12.2]],
  3: [[1.8, 10.5], [3.5, 10.5], [1.8, 12.2], [3.5, 12.2]],
};

const HOME_STRETCH: Record<number, Array<[number, number]>> = {
  0: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6.3, 7]],
  1: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6.3]],
  2: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [7.7, 7]],
  3: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 7.7]],
};

const SEAT_COLORS = [0xdc2626, 0x16a34a, 0xd97706, 0x2563eb];
const SEAT_HEX = ['#dc2626', '#16a34a', '#d97706', '#2563eb'];
const SEAT_NAMES = ['Merah', 'Hijau', 'Kuning', 'Biru'];

/** Mengubah koordinat grid Ludo 15x15 menjadi posisi 3D dunia (x, z). */
function gridToWorld(col: number, row: number): [number, number] {
  return [(col - 7) * CELL, (row - 7) * CELL];
}

/** Menghitung koordinat 3D target pion berdasarkan langkahnya saat ini. */
function getTokenTargetXZ(seat: number, tokenId: number, step: number): [number, number] {
  if (step < 0) {
    const [c, r] = HOME_BASES[seat][tokenId];
    return gridToWorld(c, r);
  }
  if (step <= 50) {
    const idx = (step + SEAT_START_OFFSET[seat]) % 52;
    const [c, r] = OUTER_RING[idx];
    return gridToWorld(c, r);
  }
  const stretchIdx = Math.min(5, step - 51);
  const [c, r] = HOME_STRETCH[seat][stretchIdx];
  return gridToWorld(c, r);
}

export const Ludo3DGame: React.FC<Ludo3DGameProps> = ({
  ludoState,
  players = [],
  mySeat,
  graphicsQuality,
  easyMode,
  hintSignal = 0,
  onAction,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<StudioRig | null>(null);
  const stateRef = useRef<LudoState>(ludoState);
  const mySeatRef = useRef<number | null>(mySeat);
  const onActionRef = useRef(onAction);
  const easyModeRef = useRef(easyMode);
  const diceSpinRef = useRef(0);
  const syncPedestalsRef = useRef<(seat: number | null) => void>(() => {});
  const syncPawnColorsRef = useRef<(plist: RoomPlayer[]) => void>(() => {});
  const redrawBoardRef = useRef<(seat: number | null) => void>(() => {});

  const [hintTokenId, setHintTokenId] = useState<number | null>(null);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const hintTokenIdRef = useRef<number | null>(hintTokenId);

  useEffect(() => {
    easyModeRef.current = easyMode;
  }, [easyMode]);

  useEffect(() => {
    hintTokenIdRef.current = hintTokenId;
  }, [hintTokenId]);

  useEffect(() => {
    mySeatRef.current = mySeat;
    onActionRef.current = onAction;
    syncPedestalsRef.current(mySeat);
    redrawBoardRef.current(mySeat);
  }, [mySeat, onAction]);

  useEffect(() => {
    syncPawnColorsRef.current(players);
  }, [players]);

  // Dengarkan tombol Hint dari main toolbar atas
  useEffect(() => {
    if (!hintSignal) return;
    const st = stateRef.current;
    const seat = mySeatRef.current;
    if (seat === null || st.currentSeat !== seat || st.winnerSeat !== null) return;
    if (!st.hasRolled) {
      setEventBanner('Tekan LEMPAR DADU di bawah tengah!');
      window.setTimeout(() => setEventBanner(null), 2200);
      return;
    }
    const tid = getLudoHintToken(st);
    if (tid !== null) {
      setHintTokenId(tid);
      setEventBanner(`Saran: jalankan Pion #${tid + 1}`);
      window.setTimeout(() => setEventBanner(null), 2400);
    }
  }, [hintSignal]);

  // Deteksi kejadian penting Ludo (dadu 6, pion tertangkap, pion sampai rumah)
  useEffect(() => {
    const prev = stateRef.current;
    stateRef.current = ludoState;
    setHintTokenId(null);

    if (ludoState.hasRolled && !prev.hasRolled) {
      diceSpinRef.current = 0.72;
      playDiceRattle();
      if (ludoState.diceValue === 6) {
        setEventBanner('Dapat angka 6! Lempar bonus!');
        const t = window.setTimeout(() => setEventBanner(null), 2400);
        return () => clearTimeout(t);
      }
    } else if (prev.diceValue !== ludoState.diceValue && ludoState.diceValue !== null) {
      playWoodTap();
    }

    let notice: string | null = null;
    if (ludoState.winnerSeat !== null) {
      notice = `Pemain ${SEAT_NAMES[ludoState.winnerSeat]} Menang!`;
    } else {
      for (const s of ludoState.activeSeats) {
        const oldT = prev.tokens[s] || [];
        const newT = ludoState.tokens[s] || [];
        for (let i = 0; i < newT.length; i++) {
          const ot = oldT[i];
          const nt = newT[i];
          if (!ot || !nt) continue;
          if (ot.step < 56 && nt.step === 56) notice = 'Pion sampai ke rumah!';
          else if (ot.step >= 0 && nt.step === -1) notice = 'Pion tertangkap & kembali ke markas!';
        }
      }
    }
    if (notice) {
      setEventBanner(notice);
      const t = window.setTimeout(() => setEventBanner(null), 2500);
      return () => clearTimeout(t);
    }
  }, [ludoState]);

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

    /** Mengunci kamera Ludo tepat dari atas papan tanpa bisa digeser atau di-zoom. */
    const lockLudoCamera = () => {
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      lockTopDownCamera(camera, w, h, {
        halfWidth: 1.35,
        halfDepth: 1.35,
        boardY: BOARD_Y,
        margin: w < h ? 1.09 : 1.07,
      });
    };

    // Alas kayu papan
    const woodTex = createWoodTexture(renderer, '#3b1e0e', '#1f0e05');
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.42 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.08, 2.65), woodMat);
    base.position.y = BOARD_Y / 2;
    base.receiveShadow = true;
    base.castShadow = true;
    scene.add(base);

    // Tekstur papan Ludo 15x15 dengan urutan angka lintasan 1–56 & panah arah gerak
    const boardCanvas = document.createElement('canvas');
    boardCanvas.width = 1024;
    boardCanvas.height = 1024;
    const ctx = boardCanvas.getContext('2d')!;
    const boardTex = new THREE.CanvasTexture(boardCanvas);
    boardTex.colorSpace = THREE.SRGBColorSpace;
    boardTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    let lastDrawnSeat: number | null | undefined = undefined;
    const drawBoardWithNumbers = (activeRefSeat: number | null) => {
      const refSeat = activeRefSeat ?? 0;
      if (lastDrawnSeat === refSeat) return;
      lastDrawnSeat = refSeat;
      const s = 1024 / 15;
      ctx.fillStyle = '#ede6d6';
      ctx.fillRect(0, 0, 1024, 1024);

      const yardSpecs = [
        { x: 0, y: 0, color: '#b91c1c' },
        { x: 9, y: 0, color: '#15803d' },
        { x: 9, y: 9, color: '#b45309' },
        { x: 0, y: 9, color: '#1d4ed8' },
      ];
      for (const yd of yardSpecs) {
        ctx.fillStyle = yd.color;
        ctx.fillRect(yd.x * s, yd.y * s, 6 * s, 6 * s);
        ctx.fillStyle = '#f4efe4';
        ctx.fillRect((yd.x + 0.85) * s, (yd.y + 0.85) * s, 4.3 * s, 4.3 * s);
        const circles: Array<[number, number]> = [
          [yd.x + 1.85, yd.y + 1.85],
          [yd.x + 4.15, yd.y + 1.85],
          [yd.x + 1.85, yd.y + 4.15],
          [yd.x + 4.15, yd.y + 4.15],
        ];
        circles.forEach(([cx, cy], idx) => {
          ctx.fillStyle = yd.color;
          ctx.beginPath();
          ctx.arc(cx * s, cy * s, s * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.font = `800 ${Math.round(s * 0.34)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(idx + 1), cx * s, cy * s + 1);
        });
      }

      const paintCell = (col: number, row: number, color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(col * s, row * s, s, s);
      };
      for (let i = 1; i <= 5; i++) {
        paintCell(i, 7, '#dc2626');
        paintCell(7, i, '#16a34a');
        paintCell(14 - i, 7, '#d97706');
        paintCell(7, 14 - i, '#2563eb');
      }
      paintCell(1, 6, '#dc2626');
      paintCell(8, 1, '#16a34a');
      paintCell(13, 8, '#d97706');
      paintCell(6, 13, '#2563eb');

      for (const [col, row] of [[6, 2], [12, 6], [8, 12], [2, 8]]) {
        paintCell(col, row, '#cbd5e1');
      }

      // Garis grid tipis
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 15; i++) {
        ctx.beginPath();
        ctx.moveTo(i * s, 0);
        ctx.lineTo(i * s, 1024);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * s);
        ctx.lineTo(1024, i * s);
        ctx.stroke();
      }

      // Segitiga finish di tengah
      const cMid = 7.5 * s;
      const cMin = 6 * s;
      const cMax = 9 * s;
      const tris: Array<[number, number, number, number, string, [number, number]]> = [
        [cMin, cMin, cMin, cMax, '#dc2626', [6.52 * s, 7.5 * s]],
        [cMin, cMin, cMax, cMin, '#16a34a', [7.5 * s, 6.52 * s]],
        [cMax, cMin, cMax, cMax, '#d97706', [8.48 * s, 7.5 * s]],
        [cMin, cMax, cMax, cMax, '#2563eb', [7.5 * s, 8.48 * s]],
      ];
      tris.forEach(([x1, y1, x2, y2, color, labelPt], seatIdx) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(cMid, cMid);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fill();

        if (seatIdx === refSeat) {
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 ${Math.round(s * 0.29)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('FIN', labelPt[0], labelPt[1]);
        }
      });

      // Nomor jalur luar 1..51 (relatif terhadap posisi mulai pemain agar langsung terbaca)
      const startOffset = SEAT_START_OFFSET[refSeat] ?? 0;
      const coloredStartSet = new Set([0, 13, 26, 39]);
      const starSafeSet = new Set([8, 21, 34, 47]);

      for (let step = 0; step < 52; step++) {
        const ringIdx = (step + startOffset) % 52;
        const [col, row] = OUTER_RING[ringIdx];
        const cx = (col + 0.5) * s;
        const cy = (row + 0.5) * s;
        const isColoredStart = coloredStartSet.has(ringIdx);
        const isStar = starSafeSet.has(ringIdx);

        if (isColoredStart || isStar) {
          ctx.fillStyle = isColoredStart ? 'rgba(255,255,255,0.92)' : '#0f172a';
          ctx.font = `bold ${Math.round(s * 0.21)}px system-ui, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(isColoredStart ? '▶' : '★', col * s + 5, row * s + 4);
        }

        if (step === 51) {
          // Petak tepat sebelum masuk lorong rumah pemain
          ctx.fillStyle = SEAT_HEX[refSeat];
          ctx.font = `900 ${Math.round(s * 0.38)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const entryArrow = refSeat === 0 ? '→' : refSeat === 1 ? '↓' : refSeat === 2 ? '←' : '↑';
          ctx.fillText(entryArrow, cx, cy + 1);
          continue;
        }

        const numLabel = String(step + 1);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${Math.round(s * (step === 0 ? 0.36 : 0.33))}px ui-monospace, SFMono-Regular, monospace`;

        if (isColoredStart) {
          ctx.fillStyle = '#ffffff';
          ctx.fillText(numLabel, cx + 2, cy + 3);
        } else {
          ctx.fillStyle = step === 0 ? SEAT_HEX[refSeat] : 'rgba(15, 23, 42, 0.78)';
          ctx.fillText(numLabel, cx, cy + (isStar ? 4 : 1));
        }
      }

      // Nomor jalur rumah warna (52..56 untuk jalur pemain, H1..H5 untuk jalur lawan)
      for (let sIdx = 0; sIdx < 4; sIdx++) {
        for (let i = 0; i < 5; i++) {
          const [col, row] = HOME_STRETCH[sIdx][i];
          const cx = (col + 0.5) * s;
          const cy = (row + 0.5) * s;
          const text = sIdx === refSeat ? String(52 + i) : `H${i + 1}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `900 ${Math.round(s * (sIdx === refSeat ? 0.34 : 0.24))}px ui-monospace, SFMono-Regular, monospace`;
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fillText(text, cx + 1, cy + 2);
          ctx.fillStyle = sIdx === refSeat ? '#ffffff' : 'rgba(255,255,255,0.75)';
          ctx.fillText(text, cx, cy);
        }
      }

      boardTex.needsUpdate = true;
    };

    drawBoardWithNumbers(mySeatRef.current);
    redrawBoardRef.current = drawBoardWithNumbers;

    const boardTopMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.56 });
    const boardTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.015, 2.4), boardTopMat);
    boardTop.position.y = BOARD_Y + 0.004;
    boardTop.receiveShadow = true;
    scene.add(boardTop);

    // Tekstur angka #1..#4 untuk puncak setiap pion Ludo
    const pawnBadgeMats = [0, 1, 2, 3].map((tid) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const bctx = c.getContext('2d')!;
      bctx.fillStyle = '#fffbeb';
      bctx.beginPath();
      bctx.arc(64, 64, 58, 0, Math.PI * 2);
      bctx.fill();
      bctx.lineWidth = 10;
      bctx.strokeStyle = '#0f172a';
      bctx.stroke();
      bctx.fillStyle = '#0f172a';
      bctx.font = '900 72px system-ui, sans-serif';
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText(String(tid + 1), 64, 68);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    });

    // Pion Halma Raja 3D berkerah kontras + angka #1..#4 + pedestal KITA (Hijau Zamrud) vs MUSUH (Merah)
    const pawnPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.054, 0),
      new THREE.Vector2(0.052, 0.018),
      new THREE.Vector2(0.032, 0.035),
      new THREE.Vector2(0.02, 0.09),
      new THREE.Vector2(0.038, 0.115),
      new THREE.Vector2(0.026, 0.145),
      new THREE.Vector2(0, 0.155),
    ];
    const pawnGeo = new THREE.LatheGeometry(pawnPts, 24);
    const collarGeo = new THREE.TorusGeometry(0.028, 0.006, 10, 22);
    const crownCapGeo = new THREE.SphereGeometry(0.02, 12, 10);
    const badgeDiscGeo = new THREE.CircleGeometry(0.024, 20);
    const pedGeo = new THREE.RingGeometry(0.054, 0.072, 24);
    const ringGeo = new THREE.RingGeometry(0.074, 0.095, 24);

    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      metalness: 0.45,
      roughness: 0.25,
    });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const hintRingMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide });

    const pawnMeshes = new Map<
      string,
      {
        group: THREE.Group;
        hitMesh: THREE.Mesh;
        ring: THREE.Mesh;
        mat: THREE.MeshPhysicalMaterial;
        pedMat: THREE.MeshBasicMaterial;
      }
    >();
    const pawnMats: THREE.MeshPhysicalMaterial[] = [];
    const pedMats: THREE.MeshBasicMaterial[] = [];

    for (let seat = 0; seat < 4; seat++) {
      const mat = new THREE.MeshPhysicalMaterial({
        color: SEAT_COLORS[seat],
        roughness: 0.18,
        clearcoat: 0.8,
      });
      const pedMat = new THREE.MeshBasicMaterial({
        color: SEAT_COLORS[seat],
        side: THREE.DoubleSide,
      });
      pawnMats.push(mat);
      pedMats.push(pedMat);

      for (let tid = 0; tid < 4; tid++) {
        const group = new THREE.Group();
        const [wx, wz] = getTokenTargetXZ(seat, tid, -1);
        group.position.set(wx, BOARD_Y + 0.012, wz);

        const ped = new THREE.Mesh(pedGeo, pedMat);
        ped.rotation.x = -Math.PI / 2;
        ped.position.y = 0.002;
        group.add(ped);

        const body = new THREE.Mesh(pawnGeo, mat);
        body.castShadow = true;
        body.userData = { seat, tokenId: tid };
        body.layers.enable(1);
        group.add(body);

        const collar = new THREE.Mesh(collarGeo, collarMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 0.096;
        group.add(collar);

        const cap = new THREE.Mesh(crownCapGeo, collarMat);
        cap.position.y = 0.156;
        group.add(cap);

        const badge = new THREE.Mesh(badgeDiscGeo, pawnBadgeMats[tid]);
        badge.rotation.x = -Math.PI / 2;
        badge.position.y = 0.178;
        group.add(badge);

        scene.add(group);

        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(wx, BOARD_Y + 0.02, wz);
        ring.visible = false;
        scene.add(ring);

        pawnMeshes.set(`${seat}_${tid}`, { group, hitMesh: body, ring, mat, pedMat });
      }
    }

    const syncPedestals = (localSeat: number | null) => {
      for (let s = 0; s < 4; s++) {
        if (localSeat === null) pedMats[s].color.setHex(SEAT_COLORS[s]);
        else pedMats[s].color.setHex(s === localSeat ? 0x10b981 : 0xef4444);
      }
    };
    const syncPawnColors = (plist: RoomPlayer[]) => {
      for (let s = 0; s < 4; s++) {
        const rp = plist.find((pl) => pl.seatIndex === s);
        pawnMats[s].color.set(rp?.pawnColor || SEAT_HEX[s % 4]);
      }
    };
    syncPedestals(mySeatRef.current);
    syncPawnColors(players);
    syncPedestalsRef.current = syncPedestals;
    syncPawnColorsRef.current = syncPawnColors;

    // Dadu 3D
    const diceMats = [1, 2, 3, 4, 5, 6].map(
      (n) => new THREE.MeshPhysicalMaterial({ map: createDiceFaceTexture(renderer, n), roughness: 0.28, clearcoat: 0.4 })
    );
    const dieMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), diceMats);
    dieMesh.position.set(0, BOARD_Y + 0.09, 0);
    dieMesh.castShadow = true;
    scene.add(dieMesh);

    const diceRotations: Record<number, [number, number, number]> = {
      1: [0, 0, Math.PI / 2],
      2: [0, 0, -Math.PI / 2],
      3: [0, 0, 0],
      4: [Math.PI, 0, 0],
      5: [-Math.PI / 2, 0, 0],
      6: [Math.PI / 2, 0, 0],
    };

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 10) return;
      const st = stateRef.current;
      if (mySeatRef.current === null || st.currentSeat !== mySeatRef.current || !st.hasRolled) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const candidates: THREE.Object3D[] = [];
      for (const tid of st.validTokenIds) {
        const item = pawnMeshes.get(`${mySeatRef.current}_${tid}`);
        if (item) candidates.push(item.hitMesh);
      }
      const hits = raycaster.intersectObjects(candidates, false);
      if (hits.length > 0) {
        const { tokenId } = hits[0].object.userData;
        onActionRef.current({ type: 'move', tokenId });
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      lockLudoCamera();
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

    const pawnVisuals = new Map<
      string,
      { curStep: number; fromStep: number; nextStep: number; progress: number; animating: boolean }
    >();
    for (let seat = 0; seat < 4; seat++) {
      for (let tid = 0; tid < 4; tid++) {
        const initStep = stateRef.current.tokens[seat]?.find((t) => t.id === tid)?.step ?? -1;
        pawnVisuals.set(`${seat}_${tid}`, {
          curStep: initStep,
          fromStep: initStep,
          nextStep: initStep,
          progress: 1,
          animating: false,
        });
      }
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.033);

      const st = stateRef.current;
      const bestHint = easyModeRef.current ? getLudoHintToken(st) : hintTokenIdRef.current;

      for (const [key, item] of pawnMeshes.entries()) {
        const [sStr, tStr] = key.split('_');
        const seat = Number(sStr);
        const tid = Number(tStr);
        const isActiveSeat = st.activeSeats.includes(seat);
        item.group.visible = isActiveSeat;
        if (!isActiveSeat) {
          item.ring.visible = false;
          continue;
        }
        const token = st.tokens[seat]?.find((t) => t.id === tid);
        if (!token) continue;

        const vis = pawnVisuals.get(key)!;
        let remDt = dt;
        let stepCompleted = false;

        while (remDt > 0) {
          if (!vis.animating) {
            if (vis.curStep === token.step) break;
            vis.fromStep = vis.curStep;
            if (token.step === -1 && vis.curStep >= 0) {
              vis.nextStep = -1;
            } else if (vis.curStep === -1 && token.step >= 0) {
              vis.nextStep = 0;
            } else if (vis.curStep < token.step) {
              vis.nextStep = vis.curStep + 1;
            } else {
              vis.nextStep = token.step;
            }
            vis.progress = 0;
            vis.animating = true;
          }

          const stepDur = vis.nextStep === -1 || vis.fromStep === -1 ? 0.24 : 0.115;
          const timeLeft = (1 - vis.progress) * stepDur;
          if (remDt >= timeLeft) {
            remDt -= timeLeft;
            vis.curStep = vis.nextStep;
            vis.progress = 1;
            vis.animating = false;
            if (vis.curStep === token.step) {
              stepCompleted = true;
              break;
            }
          } else {
            vis.progress += remDt / stepDur;
            remDt = 0;
          }
        }

        if (vis.animating) {
          const t = vis.progress;
          const ease = 0.5 - 0.5 * Math.cos(t * Math.PI);
          const [fx, fz] = getTokenTargetXZ(seat, tid, vis.fromStep);
          const [nx, nz] = getTokenTargetXZ(seat, tid, vis.nextStep);
          item.group.position.x = fx + (nx - fx) * ease;
          item.group.position.z = fz + (nz - fz) * ease;
          item.group.position.y = BOARD_Y + 0.012 + Math.sin(t * Math.PI) * 0.085;
        } else {
          const [tx, tz] = getTokenTargetXZ(seat, tid, vis.curStep);
          item.group.position.x = tx;
          item.group.position.z = tz;
          item.group.position.y = BOARD_Y + 0.012;
          if (stepCompleted) playWoodTap();
        }

        const isSelectable =
          st.hasRolled &&
          st.currentSeat === seat &&
          mySeatRef.current === seat &&
          st.validTokenIds.includes(tid);
        item.ring.visible = isSelectable;
        if (isSelectable) {
          item.ring.material = bestHint === tid ? hintRingMat : ringMat;
          item.ring.position.set(item.group.position.x, BOARD_Y + 0.02, item.group.position.z);
        }
      }

      if (diceSpinRef.current > 0) {
        diceSpinRef.current = Math.max(0, diceSpinRef.current - dt);
        dieMesh.rotation.x += dt * 16;
        dieMesh.rotation.y += dt * 20;
        dieMesh.position.y = BOARD_Y + 0.09 + Math.sin((diceSpinRef.current / 0.72) * Math.PI) * 0.24;
      } else {
        const face = st.diceValue || 6;
        const [rx, ry, rz] = diceRotations[face] || diceRotations[6];
        dieMesh.rotation.x = THREE.MathUtils.damp(dieMesh.rotation.x, rx, 12, dt);
        dieMesh.rotation.y = THREE.MathUtils.damp(dieMesh.rotation.y, ry, 12, dt);
        dieMesh.rotation.z = THREE.MathUtils.damp(dieMesh.rotation.z, rz, 12, dt);
        dieMesh.position.y = BOARD_Y + 0.085;
      }

      controlsFallback();

      function controlsFallback() {
        renderer.render(scene, camera);
      }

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
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      woodTex.dispose();
      boardTex.dispose();
      woodMat.dispose();
      boardTopMat.dispose();
      pawnGeo.dispose();
      collarGeo.dispose();
      crownCapGeo.dispose();
      badgeDiscGeo.dispose();
      pedGeo.dispose();
      collarMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      hintRingMat.dispose();
      pawnBadgeMats.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      pawnMats.forEach((m) => m.dispose());
      pedMats.forEach((m) => m.dispose());
      diceMats.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      rig.dispose();
    };
  }, []);

  const isMyTurn = mySeat !== null && ludoState.currentSeat === mySeat && ludoState.winnerSeat === null;
  const recommendedTid = isMyTurn && ludoState.hasRolled ? (hintTokenId ?? (easyMode ? getLudoHintToken(ludoState) : null)) : null;

  const turnHint = ludoState.winnerSeat !== null
    ? ludoState.statusMessage
    : !isMyTurn
      ? 'Menunggu giliran pemain lain...'
      : ludoState.hasRolled
        ? 'Giliran kamu: sentuh pion menyala yang mau digerakkan'
        : 'Giliran kamu: tekan LEMPAR DADU';

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full touch-none" />

      <GameOverlayChrome
        turnHint={turnHint}
        subInfo={mySeat !== null ? `Warna: ${SEAT_NAMES[mySeat]}` : undefined}
        isMyTurn={isMyTurn}
        isFinished={ludoState.winnerSeat !== null}
        eventBanner={eventBanner}
        matchupStrip={
          players.length > 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] text-white shadow">
              {ludoState.activeSeats.map((s) => {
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
                    <span className={`font-bold ${isSelf ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {isSelf ? 'KITA' : rp?.isBot ? 'BOT' : 'MUSUH'}
                    </span>
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full border border-white/80 shrink-0"
                      style={{ backgroundColor: pawnHex }}
                    />
                    <span className="text-white/80">{SEAT_NAMES[s]}</span>
                  </div>
                );
              })}
            </div>
          ) : undefined
        }
        bottomControls={
          <div className="flex flex-col gap-2">
            {isMyTurn && ludoState.hasRolled && ludoState.validTokenIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/40 border border-emerald-400/40 px-3 py-1.5 text-xs text-white">
                <span className="font-semibold text-emerald-300">Pilih Pion:</span>
                {ludoState.validTokenIds.map((tid) => {
                  const tok = mySeat !== null ? ludoState.tokens[mySeat]?.find((t) => t.id === tid) : undefined;
                  const roll = ludoState.diceValue ?? 0;
                  const curLabel = !tok || tok.step < 0 ? 'Markas' : String(tok.step + 1);
                  const nextNum = !tok || tok.step < 0 ? 1 : tok.step + roll + 1;
                  const nextLabel = nextNum >= 57 ? 'FIN' : String(nextNum);
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onAction({ type: 'move', tokenId: tid })}
                      className={`min-h-[44px] rounded-xl px-3.5 font-bold transition-colors ${
                        recommendedTid === tid
                          ? 'bg-cyan-400/85 text-black hover:bg-cyan-300'
                          : 'bg-emerald-500/80 text-black hover:bg-emerald-400'
                      }`}
                    >
                      Pion #{tid + 1} ({curLabel}→{nextLabel}){recommendedTid === tid ? ' ★' : ''}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-center rounded-2xl bg-black/35 border border-white/15 p-1.5">
              <button
                type="button"
                disabled={!isMyTurn || ludoState.hasRolled}
                onClick={() => onAction({ type: 'roll' })}
                className="flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-amber-500/80 px-8 text-sm font-extrabold text-black hover:bg-amber-400 disabled:opacity-35 transition-colors whitespace-nowrap"
              >
                <Dices className="h-5 w-5" />
                {ludoState.hasRolled
                  ? `Dadu: ${ludoState.diceValue}`
                  : isMyTurn
                    ? 'LEMPAR DADU'
                    : 'Menunggu Giliran'}
              </button>
            </div>
          </div>
        }
      />
    </div>
  );
};
