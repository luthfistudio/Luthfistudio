import React, { useEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import * as THREE from 'three';
import { GraphicsQuality, LudoState } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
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
  }, [mySeat, onAction]);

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

    // Tekstur papan Ludo 15x15 (warna hangat tidak terlalu silau)
    const boardCanvas = document.createElement('canvas');
    boardCanvas.width = 1024;
    boardCanvas.height = 1024;
    const ctx = boardCanvas.getContext('2d')!;
    const s = 1024 / 15;
    ctx.fillStyle = '#e8e2d3';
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
      ctx.fillStyle = '#eee9dc';
      ctx.fillRect((yd.x + 0.85) * s, (yd.y + 0.85) * s, 4.3 * s, 4.3 * s);
      ctx.fillStyle = yd.color;
      for (const [cx, cy] of [
        [yd.x + 1.85, yd.y + 1.85],
        [yd.x + 4.15, yd.y + 1.85],
        [yd.x + 1.85, yd.y + 4.15],
        [yd.x + 4.15, yd.y + 4.15],
      ]) {
        ctx.beginPath();
        ctx.arc(cx * s, cy * s, s * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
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

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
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

    const cMid = 7.5 * s;
    const cMin = 6 * s;
    const cMax = 9 * s;
    const tris: Array<[number, number, number, number, string]> = [
      [cMin, cMin, cMin, cMax, '#dc2626'],
      [cMin, cMin, cMax, cMin, '#16a34a'],
      [cMax, cMin, cMax, cMax, '#d97706'],
      [cMin, cMax, cMax, cMax, '#2563eb'],
    ];
    for (const [x1, y1, x2, y2, color] of tris) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cMid, cMid);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }

    const boardTex = new THREE.CanvasTexture(boardCanvas);
    boardTex.colorSpace = THREE.SRGBColorSpace;
    boardTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const boardTopMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.56 });
    const boardTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.015, 2.4), boardTopMat);
    boardTop.position.y = BOARD_Y + 0.004;
    boardTop.receiveShadow = true;
    scene.add(boardTop);

    // Pion 3D + cincin sorot pilihan & saran
    const pawnPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.052, 0),
      new THREE.Vector2(0.05, 0.016),
      new THREE.Vector2(0.032, 0.03),
      new THREE.Vector2(0.02, 0.085),
      new THREE.Vector2(0.035, 0.11),
      new THREE.Vector2(0.026, 0.135),
      new THREE.Vector2(0, 0.145),
    ];
    const pawnGeo = new THREE.LatheGeometry(pawnPts, 24);
    const ringGeo = new THREE.RingGeometry(0.056, 0.078, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const hintRingMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide });

    const pawnMeshes = new Map<string, { mesh: THREE.Mesh; ring: THREE.Mesh; mat: THREE.MeshPhysicalMaterial }>();
    const pawnMats: THREE.MeshPhysicalMaterial[] = [];

    for (let seat = 0; seat < 4; seat++) {
      const mat = new THREE.MeshPhysicalMaterial({ color: SEAT_COLORS[seat], roughness: 0.22, clearcoat: 0.7 });
      pawnMats.push(mat);

      for (let tid = 0; tid < 4; tid++) {
        const mesh = new THREE.Mesh(pawnGeo, mat);
        mesh.castShadow = true;
        mesh.userData = { seat, tokenId: tid };
        mesh.layers.enable(1);
        const [wx, wz] = getTokenTargetXZ(seat, tid, -1);
        mesh.position.set(wx, BOARD_Y + 0.012, wz);
        scene.add(mesh);

        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(wx, BOARD_Y + 0.018, wz);
        ring.visible = false;
        scene.add(ring);

        pawnMeshes.set(`${seat}_${tid}`, { mesh, ring, mat });
      }
    }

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
        if (item) candidates.push(item.mesh);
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
      const dt = Math.min(clock.getDelta(), 0.05);

      const st = stateRef.current;
      const bestHint = easyModeRef.current ? getLudoHintToken(st) : hintTokenIdRef.current;

      for (const [key, item] of pawnMeshes.entries()) {
        const [sStr, tStr] = key.split('_');
        const seat = Number(sStr);
        const tid = Number(tStr);
        const isActiveSeat = st.activeSeats.includes(seat);
        item.mesh.visible = isActiveSeat;
        if (!isActiveSeat) {
          item.ring.visible = false;
          continue;
        }
        const token = st.tokens[seat]?.find((t) => t.id === tid);
        if (!token) continue;

        const vis = pawnVisuals.get(key)!;
        if (!vis.animating && vis.curStep !== token.step) {
          vis.fromStep = vis.curStep;
          if (token.step === -1 && vis.curStep >= 0) {
            // Tertangkap: kembali ke markas
            vis.nextStep = -1;
          } else if (vis.curStep === -1 && token.step >= 0) {
            // Keluar dari markas menuju petak 0
            vis.nextStep = 0;
          } else if (vis.curStep < token.step) {
            vis.nextStep = vis.curStep + 1;
          } else {
            vis.nextStep = token.step;
          }
          vis.progress = 0;
          vis.animating = true;
        }

        if (vis.animating) {
          const stepDur = vis.nextStep === -1 || vis.fromStep === -1 ? 0.32 : 0.18;
          vis.progress = Math.min(1, vis.progress + dt / stepDur);
          const [fx, fz] = getTokenTargetXZ(seat, tid, vis.fromStep);
          const [nx, nz] = getTokenTargetXZ(seat, tid, vis.nextStep);
          item.mesh.position.x = fx + (nx - fx) * vis.progress;
          item.mesh.position.z = fz + (nz - fz) * vis.progress;
          item.mesh.position.y = BOARD_Y + 0.012 + Math.sin(vis.progress * Math.PI) * 0.1;

          if (vis.progress >= 1) {
            vis.curStep = vis.nextStep;
            vis.animating = false;
            item.mesh.position.y = BOARD_Y + 0.012;
            if (vis.curStep === token.step) {
              playWoodTap();
            }
          }
        } else {
          const [tx, tz] = getTokenTargetXZ(seat, tid, vis.curStep);
          item.mesh.position.x = tx;
          item.mesh.position.z = tz;
          item.mesh.position.y = BOARD_Y + 0.012;
        }

        const isSelectable =
          st.hasRolled &&
          st.currentSeat === seat &&
          mySeatRef.current === seat &&
          st.validTokenIds.includes(tid);
        item.ring.visible = isSelectable;
        if (isSelectable) {
          item.ring.material = bestHint === tid ? hintRingMat : ringMat;
          item.ring.position.set(item.mesh.position.x, BOARD_Y + 0.018, item.mesh.position.z);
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
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      woodTex.dispose();
      boardTex.dispose();
      woodMat.dispose();
      boardTopMat.dispose();
      pawnGeo.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      hintRingMat.dispose();
      pawnMats.forEach((m) => m.dispose());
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
        eventBanner={eventBanner}
        bottomControls={
          <div className="flex flex-col gap-2">
            {isMyTurn && ludoState.hasRolled && ludoState.validTokenIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/40 border border-emerald-400/40 px-3 py-1.5 text-xs text-white">
                <span className="font-semibold text-emerald-300">Pilih Pion:</span>
                {ludoState.validTokenIds.map((tid) => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => onAction({ type: 'move', tokenId: tid })}
                    className={`min-h-[44px] rounded-xl px-4 font-bold transition-colors ${
                      recommendedTid === tid
                        ? 'bg-cyan-400/85 text-black hover:bg-cyan-300'
                        : 'bg-emerald-500/80 text-black hover:bg-emerald-400'
                    }`}
                  >
                    Pion #{tid + 1}{recommendedTid === tid ? ' ★' : ''}
                  </button>
                ))}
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
