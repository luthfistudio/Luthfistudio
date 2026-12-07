import React, { useEffect, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';
import { RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ChessState, GraphicsQuality } from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { fitOrbitCameraToBoard } from '../utils/cameraFit';
import { playWoodTap } from '../utils/soundFx';
import { createStudioScene, createWoodTexture, StudioRig } from '../utils/threeSetup';
import { getChessHintMove, getMovableChessSquares } from './gameGuides';

interface Chess3DGameProps {
  chessState: ChessState;
  mySeat: number | null;
  graphicsQuality: GraphicsQuality;
  easyMode: boolean;
  hintSignal?: number;
  onAction: (action: Record<string, unknown>) => void;
}

const SQ_SIZE = 0.24;
const BOARD_Y = 0.08;

/** Mengubah notasi petak catur (mis. 'e4') menjadi koordinat 3D dunia (x, z). */
function squareToWorld(sq: string): [number, number] {
  const file = sq.charCodeAt(0) - 97;
  const rank = Number(sq[1]) - 1;
  return [(file - 3.5) * SQ_SIZE, (3.5 - rank) * SQ_SIZE];
}

/** Membuat geometri bidak Staunton 3D dengan LatheGeometry. */
function createStauntonGeometry(type: string): THREE.BufferGeometry {
  const profiles: Record<string, Array<[number, number]>> = {
    p: [[0, 0], [0.068, 0], [0.068, 0.02], [0.048, 0.035], [0.026, 0.11], [0.036, 0.125], [0.022, 0.135], [0.038, 0.17], [0.025, 0.2], [0, 0.21]],
    r: [[0, 0], [0.078, 0], [0.078, 0.022], [0.056, 0.045], [0.042, 0.16], [0.058, 0.19], [0.058, 0.235], [0.042, 0.235], [0.042, 0.215], [0, 0.215]],
    n: [[0, 0], [0.076, 0], [0.076, 0.024], [0.052, 0.045], [0.038, 0.11], [0.052, 0.17], [0.032, 0.24], [0.012, 0.255], [0, 0.255]],
    b: [[0, 0], [0.074, 0], [0.074, 0.022], [0.05, 0.045], [0.028, 0.16], [0.045, 0.2], [0.036, 0.25], [0.016, 0.28], [0, 0.295]],
    q: [[0, 0], [0.082, 0], [0.082, 0.025], [0.058, 0.05], [0.03, 0.2], [0.052, 0.24], [0.062, 0.29], [0.04, 0.31], [0.018, 0.33], [0, 0.34]],
    k: [[0, 0], [0.086, 0], [0.086, 0.026], [0.06, 0.052], [0.034, 0.22], [0.058, 0.27], [0.054, 0.32], [0.024, 0.35], [0.024, 0.385], [0, 0.39]],
  };
  const pts = (profiles[type] || profiles.p).map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 28);
}

/** Membuat tekstur simbol mahkota/jenis bidak agar jelas dikenali dari pandangan atas. */
function createTopSymbolTexture(type: string, isWhite: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const symbols: Record<string, string> = {
    k: '♔',
    q: '♕',
    r: '♖',
    b: '♗',
    n: '♘',
    p: '●',
  };
  ctx.clearRect(0, 0, 96, 96);
  ctx.fillStyle = isWhite ? '#3b2412' : '#f3d285';
  ctx.font = 'bold 54px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbols[type] || '●', 48, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Chess3DGame: React.FC<Chess3DGameProps> = ({
  chessState,
  mySeat,
  graphicsQuality,
  easyMode,
  hintSignal = 0,
  onAction,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<StudioRig | null>(null);
  const chessRef = useRef<Chess>(new Chess(chessState.fen));
  const stateRef = useRef<ChessState>(chessState);
  const mySeatRef = useRef<number | null>(mySeat);
  const onActionRef = useRef(onAction);
  const easyModeRef = useRef(easyMode);

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<'q' | 'r' | 'n' | 'b'>('q');
  const [hintMove, setHintMove] = useState<{ from: string; to: string; reason: string } | null>(null);
  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const [isTopCamera, setIsTopCamera] = useState(false);

  const selectedRef = useRef<string | null>(null);
  const promotionRef = useRef(promotion);
  const hintRef = useRef(hintMove);
  const isTopCameraRef = useRef(false);
  const zoomFactorRef = useRef(1);
  const applyCameraRef = useRef<() => void>(() => {});

  const clearSelectFnRef = useRef<() => void>(() => {});
  const refreshHighlightFnRef = useRef<() => void>(() => {});
  const syncPiecesFnRef = useRef<() => void>(() => {});
  const optimisticFenRef = useRef<string | null>(null);

  useEffect(() => {
    easyModeRef.current = easyMode;
    refreshHighlightFnRef.current();
  }, [easyMode]);

  useEffect(() => {
    promotionRef.current = promotion;
  }, [promotion]);

  useEffect(() => {
    hintRef.current = hintMove;
    refreshHighlightFnRef.current();
  }, [hintMove]);

  useEffect(() => {
    mySeatRef.current = mySeat;
    onActionRef.current = onAction;
  }, [mySeat, onAction]);

  // Dengarkan tombol Hint dari main toolbar atas
  useEffect(() => {
    if (!hintSignal) return;
    const st = stateRef.current;
    const seat = mySeatRef.current;
    if (seat === null || st.activeSeat !== seat || st.isCheckmate || st.isDraw) return;
    const h = getChessHintMove(st.fen);
    if (h) {
      setHintMove(h);
      setEventBanner(`Saran: ${h.from.toUpperCase()} → ${h.to.toUpperCase()} (${h.reason})`);
      window.setTimeout(() => setEventBanner(null), 2600);
    }
  }, [hintSignal]);

  // Deteksi kejadian penting catur (Skak, Bidak dimakan, Promosi, Skakmat) tanpa suara ganda saat move optimistik
  useEffect(() => {
    const prevMoveCount = stateRef.current.moveHistory.length;
    const wasOptimistic = optimisticFenRef.current === chessState.fen;
    optimisticFenRef.current = null;
    stateRef.current = chessState;
    chessRef.current = new Chess(chessState.fen);
    setSelectedSquare(null);
    selectedRef.current = null;
    setHintMove(null);
    if (!wasOptimistic) {
      syncPiecesFnRef.current();
    }
    refreshHighlightFnRef.current();

    if (chessState.moveHistory.length > prevMoveCount) {
      if (!wasOptimistic) playWoodTap();
      const lastSan = chessState.moveHistory[chessState.moveHistory.length - 1] || '';
      let notice: string | null = null;
      if (chessState.isCheckmate) notice = 'Skakmat! Permainan selesai!';
      else if (chessState.inCheck) notice = 'Skak! Lindungi Raja!';
      else if (lastSan.includes('=')) notice = 'Promosi Bidak!';
      else if (lastSan.includes('x')) notice = 'Bidak dimakan!';

      if (notice) {
        setEventBanner(notice);
        const t = window.setTimeout(() => setEventBanner(null), 2600);
        return () => clearTimeout(t);
      }
    }
  }, [chessState]);

  useEffect(() => {
    rigRef.current?.applyQuality(graphicsQuality);
  }, [graphicsQuality]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const flipBoard = mySeat !== null && mySeat % 2 === 1;
    const rig = createStudioScene(container, graphicsQuality, {
      bgColor: 0x06080c,
      fogDensity: 0.04,
      cameraFov: 41,
      cameraPos: [0, 2.5, flipBoard ? -2.0 : 2.0],
    });
    rigRef.current = rig;
    const { renderer, scene, camera, isSoftwareGl } = rig;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 1.45;
    controls.maxDistance = 6.0;
    controls.minPolarAngle = 0.04;
    controls.maxPolarAngle = Math.PI * 0.46;

    /** Menyesuaikan posisi kamera 3D atau tampilan atas sesuai ukuran layar dan level zoom. */
    const fitChessCamera = () => {
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      const dir = isTopCameraRef.current
        ? new THREE.Vector3(0, 1, flipBoard ? -0.02 : 0.02)
        : new THREE.Vector3(0, 1.4, flipBoard ? -1.12 : 1.12);
      const { pos } = fitOrbitCameraToBoard(
        camera,
        controls.target,
        w,
        h,
        {
          halfWidth: SQ_SIZE * 4 + 0.14,
          halfDepth: SQ_SIZE * 4 + 0.14,
          boardY: BOARD_Y,
          viewDir: dir,
          margin: w < h ? 1.12 : 1.08,
        },
        zoomFactorRef.current
      );
      camera.position.copy(pos);
      controls.update();
    };
    applyCameraRef.current = fitChessCamera;

    // Alas meja kayu alami
    const woodTex = createWoodTexture(renderer, '#361a0b', '#1d0c04');
    const frameMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.42, metalness: 0.06 });
    const baseFrame = new THREE.Mesh(
      new THREE.BoxGeometry(SQ_SIZE * 8 + 0.24, 0.08, SQ_SIZE * 8 + 0.24),
      frameMat
    );
    baseFrame.position.y = BOARD_Y / 2;
    baseFrame.receiveShadow = true;
    baseFrame.castShadow = true;
    scene.add(baseFrame);

    // 64 Petak papan catur bernuansa kayu klasik hangat (tidak silau)
    const lightSqMat = new THREE.MeshStandardMaterial({ color: 0xdcc7a1, roughness: 0.58 });
    const darkSqMat = new THREE.MeshStandardMaterial({ color: 0x52301c, roughness: 0.58 });
    const sqGeo = new THREE.BoxGeometry(SQ_SIZE, 0.02, SQ_SIZE);
    const squareMeshes: THREE.Mesh[] = [];

    for (let rank = 1; rank <= 8; rank++) {
      for (let file = 0; file < 8; file++) {
        const sqName = `${String.fromCharCode(97 + file)}${rank}`;
        const isLight = (file + rank) % 2 === 1;
        const sqMesh = new THREE.Mesh(sqGeo, isLight ? lightSqMat : darkSqMat);
        const [wx, wz] = squareToWorld(sqName);
        sqMesh.position.set(wx, BOARD_Y + 0.005, wz);
        sqMesh.receiveShadow = true;
        sqMesh.userData.square = sqName;
        sqMesh.layers.enable(1);
        scene.add(sqMesh);
        squareMeshes.push(sqMesh);
      }
    }

    // Penanda sorotan
    const selectRing = new THREE.Mesh(
      new THREE.RingGeometry(SQ_SIZE * 0.36, SQ_SIZE * 0.46, 24),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = BOARD_Y + 0.018;
    selectRing.visible = false;
    scene.add(selectRing);

    const lastMoveGeo = new THREE.PlaneGeometry(SQ_SIZE * 0.92, SQ_SIZE * 0.92);
    const lastMoveMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const lastFromMark = new THREE.Mesh(lastMoveGeo, lastMoveMat);
    const lastToMark = new THREE.Mesh(lastMoveGeo, lastMoveMat);
    lastFromMark.rotation.x = -Math.PI / 2;
    lastToMark.rotation.x = -Math.PI / 2;
    lastFromMark.position.y = BOARD_Y + 0.016;
    lastToMark.position.y = BOARD_Y + 0.016;
    lastFromMark.visible = false;
    lastToMark.visible = false;
    scene.add(lastFromMark, lastToMark);

    const legalDots: THREE.Mesh[] = [];
    const dotGeo = new THREE.CircleGeometry(SQ_SIZE * 0.16, 18);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
    const captureMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 32; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.rotation.x = -Math.PI / 2;
      dot.position.y = BOARD_Y + 0.019;
      dot.visible = false;
      scene.add(dot);
      legalDots.push(dot);
    }

    const movableRings: THREE.Mesh[] = [];
    const movableGeo = new THREE.RingGeometry(SQ_SIZE * 0.34, SQ_SIZE * 0.42, 20);
    const movableMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    for (let i = 0; i < 16; i++) {
      const r = new THREE.Mesh(movableGeo, movableMat);
      r.rotation.x = -Math.PI / 2;
      r.position.y = BOARD_Y + 0.017;
      r.visible = false;
      scene.add(r);
      movableRings.push(r);
    }

    const hintFromRing = new THREE.Mesh(
      new THREE.RingGeometry(SQ_SIZE * 0.38, SQ_SIZE * 0.48, 24),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide })
    );
    const hintToRing = hintFromRing.clone();
    hintFromRing.rotation.x = -Math.PI / 2;
    hintToRing.rotation.x = -Math.PI / 2;
    hintFromRing.position.y = BOARD_Y + 0.02;
    hintToRing.position.y = BOARD_Y + 0.02;
    hintFromRing.visible = false;
    hintToRing.visible = false;
    scene.add(hintFromRing, hintToRing);

    // Bidak Staunton 3D + lencana simbol atas agar langsung jelas dari pandangan top-down
    const pieceGeos: Record<string, THREE.BufferGeometry> = {
      p: createStauntonGeometry('p'),
      r: createStauntonGeometry('r'),
      n: createStauntonGeometry('n'),
      b: createStauntonGeometry('b'),
      q: createStauntonGeometry('q'),
      k: createStauntonGeometry('k'),
    };
    const pieceHeights: Record<string, number> = { p: 0.212, r: 0.237, n: 0.257, b: 0.297, q: 0.342, k: 0.392 };
    const capGeo = new THREE.PlaneGeometry(SQ_SIZE * 0.44, SQ_SIZE * 0.44);
    const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xece0c8, roughness: 0.28, clearcoat: 0.35 });
    const blackMat = new THREE.MeshPhysicalMaterial({ color: 0x1c1f29, roughness: 0.25, clearcoat: 0.45 });

    const capMats: Record<string, THREE.MeshBasicMaterial> = {};
    for (const t of ['p', 'r', 'n', 'b', 'q', 'k']) {
      for (const c of ['w', 'b']) {
        const tex = createTopSymbolTexture(t, c === 'w');
        capMats[`${c}_${t}`] = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
        });
      }
    }

    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);

    let lastAnimatedKey = '';
    let glideAnim: {
      mesh: THREE.Mesh;
      cap: THREE.Mesh;
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
      baseY: number;
      capOffsetY: number;
      progress: number;
    } | null = null;

    /** Menyinkronkan model bidak 3D dengan posisi FEN terbaru serta animasi meluncur real-time. */
    const syncPiecesFromFen = () => {
      while (piecesGroup.children.length > 0) {
        piecesGroup.remove(piecesGroup.children[0]);
      }
      glideAnim = null;
      const st = stateRef.current;
      const lm = st.lastMove;
      const lmKey = lm ? `${st.moveHistory.length}:${lm.from}->${lm.to}` : '';
      const shouldGlide = Boolean(lm && lmKey !== lastAnimatedKey);
      if (lmKey) lastAnimatedKey = lmKey;

      const board = chessRef.current.board();
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const piece = board[r][f];
          if (!piece) continue;
          const rank = 8 - r;
          const sq = `${String.fromCharCode(97 + f)}${rank}`;
          const [wx, wz] = squareToWorld(sq);

          const mesh = new THREE.Mesh(pieceGeos[piece.type], piece.color === 'w' ? whiteMat : blackMat);
          mesh.position.set(wx, BOARD_Y + 0.015, wz);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.userData.square = sq;
          mesh.layers.enable(1);
          piecesGroup.add(mesh);

          // Simbol pengenal di puncak bidak untuk pandangan atas
          const cap = new THREE.Mesh(capGeo, capMats[`${piece.color}_${piece.type}`]);
          cap.rotation.x = -Math.PI / 2;
          if (flipBoard) cap.rotation.z = Math.PI;
          cap.position.set(wx, BOARD_Y + 0.015 + pieceHeights[piece.type], wz);
          cap.userData.square = sq;
          cap.layers.enable(1);
          piecesGroup.add(cap);

          if (shouldGlide && lm && sq === lm.to) {
            const [fx, fz] = squareToWorld(lm.from);
            mesh.position.set(fx, BOARD_Y + 0.015, fz);
            cap.position.set(fx, BOARD_Y + 0.015 + pieceHeights[piece.type], fz);
            glideAnim = {
              mesh,
              cap,
              fromX: fx,
              fromZ: fz,
              toX: wx,
              toZ: wz,
              baseY: BOARD_Y + 0.015,
              capOffsetY: pieceHeights[piece.type],
              progress: 0,
            };
          }
        }
      }
    };
    syncPiecesFromFen();
    syncPiecesFnRef.current = syncPiecesFromFen;

    /** Memperbarui semua sorotan papan: langkah terakhir, bidak terpilih, petak sah, dan Mode Mudah. */
    const updateHighlights = () => {
      const st = stateRef.current;
      const seat = mySeatRef.current;
      const myColor = seat === null ? null : seat % 2 === 0 ? 'w' : 'b';
      const canAct = Boolean(myColor && st.activeSeat === seat && st.turn === myColor && !st.isCheckmate && !st.isDraw);

      if (st.lastMove) {
        const [fx, fz] = squareToWorld(st.lastMove.from);
        const [tx, tz] = squareToWorld(st.lastMove.to);
        lastFromMark.position.set(fx, BOARD_Y + 0.016, fz);
        lastToMark.position.set(tx, BOARD_Y + 0.016, tz);
        lastFromMark.visible = true;
        lastToMark.visible = true;
      } else {
        lastFromMark.visible = false;
        lastToMark.visible = false;
      }

      if (hintRef.current && canAct) {
        const [hx, hz] = squareToWorld(hintRef.current.from);
        const [tx, tz] = squareToWorld(hintRef.current.to);
        hintFromRing.position.set(hx, BOARD_Y + 0.02, hz);
        hintToRing.position.set(tx, BOARD_Y + 0.02, tz);
        hintFromRing.visible = true;
        hintToRing.visible = true;
      } else {
        hintFromRing.visible = false;
        hintToRing.visible = false;
      }

      const sel = selectedRef.current;
      if (!sel) {
        selectRing.visible = false;
        legalDots.forEach((d) => (d.visible = false));

        if (canAct && easyModeRef.current) {
          const movable = Array.from(getMovableChessSquares(st.fen));
          movableRings.forEach((ring, i) => {
            if (i < movable.length) {
              const [mx, mz] = squareToWorld(movable[i]);
              ring.position.set(mx, BOARD_Y + 0.017, mz);
              ring.visible = true;
            } else {
              ring.visible = false;
            }
          });
        } else {
          movableRings.forEach((r) => (r.visible = false));
        }
        return;
      }

      movableRings.forEach((r) => (r.visible = false));
      const [sx, sz] = squareToWorld(sel);
      selectRing.position.set(sx, BOARD_Y + 0.018, sz);
      selectRing.visible = true;

      const moves = chessRef.current.moves({ square: sel as Square, verbose: true });
      legalDots.forEach((d, i) => {
        if (i < moves.length) {
          const [mx, mz] = squareToWorld(moves[i].to);
          d.position.set(mx, BOARD_Y + 0.019, mz);
          d.material = moves[i].captured ? captureMat : dotMat;
          d.visible = true;
        } else {
          d.visible = false;
        }
      });
    };

    refreshHighlightFnRef.current = updateHighlights;
    clearSelectFnRef.current = () => {
      selectedRef.current = null;
      setSelectedSquare(null);
      updateHighlights();
    };
    updateHighlights();

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 14) return;
      const st = stateRef.current;
      const seat = mySeatRef.current;
      const myColor = seat === 0 ? 'w' : seat === 1 ? 'b' : null;
      if (!myColor || st.activeSeat !== seat || st.turn !== myColor || st.isCheckmate || st.isDraw) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // Raycast petak papan & bidak 3D secara terpisah agar bidak tinggi tidak menghalangi klik petak di belakangnya
      const boardHits = raycaster.intersectObjects(squareMeshes, false);
      const pieceHits = raycaster.intersectObjects(piecesGroup.children, false);
      const sqFromBoard = boardHits[0]?.object.userData.square as string | undefined;
      const sqFromPiece = pieceHits[0]?.object.userData.square as string | undefined;

      const currentSel = selectedRef.current;
      if (currentSel) {
        const legal = chessRef.current.moves({ square: currentSel as Square, verbose: true });
        const found =
          (sqFromBoard ? legal.find((m) => m.to === sqFromBoard) : undefined) ||
          (sqFromPiece ? legal.find((m) => m.to === sqFromPiece) : undefined);

        if (found) {
          const isPromo = Boolean(found.promotion || found.flags.includes('p'));
          const payload: Record<string, unknown> = { type: 'move', from: currentSel, to: found.to };
          if (isPromo) payload.promotion = promotionRef.current;

          // Terapkan langkah optimistik langsung di papan agar nol delay saat pemain menekan petak
          try {
            const moved = chessRef.current.move({
              from: currentSel as Square,
              to: found.to as Square,
              promotion: isPromo ? promotionRef.current : undefined,
            });
            if (moved) {
              optimisticFenRef.current = chessRef.current.fen();
              playWoodTap();
              syncPiecesFromFen();
            }
          } catch {
            // Biarkan server memvalidasi jika terjadi perbedaan state
          }

          onActionRef.current(payload);
          selectedRef.current = null;
          setSelectedSquare(null);
          updateHighlights();
          return;
        }
      }

      // Pilih bidak milik sendiri (prioritaskan bidak 3D yang tersentuh lalu petak papan)
      const pickCandidate =
        (sqFromPiece && chessRef.current.get(sqFromPiece as Square)?.color === myColor ? sqFromPiece : undefined) ||
        (sqFromBoard && chessRef.current.get(sqFromBoard as Square)?.color === myColor ? sqFromBoard : undefined);

      if (pickCandidate) {
        selectedRef.current = pickCandidate;
        setSelectedSquare(pickCandidate);
      } else {
        selectedRef.current = null;
        setSelectedSquare(null);
      }
      updateHighlights();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      fitChessCamera();
      renderer.setSize(w, h);
    };
    onResize();
    window.addEventListener('resize', onResize);
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const clock = new THREE.Clock();
    let lastFen = chessState.fen;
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
      const targetFen = optimisticFenRef.current || stateRef.current.fen;
      if (targetFen !== lastFen) {
        lastFen = targetFen;
        syncPiecesFromFen();
        updateHighlights();
      }

      if (glideAnim) {
        glideAnim.progress = Math.min(1, glideAnim.progress + dt / 0.38);
        const t = glideAnim.progress;
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const cx = glideAnim.fromX + (glideAnim.toX - glideAnim.fromX) * ease;
        const cz = glideAnim.fromZ + (glideAnim.toZ - glideAnim.fromZ) * ease;
        const arc = Math.sin(t * Math.PI) * 0.13;
        glideAnim.mesh.position.set(cx, glideAnim.baseY + arc, cz);
        glideAnim.cap.position.set(cx, glideAnim.baseY + glideAnim.capOffsetY + arc, cz);
        if (t >= 1) glideAnim = null;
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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      woodTex.dispose();
      frameMat.dispose();
      lightSqMat.dispose();
      darkSqMat.dispose();
      sqGeo.dispose();
      capGeo.dispose();
      Object.values(capMats).forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      lastMoveGeo.dispose();
      lastMoveMat.dispose();
      dotGeo.dispose();
      dotMat.dispose();
      captureMat.dispose();
      movableGeo.dispose();
      movableMat.dispose();
      Object.values(pieceGeos).forEach((g) => g.dispose());
      whiteMat.dispose();
      blackMat.dispose();
      rig.dispose();
    };
  }, [mySeat]);

  const myColor = mySeat === null ? 'Penonton' : mySeat % 2 === 0 ? 'Tim Putih' : 'Tim Hitam';
  const isMyTurn = mySeat !== null && chessState.activeSeat === mySeat && !chessState.isCheckmate && !chessState.isDraw;

  const turnHint = chessState.isCheckmate || chessState.isDraw
    ? chessState.statusMessage
    : !isMyTurn
      ? 'Menunggu langkah lawan...'
      : selectedSquare
        ? `Bidak ${selectedSquare.toUpperCase()} dipilih — Sentuh titik hijau untuk melangkah`
        : easyMode
          ? 'Giliran kamu: pilih bidak bercahaya biru untuk melangkah'
          : 'Giliran kamu: pilih bidak yang mau digerakkan';

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full touch-none" />

      <GameOverlayChrome
        turnHint={turnHint}
        subInfo={myColor}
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
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/35 border border-white/15 px-3 py-1.5 text-xs text-white shadow-lg">
            {selectedSquare && (
              <button
                type="button"
                onClick={() => clearSelectFnRef.current()}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-500/80 px-4 text-xs font-bold text-black hover:bg-amber-400 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                Batal Pilih
              </button>
            )}

            <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-black/25 px-2 py-1">
              <span className="text-[11px] text-white/75 mr-1">Promosi:</span>
              {(
                [
                  { id: 'q', label: 'Ratu' },
                  { id: 'r', label: 'Benteng' },
                  { id: 'n', label: 'Kuda' },
                  { id: 'b', label: 'Gajah' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPromotion(p.id)}
                  className={`min-h-[36px] rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                    promotion === p.id ? 'bg-amber-500/85 text-black' : 'text-white/85 hover:bg-white/15'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        }
      />
    </div>
  );
};
