import React, { useEffect, useRef, useState } from 'react';
import { Building2, Check, Dices, SkipForward } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GraphicsQuality, MONOPOLY_TILES, MonopolyState } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { fitOrbitCameraToBoard } from '../utils/cameraFit';
import { playChime, playDiceRattle } from '../utils/soundFx';
import {
  createDiceFaceTexture,
  createStudioScene,
  createWoodTexture,
  StudioRig,
} from '../utils/threeSetup';
import { getMonopolyHintText } from './gameGuides';

interface Monopoly3DGameProps {
  monopolyState: MonopolyState;
  mySeat: number | null;
  graphicsQuality: GraphicsQuality;
  easyMode: boolean;
  hintSignal?: number;
  onAction: (action: Record<string, unknown>) => void;
}

const BOARD_SIZE = 2.6;
const HALF = BOARD_SIZE / 2;
const BOARD_Y = 0.08;
const SEAT_COLORS = [0xd97706, 0x2563eb, 0x16a34a, 0xdc2626];

/** Mengubah indeks petak Monopoly (0..39) menjadi koordinat 3D dunia (x, z). */
function tileIndexToXZ(idx: number): [number, number] {
  const step = BOARD_SIZE / 11;
  const edge = HALF - step * 0.65;
  const span = (edge * 2) / 10;

  if (idx <= 10) return [edge - idx * span, edge];
  if (idx <= 20) return [-edge, edge - (idx - 10) * span];
  if (idx <= 30) return [-edge + (idx - 20) * span, -edge];
  return [edge, -edge + (idx - 30) * span];
}

/** Membuat tekstur papan Monopoly 3D resolusi tinggi bernuansa hangat alami. */
function createMonopolyBoardTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#bdd6c0';
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 6;
  ctx.strokeRect(140, 140, 744, 744);
  ctx.fillStyle = '#14532d';
  ctx.font = 'bold 58px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LUTHFIGAME', 512, 480);
  ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MONOPOLY 3D', 512, 535);

  const cell = 1024 / 11;
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#1e293b';

  for (const tile of MONOPOLY_TILES) {
    let x = 0;
    let y = 0;
    if (tile.index <= 10) {
      x = (10 - tile.index) * cell;
      y = 10 * cell;
    } else if (tile.index <= 20) {
      x = 0;
      y = (20 - tile.index) * cell;
    } else if (tile.index <= 30) {
      x = (tile.index - 20) * cell;
      y = 0;
    } else {
      x = 10 * cell;
      y = (tile.index - 30) * cell;
    }

    ctx.fillStyle = '#e5eae6';
    ctx.fillRect(x, y, cell, cell);
    ctx.strokeRect(x, y, cell, cell);

    if (tile.color) {
      ctx.fillStyle = tile.color;
      if (tile.index <= 10) ctx.fillRect(x, y, cell, cell * 0.24);
      else if (tile.index <= 20) ctx.fillRect(x + cell * 0.76, y, cell * 0.24, cell);
      else if (tile.index <= 30) ctx.fillRect(x, y + cell * 0.76, cell, cell * 0.24);
      else ctx.fillRect(x, y, cell * 0.24, cell);
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const shortName = tile.name.replace('Jl. ', '').slice(0, 11);
    ctx.fillText(shortName, x + cell / 2, y + cell * 0.56);
    if (tile.price) {
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(`$${tile.price}`, x + cell / 2, y + cell * 0.76);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/** Membuat pion pemain komposit 3D. */
function createTokenGroup(seat: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: SEAT_COLORS[seat % 4],
    metalness: 0.68,
    roughness: 0.25,
    clearcoat: 0.45,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.02, 16), mat);
  base.position.y = 0.01;
  base.castShadow = true;

  const body = new THREE.Mesh(
    seat % 2 === 0
      ? new THREE.CylinderGeometry(0.028, 0.036, 0.065, 16)
      : new THREE.BoxGeometry(0.065, 0.04, 0.085),
    mat
  );
  body.position.y = 0.052;
  body.castShadow = true;

  const crest = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), mat);
  crest.position.y = 0.092;
  crest.castShadow = true;

  g.add(base, body, crest);
  return g;
}

export const Monopoly3DGame: React.FC<Monopoly3DGameProps> = ({
  monopolyState,
  mySeat,
  graphicsQuality,
  easyMode,
  hintSignal = 0,
  onAction,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<StudioRig | null>(null);
  const stateRef = useRef<MonopolyState>(monopolyState);
  const mySeatRef = useRef<number | null>(mySeat);
  const diceSpinRef = useRef(0);
  const isTopCameraRef = useRef(false);
  const zoomFactorRef = useRef(1);
  const applyCameraRef = useRef<() => void>(() => {});

  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const [isTopCamera, setIsTopCamera] = useState(false);

  useEffect(() => {
    mySeatRef.current = mySeat;
  }, [mySeat]);

  // Dengarkan tombol Hint dari main toolbar atas
  useEffect(() => {
    if (!hintSignal) return;
    const advice = getMonopolyHintText(stateRef.current, mySeatRef.current);
    if (advice) {
      setEventBanner(advice);
      window.setTimeout(() => setEventBanner(null), 2800);
    }
  }, [hintSignal]);

  // Deteksi kejadian penting Monopoly (beli properti, bayar sewa, bangun rumah, masuk penjara)
  useEffect(() => {
    const prev = stateRef.current;
    stateRef.current = monopolyState;

    if (monopolyState.dice && JSON.stringify(monopolyState.dice) !== JSON.stringify(prev.dice)) {
      diceSpinRef.current = 0.7;
      playDiceRattle();
    } else if (monopolyState.awaitingBuyTile === null && prev.dice) {
      playChime();
    }

    let notice: string | null = null;
    if (monopolyState.winnerSeat !== null) {
      notice = `Pemain P${monopolyState.winnerSeat + 1} Menang!`;
    } else if (Object.keys(monopolyState.owners).length > Object.keys(prev.owners).length) {
      notice = 'Properti berhasil dibeli!';
    } else if (JSON.stringify(monopolyState.houses) !== JSON.stringify(prev.houses)) {
      notice = 'Rumah / Hotel dibangun!';
    } else {
      for (const p of monopolyState.players) {
        const oldP = prev.players.find((o) => o.seat === p.seat);
        if (!oldP) continue;
        if (!oldP.inJail && p.inJail) {
          notice = `P${p.seat + 1} masuk Penjara!`;
          break;
        }
        if (oldP.cash - p.cash > 0 && monopolyState.awaitingBuyTile === null && Object.keys(monopolyState.owners).length === Object.keys(prev.owners).length) {
          notice = `P${p.seat + 1} bayar $${oldP.cash - p.cash}`;
          break;
        }
      }
    }

    if (notice) {
      setEventBanner(notice);
      const t = window.setTimeout(() => setEventBanner(null), 2600);
      return () => clearTimeout(t);
    }
  }, [monopolyState]);

  useEffect(() => {
    rigRef.current?.applyQuality(graphicsQuality);
  }, [graphicsQuality]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rig = createStudioScene(container, graphicsQuality, {
      bgColor: 0x06080c,
      fogDensity: 0.035,
      cameraFov: 41,
      cameraPos: [0, 3.0, 2.3],
    });
    rigRef.current = rig;
    const { renderer, scene, camera, isSoftwareGl } = rig;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 1.65;
    controls.maxDistance = 6.8;
    controls.minPolarAngle = 0.04;
    controls.maxPolarAngle = Math.PI * 0.46;

    /** Menyesuaikan posisi kamera 3D atau tampilan atas Monopoly sesuai ukuran layar & zoom. */
    const fitMonopolyCamera = () => {
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      const dir = isTopCameraRef.current
        ? new THREE.Vector3(0, 1, 0.02)
        : new THREE.Vector3(0, 1.42, 1.12);
      const { pos } = fitOrbitCameraToBoard(
        camera,
        controls.target,
        w,
        h,
        {
          halfWidth: 1.42,
          halfDepth: 1.42,
          boardY: BOARD_Y,
          viewDir: dir,
          margin: w < h ? 1.12 : 1.08,
        },
        zoomFactorRef.current
      );
      camera.position.copy(pos);
      controls.update();
    };
    applyCameraRef.current = fitMonopolyCamera;

    const woodTex = createWoodTexture(renderer, '#3b1e0e', '#1e0d04');
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.42 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(BOARD_SIZE + 0.22, 0.08, BOARD_SIZE + 0.22), woodMat);
    base.position.y = BOARD_Y / 2;
    base.receiveShadow = true;
    base.castShadow = true;
    scene.add(base);

    const boardTex = createMonopolyBoardTexture(renderer);
    const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.62 });
    const boardTop = new THREE.Mesh(new THREE.BoxGeometry(BOARD_SIZE, 0.015, BOARD_SIZE), boardMat);
    boardTop.position.y = BOARD_Y + 0.004;
    boardTop.receiveShadow = true;
    scene.add(boardTop);

    // Sorotan petak aktif pemain yang sedang jalan
    const activeTileRing = new THREE.Mesh(
      new THREE.RingGeometry(0.085, 0.115, 24),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide })
    );
    activeTileRing.rotation.x = -Math.PI / 2;
    activeTileRing.position.y = BOARD_Y + 0.015;
    scene.add(activeTileRing);

    const tokenGroups = new Map<number, THREE.Group>();
    for (let s = 0; s < 4; s++) {
      const tg = createTokenGroup(s);
      scene.add(tg);
      tokenGroups.set(s, tg);
    }

    const buildingsGroup = new THREE.Group();
    scene.add(buildingsGroup);
    const houseGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
    const hotelGeo = new THREE.BoxGeometry(0.085, 0.07, 0.065);
    const houseMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4 });
    const hotelMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35 });

    const syncBuildings = (st: MonopolyState) => {
      while (buildingsGroup.children.length > 0) {
        buildingsGroup.remove(buildingsGroup.children[0]);
      }
      for (const [tileStr, count] of Object.entries(st.houses)) {
        const idx = Number(tileStr);
        if (!count) continue;
        const [tx, tz] = tileIndexToXZ(idx);
        if (count >= 5) {
          const hotel = new THREE.Mesh(hotelGeo, hotelMat);
          hotel.position.set(tx * 0.86, BOARD_Y + 0.045, tz * 0.86);
          hotel.castShadow = true;
          buildingsGroup.add(hotel);
        } else {
          for (let h = 0; h < count; h++) {
            const house = new THREE.Mesh(houseGeo, houseMat);
            house.position.set(tx * 0.86 + (h - 1.5) * 0.05, BOARD_Y + 0.032, tz * 0.86);
            house.castShadow = true;
            buildingsGroup.add(house);
          }
        }
      }
    };
    syncBuildings(monopolyState);

    const diceMats = [1, 2, 3, 4, 5, 6].map(
      (n) => new THREE.MeshPhysicalMaterial({ map: createDiceFaceTexture(renderer, n), roughness: 0.28, clearcoat: 0.4 })
    );
    const die1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), diceMats);
    const die2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), diceMats);
    die1.position.set(-0.1, BOARD_Y + 0.07, 0.15);
    die2.position.set(0.1, BOARD_Y + 0.07, 0.15);
    die1.castShadow = true;
    die2.castShadow = true;
    scene.add(die1, die2);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      fitMonopolyCamera();
      renderer.setSize(w, h);
    };
    onResize();
    window.addEventListener('resize', onResize);
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);
    if (!isSoftwareGl) renderer.compile(scene, camera);

    const clock = new THREE.Clock();
    let lastHousesJson = JSON.stringify(monopolyState.houses);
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

    const seatVisuals = new Map<
      number,
      { curTile: number; fromTile: number; nextTile: number; progress: number; animating: boolean }
    >();
    for (let s = 0; s < 4; s++) {
      const initPos = stateRef.current.players.find((pl) => pl.seat === s)?.position ?? 0;
      seatVisuals.set(s, {
        curTile: initPos,
        fromTile: initPos,
        nextTile: initPos,
        progress: 1,
        animating: false,
      });
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);

      const st = stateRef.current;
      const hJson = JSON.stringify(st.houses);
      if (hJson !== lastHousesJson) {
        lastHousesJson = hJson;
        syncBuildings(st);
      }

      const activeP = st.players.find((pl) => pl.seat === st.currentSeat && !pl.bankrupt);
      if (activeP) {
        const visActive = seatVisuals.get(activeP.seat);
        const [ax, az] = tileIndexToXZ(visActive ? visActive.curTile : activeP.position);
        activeTileRing.position.set(ax, BOARD_Y + 0.015, az);
        activeTileRing.visible = true;
      } else {
        activeTileRing.visible = false;
      }

      for (const [seat, tg] of tokenGroups.entries()) {
        const p = st.players.find((pl) => pl.seat === seat);
        tg.visible = Boolean(p && !p.bankrupt);
        if (!p || p.bankrupt) continue;

        const offsetX = seat % 2 === 0 ? -0.045 : 0.045;
        const offsetZ = seat < 2 ? -0.045 : 0.045;
        const vis = seatVisuals.get(seat)!;

        if (!vis.animating && vis.curTile !== p.position) {
          vis.fromTile = vis.curTile;
          const forwardDiff = (p.position - vis.curTile + 40) % 40;
          if (p.inJail && p.position === 10 && forwardDiff > 12) {
            vis.nextTile = 10;
          } else {
            vis.nextTile = (vis.curTile + 1) % 40;
          }
          vis.progress = 0;
          vis.animating = true;
        }

        if (vis.animating) {
          const dur = p.inJail && vis.nextTile === 10 && vis.fromTile !== 9 ? 0.45 : 0.17;
          vis.progress = Math.min(1, vis.progress + dt / dur);
          const [fx, fz] = tileIndexToXZ(vis.fromTile);
          const [nx, nz] = tileIndexToXZ(vis.nextTile);
          tg.position.x = fx + (nx - fx) * vis.progress + offsetX;
          tg.position.z = fz + (nz - fz) * vis.progress + offsetZ;
          tg.position.y = BOARD_Y + 0.012 + Math.sin(vis.progress * Math.PI) * 0.08;
          if (vis.progress >= 1) {
            vis.curTile = vis.nextTile;
            vis.animating = false;
            tg.position.y = BOARD_Y + 0.012;
          }
        } else {
          const [tx, tz] = tileIndexToXZ(vis.curTile);
          tg.position.x = tx + offsetX;
          tg.position.z = tz + offsetZ;
          tg.position.y = BOARD_Y + 0.012;
        }
      }

      if (diceSpinRef.current > 0) {
        diceSpinRef.current = Math.max(0, diceSpinRef.current - dt);
        die1.rotation.x += dt * 15;
        die1.rotation.y += dt * 18;
        die2.rotation.x += dt * 14;
        die2.rotation.z += dt * 19;
        const hop = Math.sin((diceSpinRef.current / 0.7) * Math.PI) * 0.18;
        die1.position.y = BOARD_Y + 0.07 + hop;
        die2.position.y = BOARD_Y + 0.07 + hop;
      } else {
        const d1Face = st.dice?.[0] || 6;
        const d2Face = st.dice?.[1] || 6;
        const [r1x, r1y, r1z] = diceRotations[d1Face] || diceRotations[6];
        const [r2x, r2y, r2z] = diceRotations[d2Face] || diceRotations[6];
        die1.rotation.x = THREE.MathUtils.damp(die1.rotation.x, r1x, 12, dt);
        die1.rotation.y = THREE.MathUtils.damp(die1.rotation.y, r1y, 12, dt);
        die1.rotation.z = THREE.MathUtils.damp(die1.rotation.z, r1z, 12, dt);
        die2.rotation.x = THREE.MathUtils.damp(die2.rotation.x, r2x, 12, dt);
        die2.rotation.y = THREE.MathUtils.damp(die2.rotation.y, r2y, 12, dt);
        die2.rotation.z = THREE.MathUtils.damp(die2.rotation.z, r2z, 12, dt);
        die1.position.y = BOARD_Y + 0.07;
        die2.position.y = BOARD_Y + 0.07;
      }

      controls.update();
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
      controls.dispose();
      woodTex.dispose();
      boardTex.dispose();
      woodMat.dispose();
      boardMat.dispose();
      houseGeo.dispose();
      hotelGeo.dispose();
      houseMat.dispose();
      hotelMat.dispose();
      diceMats.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      rig.dispose();
    };
  }, []);

  const isMyTurn = mySeat !== null && monopolyState.currentSeat === mySeat && monopolyState.winnerSeat === null;
  const me = monopolyState.players.find((p) => p.seat === mySeat);
  const currentTile = me ? MONOPOLY_TILES[me.position] : null;
  const canBuild =
    isMyTurn &&
    currentTile &&
    currentTile.type === 'property' &&
    monopolyState.owners[currentTile.index] === mySeat &&
    (monopolyState.houses[currentTile.index] || 0) < 5 &&
    (me?.cash ?? 0) >= 50;

  const easyAdvice = easyMode ? getMonopolyHintText(monopolyState, mySeat) : null;

  const turnHint = monopolyState.winnerSeat !== null
    ? monopolyState.statusMessage
    : !isMyTurn
      ? 'Menunggu giliran pemain lain...'
      : !monopolyState.hasRolled
        ? 'Giliran kamu: tekan LEMPAR 2 DADU'
        : monopolyState.awaitingBuyTile !== null
          ? `Berhenti di ${MONOPOLY_TILES[monopolyState.awaitingBuyTile]?.name} — Beli atau Lewati`
          : 'Selesai — Tekan AKHIRI GILIRAN';

  const subInfo = monopolyState.players
    .map((p) => `P${p.seat + 1}:$${p.cash}`)
    .join(' ');

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full touch-none" />

      <GameOverlayChrome
        turnHint={easyAdvice || turnHint}
        subInfo={subInfo}
        isMyTurn={isMyTurn}
        eventBanner={eventBanner}
        cameraControls={{
          isTopCamera,
          onZoomIn: () => {
            zoomFactorRef.current = Math.min(2.1, zoomFactorRef.current + 0.22);
            applyCameraRef.current();
          },
          onZoomOut: () => {
            zoomFactorRef.current = Math.max(0.7, zoomFactorRef.current - 0.22);
            applyCameraRef.current();
          },
          onResetView: () => {
            zoomFactorRef.current = 1;
            applyCameraRef.current();
          },
          onToggleTopCamera: () => {
            const next = !isTopCamera;
            isTopCameraRef.current = next;
            zoomFactorRef.current = 1;
            setIsTopCamera(next);
            applyCameraRef.current();
          },
        }}
        bottomControls={
          <div className="flex flex-col gap-2">
            {((isMyTurn && monopolyState.awaitingBuyTile !== null) || canBuild) && (
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/35 border border-emerald-400/35 px-3 py-1.5 text-xs text-white shadow-lg">
                {isMyTurn && monopolyState.awaitingBuyTile !== null && (
                  <>
                    <button
                      type="button"
                      onClick={() => onAction({ type: 'buy' })}
                      className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500/85 px-4 font-bold text-black hover:bg-emerald-400 whitespace-nowrap"
                    >
                      <Check className="h-4 w-4" />
                      Beli {MONOPOLY_TILES[monopolyState.awaitingBuyTile]?.name} ($
                      {MONOPOLY_TILES[monopolyState.awaitingBuyTile]?.price})
                    </button>
                    <button
                      type="button"
                      onClick={() => onAction({ type: 'skip_buy' })}
                      className="min-h-[44px] rounded-xl border border-white/20 bg-black/30 px-4 font-semibold hover:bg-black/50 whitespace-nowrap"
                    >
                      Lewati
                    </button>
                  </>
                )}

                {canBuild && currentTile && (
                  <button
                    type="button"
                    onClick={() => onAction({ type: 'build', tileIndex: currentTile.index })}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/30 px-4 font-semibold text-emerald-200 hover:bg-emerald-500/45 whitespace-nowrap"
                  >
                    <Building2 className="h-4 w-4" />
                    Bangun Rumah ($50)
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/35 border border-white/15 p-1.5 text-xs text-white shadow-lg">
              {isMyTurn && me?.inJail && !monopolyState.hasRolled && (
                <button
                  type="button"
                  onClick={() => onAction({ type: 'pay_jail' })}
                  className="min-h-[44px] rounded-xl border border-amber-400/45 bg-amber-500/25 px-4 font-semibold text-amber-200 hover:bg-amber-500/40 whitespace-nowrap"
                >
                  Bayar Denda ($50)
                </button>
              )}

              <button
                type="button"
                disabled={!isMyTurn || monopolyState.hasRolled}
                onClick={() => onAction({ type: 'roll' })}
                className="flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-amber-500/80 px-5 text-sm font-extrabold text-black hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap"
              >
                <Dices className="h-5 w-5" />
                {monopolyState.dice
                  ? `Dadu: ${monopolyState.dice[0]} + ${monopolyState.dice[1]}`
                  : isMyTurn
                    ? 'LEMPAR 2 DADU'
                    : 'Menunggu Giliran'}
              </button>

              {isMyTurn && monopolyState.hasRolled && monopolyState.awaitingBuyTile === null && (
                <button
                  type="button"
                  onClick={() => onAction({ type: 'end_turn' })}
                  className="flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-blue-600/80 px-5 text-sm font-extrabold text-white hover:bg-blue-500 whitespace-nowrap"
                >
                  <SkipForward className="h-4 w-4" />
                  GILIRAN SELESAI
                </button>
              )}
            </div>
          </div>
        }
      />
    </div>
  );
};
