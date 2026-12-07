import React, { useEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import * as THREE from 'three';
import { GraphicsQuality, SnakesState } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { lockTopDownCamera } from '../utils/cameraFit';
import { playChime, playDiceRattle, playWoodTap } from '../utils/soundFx';
import {
  createDiceFaceTexture,
  createStudioScene,
  createWoodTexture,
  StudioRig,
} from '../utils/threeSetup';

interface SnakesLadders3DGameProps {
  snakesState: SnakesState;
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
const SEAT_NAMES = ['Merah', 'Hijau', 'Kuning', 'Biru'];
const SNAKE_PALETTES = [0x10b981, 0xe11d48, 0x6366f1, 0xf97316, 0x0ea5e9, 0xa855f7, 0xd946ef, 0x84cc16];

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

export const SnakesLadders3DGame: React.FC<SnakesLadders3DGameProps> = ({
  snakesState,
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
  const [eventBanner, setEventBanner] = useState<string | null>(null);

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

    // Bingkai kayu mahoni meja permainan + trim sudut emas
    const woodTex = createWoodTexture(renderer, '#3d1f0e', '#1e0d05');
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.4, metalness: 0.06 });
    disposableMats.push(woodMat);
    const frameGeo = new THREE.BoxGeometry(BOARD_SIZE + 0.24, 0.08, BOARD_SIZE + 0.28);
    disposableGeos.push(frameGeo);
    const baseFrame = new THREE.Mesh(frameGeo, woodMat);
    baseFrame.position.set(0, BOARD_Y / 2, 0.02);
    baseFrame.receiveShadow = true;
    baseFrame.castShadow = true;
    scene.add(baseFrame);

    const boardTex = createSnakesBoardTexture(renderer);
    const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.56 });
    const boardGeo = new THREE.BoxGeometry(BOARD_SIZE, 0.016, BOARD_SIZE);
    disposableMats.push(boardMat);
    disposableGeos.push(boardGeo);
    const boardTop = new THREE.Mesh(boardGeo, boardMat);
    boardTop.position.y = BOARD_Y + 0.004;
    boardTop.receiveShadow = true;
    scene.add(boardTop);

    // Bangun Tangga 3D realistis dari data server
    const ladderMat = new THREE.MeshStandardMaterial({ color: 0xd99b43, roughness: 0.34, metalness: 0.1 });
    disposableMats.push(ladderMat);
    const upVec = new THREE.Vector3(0, 1, 0);

    for (const ld of snakesState.ladders) {
      const [fx, fz] = tileToXZ(ld.from);
      const [tx, tz] = tileToXZ(ld.to);
      const p1 = new THREE.Vector3(fx, BOARD_Y + 0.024, fz);
      const p2 = new THREE.Vector3(tx, BOARD_Y + 0.024, tz);
      const delta = p2.clone().sub(p1);
      const len = delta.length();
      const dirN = delta.clone().normalize();
      const perp = new THREE.Vector3(-dirN.z, 0, dirN.x).normalize();
      const mid = p1.clone().addScaledVector(delta, 0.5);

      const railGeo = new THREE.CylinderGeometry(0.011, 0.011, len, 10);
      disposableGeos.push(railGeo);
      const railQuat = new THREE.Quaternion().setFromUnitVectors(upVec, dirN);

      for (const side of [-0.048, 0.048]) {
        const rail = new THREE.Mesh(railGeo, ladderMat);
        rail.position.copy(mid).addScaledVector(perp, side);
        rail.quaternion.copy(railQuat);
        rail.castShadow = true;
        scene.add(rail);
      }

      const rungCount = Math.max(4, Math.floor(len / 0.12));
      const rungGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.105, 8);
      disposableGeos.push(rungGeo);
      const rungQuat = new THREE.Quaternion().setFromUnitVectors(upVec, perp);

      for (let i = 1; i < rungCount; i++) {
        const t = i / rungCount;
        const rung = new THREE.Mesh(rungGeo, ladderMat);
        rung.position.copy(p1).lerp(p2, t);
        rung.quaternion.copy(rungQuat);
        rung.castShadow = true;
        scene.add(rung);
      }
    }

    // Bangun Ular 3D bergelombang dengan TubeGeometry & kepala bermata
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    const headGeo = new THREE.SphereGeometry(0.032, 14, 10);
    const eyeGeo = new THREE.SphereGeometry(0.007, 8, 8);
    disposableMats.push(eyeMat);
    disposableGeos.push(headGeo, eyeGeo);

    snakesState.snakes.forEach((sn, idx) => {
      const [fx, fz] = tileToXZ(sn.from);
      const [tx, tz] = tileToXZ(sn.to);
      const pStart = new THREE.Vector3(fx, BOARD_Y + 0.025, fz);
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

      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.02, 10, false);
      const snakeMat = new THREE.MeshPhysicalMaterial({
        color: SNAKE_PALETTES[idx % SNAKE_PALETTES.length],
        roughness: 0.24,
        metalness: 0.1,
        clearcoat: 0.65,
        clearcoatRoughness: 0.16,
      });
      disposableGeos.push(tubeGeo);
      disposableMats.push(snakeMat);

      const body = new THREE.Mesh(tubeGeo, snakeMat);
      body.castShadow = true;
      body.receiveShadow = true;
      scene.add(body);

      const head = new THREE.Mesh(headGeo, snakeMat);
      head.scale.set(1.15, 0.72, 1.25);
      head.position.copy(pStart);
      head.position.y = BOARD_Y + 0.032;
      head.castShadow = true;
      scene.add(head);

      const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
      const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
      eyeL.position.set(pStart.x - 0.014, BOARD_Y + 0.052, pStart.z - 0.008);
      eyeR.position.set(pStart.x + 0.014, BOARD_Y + 0.052, pStart.z - 0.008);
      scene.add(eyeL, eyeR);
    });

    // Pion 3D pemain dengan LatheGeometry mengilap
    const pawnGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.048, 0),
        new THREE.Vector2(0.048, 0.016),
        new THREE.Vector2(0.022, 0.085),
        new THREE.Vector2(0.034, 0.115),
        new THREE.Vector2(0.02, 0.14),
        new THREE.Vector2(0, 0.148),
      ],
      22
    );
    disposableGeos.push(pawnGeo);

    const activeRingGeo = new THREE.RingGeometry(0.052, 0.07, 24);
    const activeRingMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide });
    disposableGeos.push(activeRingGeo);
    disposableMats.push(activeRingMat);

    const pawnMeshes = new Map<number, THREE.Mesh>();
    for (let s = 0; s < 4; s++) {
      const pMat = new THREE.MeshPhysicalMaterial({
        color: SEAT_COLORS[s],
        roughness: 0.2,
        clearcoat: 0.7,
        clearcoatRoughness: 0.14,
      });
      disposableMats.push(pMat);
      const pawn = new THREE.Mesh(pawnGeo, pMat);
      const [sx, sz] = tileToXZ(snakesState.positions[s] ?? 1);
      const ox = s % 2 === 0 ? -0.045 : 0.045;
      const oz = s < 2 ? -0.045 : 0.045;
      pawn.position.set(sx + ox, BOARD_Y + 0.012, sz + oz);
      pawn.castShadow = true;
      pawn.visible = snakesState.activeSeats.includes(s);
      scene.add(pawn);
      pawnMeshes.set(s, pawn);
    }

    const activeRing = new THREE.Mesh(activeRingGeo, activeRingMat);
    activeRing.rotation.x = -Math.PI / 2;
    activeRing.position.y = BOARD_Y + 0.018;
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

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const st = stateRef.current;

      for (const [seat, pawn] of pawnMeshes.entries()) {
        const active = st.activeSeats.includes(seat);
        pawn.visible = active;
        if (!active) continue;
        const tile = st.positions[seat] ?? 1;
        const ox = seat % 2 === 0 ? -0.045 : 0.045;
        const oz = seat < 2 ? -0.045 : 0.045;
        const vis = pawnVisuals.get(seat)!;

        if (tile !== vis.knownTarget) {
          const startTile = vis.knownTarget;
          vis.knownTarget = tile;
          const matchingLadder = st.ladders.find((l) => l.to === tile && l.from > startTile && l.from - startTile <= 6);
          const matchingSnake = st.snakes.find((sn) => sn.to === tile && sn.from > startTile && sn.from - startTile <= 6);
          const triggerTile = matchingLadder?.from ?? matchingSnake?.from ?? tile;

          for (let step = startTile; step < triggerTile; step++) {
            vis.queue.push({ from: step, to: step + 1, dur: 0.18, isSlide: false });
          }
          if (triggerTile !== tile) {
            vis.queue.push({ from: triggerTile, to: tile, dur: 0.72, isSlide: true });
          }
        }

        if (!vis.active && vis.queue.length > 0) {
          vis.active = { ...vis.queue.shift()!, progress: 0 };
        }

        if (vis.active) {
          vis.active.progress = Math.min(1, vis.active.progress + dt / vis.active.dur);
          const t = vis.active.progress;
          const ease = vis.active.isSlide ? (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) : t;
          const [fx, fz] = tileToXZ(vis.active.from);
          const [tx, tz] = tileIndexToXZSafe(vis.active.to);
          pawn.position.x = fx + (tx - fx) * ease + ox;
          pawn.position.z = fz + (tz - fz) * ease + oz;
          const hopHeight = vis.active.isSlide ? 0.05 : 0.09;
          pawn.position.y = BOARD_Y + 0.012 + Math.sin(t * Math.PI) * hopHeight;

          if (t >= 1) {
            vis.curTile = vis.active.to;
            vis.active = null;
            pawn.position.y = BOARD_Y + 0.012;
          }
        } else {
          const [tx, tz] = tileToXZ(vis.curTile);
          pawn.position.x = tx + ox;
          pawn.position.z = tz + oz;
          pawn.position.y = BOARD_Y + 0.012;
        }

        if (seat === st.currentSeat && st.winnerSeat === null) {
          activeRing.position.set(pawn.position.x, BOARD_Y + 0.018, pawn.position.z);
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

    function tileIndexToXZSafe(t: number): [number, number] {
      return tileToXZ(t);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      window.removeEventListener('resize', onResize);
      woodTex.dispose();
      boardTex.dispose();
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
        eventBanner={eventBanner}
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
