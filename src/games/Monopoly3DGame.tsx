import React, { useEffect, useRef, useState } from 'react';
import { Building2, Check, Dices, MapPin, SkipForward, X } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  GraphicsQuality,
  MONOPOLY_TILES,
  MonopolyState,
  MonopolyTileDef,
  RoomPlayer,
} from '../../shared/gameTypes';
import { GameOverlayChrome } from '../components/GameOverlayChrome';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { fitOrbitCameraToBoard } from '../utils/cameraFit';
import { CityArtwork, getMonopolyCityArt, MONOPOLY_CITY_IMAGES } from '../utils/monopolyCityArt';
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
  players?: RoomPlayer[];
  mySeat: number | null;
  graphicsQuality: GraphicsQuality;
  easyMode: boolean;
  hintSignal?: number;
  onAction: (action: Record<string, unknown>) => void;
}

const BOARD_SIZE = 2.6;
const HALF = BOARD_SIZE / 2;
const BOARD_Y = 0.08;
const SEAT_COLORS = [0xf59e0b, 0x3b82f6, 0x10b981, 0xef4444];
const SEAT_HEX = ['#f59e0b', '#3b82f6', '#10b981', '#ef4444'];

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

/** Menggambar dan memperbarui tekstur papan Monopoly Kota Indonesia beserta foto kota & tanda kepemilikan. */
function createMonopolyBoardController(renderer: THREE.WebGLRenderer, initialOwners: Record<number, number>) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const loadedImgs = new Map<string, HTMLImageElement>();
  let latestOwners: Record<number, number> = { ...initialOwners };
  let latestSeatHex: string[] = [...SEAT_HEX];
  let lastDrawSignature = '';
  let disposed = false;

  const drawBoard = (owners: Record<number, number>, force = false) => {
    const sig = `${JSON.stringify(owners)}|${latestSeatHex.join(',')}`;
    if (!force && sig === lastDrawSignature) return;
    lastDrawSignature = sig;
    latestOwners = { ...owners };

    // Latar tengah papan bertema Nusantara hangat
    const centerGrad = ctx.createRadialGradient(512, 512, 40, 512, 512, 520);
    centerGrad.addColorStop(0, '#d8eadb');
    centerGrad.addColorStop(1, '#b6d2bc');
    ctx.fillStyle = centerGrad;
    ctx.fillRect(0, 0, 1024, 1024);

    // Bingkai dalam & judul Monopoly Kota Indonesia
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 6;
    ctx.strokeRect(138, 138, 748, 748);
    ctx.strokeStyle = 'rgba(20, 83, 45, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(150, 150, 724, 724);

    // Pita bendera Merah Putih mini di atas judul tengah
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(432, 378, 160, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(432, 390, 160, 12);
    ctx.strokeStyle = 'rgba(15,23,42,0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(432, 378, 160, 24);

    ctx.fillStyle = '#0f3d21';
    ctx.font = 'bold 52px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NUSANTARA', 512, 444);

    ctx.fillStyle = '#14532d';
    ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MONOPOLY 3D', 512, 492);

    ctx.fillStyle = 'rgba(20, 83, 45, 0.78)';
    ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('KOTA-KOTA BESAR INDONESIA', 512, 532);

    const cell = 1024 / 11;
    ctx.lineWidth = 2;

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

      // Warna dasar petak
      if (tile.type === 'go') ctx.fillStyle = '#dcfce7';
      else if (tile.type === 'jail' || tile.type === 'gotojail') ctx.fillStyle = '#fee2e2';
      else if (tile.type === 'parking') ctx.fillStyle = '#fef3c7';
      else if (tile.type === 'chance' || tile.type === 'chest') ctx.fillStyle = '#e0f2fe';
      else ctx.fillStyle = '#f5f2e8';

      ctx.fillRect(x, y, cell, cell);

      // Gambar foto kota Indonesia di dalam petak properti/stasiun/utilitas
      const art = getMonopolyCityArt(tile);
      const img = art ? loadedImgs.get(art.imageSrc) : undefined;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = 0.76;
        if (tile.index <= 10) {
          ctx.drawImage(img, x + 3, y + cell * 0.24, cell - 6, cell * 0.42);
        } else if (tile.index <= 20) {
          ctx.drawImage(img, x + 3, y + 3, cell * 0.72, cell * 0.48);
        } else if (tile.index <= 30) {
          ctx.drawImage(img, x + 3, y + 3, cell - 6, cell * 0.44);
        } else {
          ctx.drawImage(img, x + cell * 0.25, y + 3, cell * 0.72, cell * 0.48);
        }
        ctx.restore();
      }

      // Garis batas petak
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cell, cell);

      // Strip warna grup kota
      if (tile.color) {
        ctx.fillStyle = tile.color;
        if (tile.index <= 10) ctx.fillRect(x, y, cell, cell * 0.22);
        else if (tile.index <= 20) ctx.fillRect(x + cell * 0.78, y, cell * 0.22, cell);
        else if (tile.index <= 30) ctx.fillRect(x, y + cell * 0.78, cell, cell * 0.22);
        else ctx.fillRect(x, y, cell * 0.22, cell);
      }

      // Tanda kepemilikan di sudut petak jika sudah dibeli
      const ownerSeat = owners[tile.index];
      if (ownerSeat !== undefined) {
        ctx.fillStyle = latestSeatHex[ownerSeat % 4] || SEAT_HEX[ownerSeat % 4];
        ctx.beginPath();
        ctx.arc(x + cell - 13, y + 13, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Label nama kota & harga (dengan backing putih tipis agar selalu terbaca jelas)
      const labelY = tile.index > 20 && tile.index < 30 ? y + cell * 0.56 : y + cell * 0.75;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillRect(x + 2, labelY - 12, cell - 4, tile.price ? 27 : 18);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const shortName = tile.name.replace('Jl. ', '').slice(0, 12);
      ctx.fillText(shortName, x + cell / 2, labelY - 3);

      if (tile.price) {
        ctx.fillStyle = '#065f46';
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.fillText(`$${tile.price}`, x + cell / 2, labelY + 9);
      } else if (tile.city) {
        ctx.fillStyle = '#334155';
        ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(tile.city.slice(0, 11), x + cell / 2, labelY + 9);
      }
    }

    tex.needsUpdate = true;
  };

  // Preload seluruh foto kota Indonesia agar tergambar langsung ke papan 3D
  const uniqueUrls = Array.from(new Set(Object.values(MONOPOLY_CITY_IMAGES).map((a) => a.imageSrc)));
  for (const url of uniqueUrls) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!disposed) drawBoard(latestOwners, true);
    };
    img.src = url;
    loadedImgs.set(url, img);
  }

  drawBoard(initialOwners, true);

  return {
    texture: tex,
    updateOwners: (owners: Record<number, number>, seatColors?: string[]) => {
      if (seatColors && seatColors.length >= 4) {
        latestSeatHex = [...seatColors];
      }
      drawBoard(owners, false);
    },
    dispose: () => {
      disposed = true;
      tex.dispose();
    },
  };
}

/**
 * Membuat pion Monopoly 3D dengan siluet khas (Topi Bangsawan vs Mobil Sport)
 * serta pedestal KITA (Hijau Zamrud) vs MUSUH (Merah Menyala) yang sangat jelas.
 */
function createMonopolyTokenGroup(seat: number): {
  group: THREE.Group;
  bodyMat: THREE.MeshPhysicalMaterial;
  pedestalMat: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: SEAT_COLORS[seat % 4],
    metalness: 0.45,
    roughness: 0.22,
    clearcoat: 0.65,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    metalness: 0.65,
    roughness: 0.25,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.65,
    roughness: 0.3,
  });
  mats.push(bodyMat, trimMat, wheelMat, pedestalMat);

  // Pedestal pijakan lebar untuk membedakan KITA vs MUSUH dari kamera atas maupun 3D
  const pedGeo = new THREE.CylinderGeometry(0.068, 0.074, 0.012, 24);
  geos.push(pedGeo);
  const ped = new THREE.Mesh(pedGeo, pedestalMat);
  ped.position.y = 0.006;
  group.add(ped);

  if (seat % 2 === 0) {
    // Pion 1: Topi Tinggi Bangsawan + Pita Emas & Permata Puncak
    const brimGeo = new THREE.CylinderGeometry(0.062, 0.064, 0.014, 24);
    const bandGeo = new THREE.CylinderGeometry(0.041, 0.04, 0.016, 22);
    const crownGeo = new THREE.CylinderGeometry(0.044, 0.036, 0.078, 22);
    const gemGeo = new THREE.SphereGeometry(0.016, 12, 10);
    geos.push(brimGeo, bandGeo, crownGeo, gemGeo);

    const brim = new THREE.Mesh(brimGeo, bodyMat);
    brim.position.y = 0.02;
    brim.castShadow = true;

    const band = new THREE.Mesh(bandGeo, trimMat);
    band.position.y = 0.035;

    const crown = new THREE.Mesh(crownGeo, bodyMat);
    crown.position.y = 0.074;
    crown.castShadow = true;

    const gem = new THREE.Mesh(gemGeo, trimMat);
    gem.position.y = 0.122;

    group.add(brim, band, crown, gem);
  } else {
    // Pion 2: Mobil Sport Balap dengan Kabin, 4 Roda, dan Spoiler
    const chassisGeo = new THREE.BoxGeometry(0.064, 0.028, 0.11);
    const cabinGeo = new THREE.BoxGeometry(0.05, 0.026, 0.056);
    const spoilerGeo = new THREE.BoxGeometry(0.066, 0.01, 0.018);
    const wheelGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.012, 14);
    geos.push(chassisGeo, cabinGeo, spoilerGeo, wheelGeo);

    const chassis = new THREE.Mesh(chassisGeo, bodyMat);
    chassis.position.y = 0.032;
    chassis.castShadow = true;

    const cabin = new THREE.Mesh(cabinGeo, trimMat);
    cabin.position.set(0, 0.056, -0.006);
    cabin.castShadow = true;

    const spoiler = new THREE.Mesh(spoilerGeo, bodyMat);
    spoiler.position.set(0, 0.052, -0.048);

    group.add(chassis, cabin, spoiler);

    for (const [wx, wz] of [
      [-0.034, 0.034],
      [0.034, 0.034],
      [-0.034, -0.034],
      [0.034, -0.034],
    ]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.022, wz);
      group.add(wheel);
    }
  }

  return {
    group,
    bodyMat,
    pedestalMat,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

interface PurchaseNotice {
  tile: MonopolyTileDef;
  art: CityArtwork | null;
  buyerSeat: number;
  buyerName: string;
  buyerAvatarUrl?: string | null;
  buyerColor: string;
  buyerIsBot: boolean;
  isSelf: boolean;
}

export const Monopoly3DGame: React.FC<Monopoly3DGameProps> = ({
  monopolyState,
  players = [],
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
  const updateBoardOwnersRef = useRef<(owners: Record<number, number>, seatColors?: string[]) => void>(() => {});
  const syncPedestalsRef = useRef<(seat: number | null) => void>(() => {});
  const syncPawnColorsRef = useRef<(plist: RoomPlayer[]) => void>(() => {});

  const [eventBanner, setEventBanner] = useState<string | null>(null);
  const [purchaseNotice, setPurchaseNotice] = useState<PurchaseNotice | null>(null);
  const [isTopCamera, setIsTopCamera] = useState(false);

  useEffect(() => {
    mySeatRef.current = mySeat;
    syncPedestalsRef.current(mySeat);
  }, [mySeat]);

  useEffect(() => {
    syncPawnColorsRef.current(players);
    const seatHexes = [0, 1, 2, 3].map((s) => players.find((pl) => pl.seatIndex === s)?.pawnColor || SEAT_HEX[s]);
    updateBoardOwnersRef.current(stateRef.current.owners, seatHexes);
  }, [players]);

  // Dengarkan tombol Hint dari main toolbar atas
  useEffect(() => {
    if (!hintSignal) return;
    const advice = getMonopolyHintText(stateRef.current, mySeatRef.current);
    if (advice) {
      setEventBanner(advice);
      const t = window.setTimeout(() => setEventBanner(null), 2800);
      return () => clearTimeout(t);
    }
  }, [hintSignal]);

  // Deteksi kejadian penting Monopoly + tampilkan NOTICE FOTO KOTA saat ada kota dibeli!
  useEffect(() => {
    const prev = stateRef.current;
    stateRef.current = monopolyState;
    const seatHexes = [0, 1, 2, 3].map((s) => players.find((pl) => pl.seatIndex === s)?.pawnColor || SEAT_HEX[s]);
    updateBoardOwnersRef.current(monopolyState.owners, seatHexes);

    if (monopolyState.dice && JSON.stringify(monopolyState.dice) !== JSON.stringify(prev.dice)) {
      diceSpinRef.current = 0.7;
      playDiceRattle();
    } else if (monopolyState.awaitingBuyTile === null && prev.dice) {
      playChime();
    }

    // Cek apakah ada properti kota Indonesia baru yang dibeli pemain atau bot
    const prevOwnerKeys = Object.keys(prev.owners);
    const currOwnerKeys = Object.keys(monopolyState.owners);
    const newlyBoughtKey = currOwnerKeys.find((k) => prev.owners[Number(k)] === undefined);

    let noticeTimer: number | undefined;
    if (newlyBoughtKey !== undefined) {
      const tileIdx = Number(newlyBoughtKey);
      const tile = MONOPOLY_TILES[tileIdx];
      const buyerSeat = monopolyState.owners[tileIdx];
      if (tile && buyerSeat !== undefined) {
        const buyer = players.find((p) => p.seatIndex === buyerSeat);
        const art = getMonopolyCityArt(tile);
        playChime();
        setPurchaseNotice({
          tile,
          art,
          buyerSeat,
          buyerName: buyer?.displayName || `Pemain ${buyerSeat + 1}`,
          buyerAvatarUrl: buyer?.avatarUrl,
          buyerColor: buyer?.avatarColor || SEAT_HEX[buyerSeat % 4],
          buyerIsBot: Boolean(buyer?.isBot),
          isSelf: mySeat === buyerSeat,
        });
        noticeTimer = window.setTimeout(() => {
          setPurchaseNotice((cur) => (cur?.tile.index === tileIdx ? null : cur));
        }, 4800);
      }
    }

    let notice: string | null = null;
    if (monopolyState.winnerSeat !== null) {
      const winName = players.find((p) => p.seatIndex === monopolyState.winnerSeat)?.displayName || `P${monopolyState.winnerSeat + 1}`;
      notice = `${winName} Menang!`;
    } else if (currOwnerKeys.length > prevOwnerKeys.length && newlyBoughtKey !== undefined) {
      const t = MONOPOLY_TILES[Number(newlyBoughtKey)];
      notice = `Kota ${t?.city || t?.name} dibeli!`;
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
        if (
          oldP.cash - p.cash > 0 &&
          monopolyState.awaitingBuyTile === null &&
          currOwnerKeys.length === prevOwnerKeys.length
        ) {
          notice = `P${p.seat + 1} bayar $${oldP.cash - p.cash}`;
          break;
        }
      }
    }

    let bannerTimer: number | undefined;
    if (notice) {
      setEventBanner(notice);
      bannerTimer = window.setTimeout(() => setEventBanner(null), 2600);
    }

    return () => {
      if (bannerTimer) clearTimeout(bannerTimer);
      if (noticeTimer) clearTimeout(noticeTimer);
    };
  }, [monopolyState, players, mySeat]);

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
    controls.dampingFactor = 0.12;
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

    const extraGeos: THREE.BufferGeometry[] = [];
    const extraMats: THREE.Material[] = [];

    // Meja alas ruang lounge hangat di bawah papan Monopoly
    const tableGeo = new THREE.PlaneGeometry(16, 16);
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x0b121c, roughness: 0.88, metalness: 0.06 });
    extraGeos.push(tableGeo);
    extraMats.push(tableMat);
    const loungeFloor = new THREE.Mesh(tableGeo, tableMat);
    loungeFloor.rotation.x = -Math.PI / 2;
    loungeFloor.receiveShadow = true;
    scene.add(loungeFloor);

    const woodTex = createWoodTexture(renderer, '#4a2511', '#220e05');
    const woodMat = new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.34, clearcoat: 0.55 });
    const baseGeo = new THREE.BoxGeometry(BOARD_SIZE + 0.24, 0.08, BOARD_SIZE + 0.24);
    extraGeos.push(baseGeo);
    const base = new THREE.Mesh(baseGeo, woodMat);
    base.position.y = BOARD_Y / 2;
    base.receiveShadow = true;
    base.castShadow = true;
    scene.add(base);

    // Plat sudut kuningan + pohon & lampu taman kota mini di 4 sudut bingkai papan agar terasa hidup
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a84e, metalness: 0.88, roughness: 0.2 });
    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
    const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.68 });

    const cornerCornerGeo = new THREE.BoxGeometry(0.14, 0.084, 0.14);
    const poleGeo = new THREE.CylinderGeometry(0.008, 0.011, 0.14, 10);
    const bulbGeo = new THREE.SphereGeometry(0.018, 12, 10);
    const trunkGeo = new THREE.CylinderGeometry(0.01, 0.014, 0.048, 8);
    const foliageGeo = new THREE.ConeGeometry(0.044, 0.095, 10);
    extraGeos.push(cornerCornerGeo, poleGeo, bulbGeo, trunkGeo, foliageGeo);
    extraMats.push(brassMat, lampPoleMat, lampBulbMat, treeTrunkMat, treeLeafMat);

    const edgeC = HALF + 0.09;
    for (const [cx, cz] of [[-edgeC, -edgeC], [edgeC, -edgeC], [-edgeC, edgeC], [edgeC, edgeC]]) {
      const brass = new THREE.Mesh(cornerCornerGeo, brassMat);
      brass.position.set(cx * 0.96, BOARD_Y / 2 + 0.002, cz * 0.96);
      scene.add(brass);

      const pole = new THREE.Mesh(poleGeo, lampPoleMat);
      pole.position.set(cx, BOARD_Y + 0.07, cz);
      pole.castShadow = true;
      scene.add(pole);

      const bulb = new THREE.Mesh(bulbGeo, lampBulbMat);
      bulb.position.set(cx, BOARD_Y + 0.148, cz);
      scene.add(bulb);

      const trunk = new THREE.Mesh(trunkGeo, treeTrunkMat);
      trunk.position.set(cx * 0.96 + (cx < 0 ? 0.09 : -0.09), BOARD_Y + 0.025, cz * 0.96);
      scene.add(trunk);

      const leaf = new THREE.Mesh(foliageGeo, treeLeafMat);
      leaf.position.set(cx * 0.96 + (cx < 0 ? 0.09 : -0.09), BOARD_Y + 0.078, cz * 0.96);
      leaf.castShadow = true;
      scene.add(leaf);
    }

    const boardController = createMonopolyBoardController(renderer, stateRef.current.owners);
    updateBoardOwnersRef.current = boardController.updateOwners;
    const boardMat = new THREE.MeshStandardMaterial({ map: boardController.texture, roughness: 0.6 });
    const boardTopGeo = new THREE.BoxGeometry(BOARD_SIZE, 0.015, BOARD_SIZE);
    extraGeos.push(boardTopGeo);
    const boardTop = new THREE.Mesh(boardTopGeo, boardMat);
    boardTop.position.y = BOARD_Y + 0.004;
    boardTop.receiveShadow = true;
    scene.add(boardTop);

    // Dekorasi Tengah Papan Real-Life: Tumpukan Kartu 3D Kesempatan & Dana Umum + Miniatur Tugu Monas Air Mancur
    const deckGeo = new THREE.BoxGeometry(0.28, 0.032, 0.18);
    const chanceDeckMat = new THREE.MeshPhysicalMaterial({ color: 0xf97316, roughness: 0.32, clearcoat: 0.4 });
    const chestDeckMat = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.32, clearcoat: 0.4 });
    extraGeos.push(deckGeo);
    extraMats.push(chanceDeckMat, chestDeckMat);

    const chanceDeck = new THREE.Mesh(deckGeo, chanceDeckMat);
    chanceDeck.position.set(0.46, BOARD_Y + 0.026, -0.44);
    chanceDeck.rotation.y = Math.PI / 4;
    chanceDeck.castShadow = true;
    scene.add(chanceDeck);

    const chestDeck = new THREE.Mesh(deckGeo, chestDeckMat);
    chestDeck.position.set(-0.46, BOARD_Y + 0.026, 0.44);
    chestDeck.rotation.y = Math.PI / 4;
    chestDeck.castShadow = true;
    scene.add(chestDeck);

    const monasGroup = new THREE.Group();
    monasGroup.position.set(0, BOARD_Y + 0.012, -0.22);
    const monasBaseGeo = new THREE.CylinderGeometry(0.15, 0.17, 0.026, 8);
    const monasPoolGeo = new THREE.TorusGeometry(0.145, 0.014, 10, 28);
    const monasPillarGeo = new THREE.CylinderGeometry(0.022, 0.042, 0.24, 8);
    const monasCupGeo = new THREE.CylinderGeometry(0.052, 0.026, 0.022, 8);
    const monasFlameGeo = new THREE.OctahedronGeometry(0.026, 0);

    const marbleMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.22, clearcoat: 0.6 });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.1,
      clearcoat: 0.9,
    });
    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      metalness: 0.88,
      roughness: 0.18,
    });
    extraGeos.push(monasBaseGeo, monasPoolGeo, monasPillarGeo, monasCupGeo, monasFlameGeo);
    extraMats.push(marbleMat, waterMat, flameMat);

    const mBase = new THREE.Mesh(monasBaseGeo, marbleMat);
    mBase.position.y = 0.013;
    mBase.castShadow = true;
    const mPool = new THREE.Mesh(monasPoolGeo, waterMat);
    mPool.rotation.x = Math.PI / 2;
    mPool.position.y = 0.012;
    const mPillar = new THREE.Mesh(monasPillarGeo, marbleMat);
    mPillar.position.y = 0.14;
    mPillar.castShadow = true;
    const mCup = new THREE.Mesh(monasCupGeo, marbleMat);
    mCup.position.y = 0.068;
    const mFlame = new THREE.Mesh(monasFlameGeo, flameMat);
    mFlame.position.y = 0.285;
    monasGroup.add(mBase, mPool, mPillar, mCup, mFlame);
    scene.add(monasGroup);

    // Sorotan petak aktif pemain yang sedang jalan
    const activeTileGeo = new THREE.RingGeometry(0.088, 0.12, 24);
    const activeTileMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide });
    extraGeos.push(activeTileGeo);
    extraMats.push(activeTileMat);
    const activeTileRing = new THREE.Mesh(activeTileGeo, activeTileMat);
    activeTileRing.rotation.x = -Math.PI / 2;
    activeTileRing.position.y = BOARD_Y + 0.015;
    scene.add(activeTileRing);

    const tokenControllers = new Map<number, ReturnType<typeof createMonopolyTokenGroup>>();
    for (let s = 0; s < 4; s++) {
      const tc = createMonopolyTokenGroup(s);
      scene.add(tc.group);
      tokenControllers.set(s, tc);
    }

    const syncPedestals = (localSeat: number | null) => {
      for (const [s, tc] of tokenControllers.entries()) {
        const isMine = localSeat !== null && s === localSeat;
        const hex = localSeat === null ? SEAT_COLORS[s % 4] : isMine ? 0x10b981 : 0xef4444;
        tc.pedestalMat.color.setHex(hex);
        tc.pedestalMat.emissive.setHex(hex);
      }
    };
    const syncPawnColors = (plist: RoomPlayer[]) => {
      for (const [s, tc] of tokenControllers.entries()) {
        const rp = plist.find((pl) => pl.seatIndex === s);
        tc.bodyMat.color.set(rp?.pawnColor || SEAT_HEX[s % 4]);
      }
    };
    syncPedestals(mySeatRef.current);
    syncPawnColors(players);
    syncPedestalsRef.current = syncPedestals;
    syncPawnColorsRef.current = syncPawnColors;

    const buildingsGroup = new THREE.Group();
    scene.add(buildingsGroup);
    const houseBodyGeo = new THREE.BoxGeometry(0.044, 0.032, 0.044);
    const houseRoofGeo = new THREE.ConeGeometry(0.036, 0.026, 4);
    const hotelGeo = new THREE.BoxGeometry(0.072, 0.076, 0.058);
    const hotelCrownGeo = new THREE.BoxGeometry(0.046, 0.024, 0.04);
    const houseMat = new THREE.MeshPhysicalMaterial({ color: 0x16a34a, roughness: 0.32, clearcoat: 0.5 });
    const houseRoofMat = new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.4 });
    const hotelMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.28, clearcoat: 0.6 });
    const hotelRoofMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.25 });
    extraGeos.push(houseBodyGeo, houseRoofGeo, hotelGeo, hotelCrownGeo);
    extraMats.push(houseRoofMat, hotelRoofMat);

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
          hotel.position.set(tx * 0.86, BOARD_Y + 0.046, tz * 0.86);
          hotel.castShadow = true;
          const crown = new THREE.Mesh(hotelCrownGeo, hotelRoofMat);
          crown.position.set(tx * 0.86, BOARD_Y + 0.095, tz * 0.86);
          buildingsGroup.add(hotel, crown);
        } else {
          for (let h = 0; h < count; h++) {
            const hx = tx * 0.86 + (h - 1.5) * 0.048;
            const hz = tz * 0.86;
            const house = new THREE.Mesh(houseBodyGeo, houseMat);
            house.position.set(hx, BOARD_Y + 0.024, hz);
            house.castShadow = true;
            const roof = new THREE.Mesh(houseRoofGeo, houseRoofMat);
            roof.position.set(hx, BOARD_Y + 0.052, hz);
            roof.rotation.y = Math.PI / 4;
            buildingsGroup.add(house, roof);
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
    die1.position.set(-0.1, BOARD_Y + 0.07, 0.18);
    die2.position.set(0.1, BOARD_Y + 0.07, 0.18);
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

    let elapsed = 0;
    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.033);
      elapsed += dt;

      // Gerakan hidup halus: api emas Monas berputar & lampu sudut berdenyut lembut
      mFlame.rotation.y = elapsed * 1.4;
      mFlame.position.y = 0.285 + Math.sin(elapsed * 2.5) * 0.008;
      lampBulbMat.emissiveIntensity = 0.78 + Math.sin(elapsed * 2.2) * 0.22;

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

      for (const [seat, tc] of tokenControllers.entries()) {
        const tg = tc.group;
        const p = st.players.find((pl) => pl.seat === seat);
        tg.visible = Boolean(p && !p.bankrupt);
        if (!p || p.bankrupt) continue;

        const offsetX = seat % 2 === 0 ? -0.05 : 0.05;
        const offsetZ = seat < 2 ? -0.045 : 0.045;
        const vis = seatVisuals.get(seat)!;

        let remDt = dt;
        while (remDt > 0) {
          if (!vis.animating) {
            if (vis.curTile === p.position) break;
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

          const dur = p.inJail && vis.nextTile === 10 && vis.fromTile !== 9 ? 0.32 : 0.11;
          const timeLeft = (1 - vis.progress) * dur;
          if (remDt >= timeLeft) {
            remDt -= timeLeft;
            vis.curTile = vis.nextTile;
            vis.progress = 1;
            vis.animating = false;
            if (vis.curTile === p.position) break;
          } else {
            vis.progress += remDt / dur;
            remDt = 0;
          }
        }

        if (vis.animating) {
          const t = vis.progress;
          const ease = 0.5 - 0.5 * Math.cos(t * Math.PI);
          const [fx, fz] = tileIndexToXZ(vis.fromTile);
          const [nx, nz] = tileIndexToXZ(vis.nextTile);
          tg.position.x = fx + (nx - fx) * ease + offsetX;
          tg.position.z = fz + (nz - fz) * ease + offsetZ;
          tg.position.y = BOARD_Y + 0.012 + Math.sin(t * Math.PI) * 0.075;
        } else {
          const [tx, tz] = tileIndexToXZ(vis.curTile);
          tg.position.x = tx + offsetX;
          tg.position.z = tz + offsetZ;
          const idleBob = seat === st.currentSeat && st.winnerSeat === null ? Math.sin(elapsed * 4.2) * 0.007 : 0;
          tg.position.y = BOARD_Y + 0.012 + Math.max(0, idleBob);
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
      boardController.dispose();
      woodMat.dispose();
      boardMat.dispose();
      houseMat.dispose();
      hotelMat.dispose();
      extraGeos.forEach((g) => g.dispose());
      extraMats.forEach((m) => m.dispose());
      tokenControllers.forEach((tc) => tc.dispose());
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
  const awaitingTile =
    monopolyState.awaitingBuyTile !== null ? MONOPOLY_TILES[monopolyState.awaitingBuyTile] : null;
  const awaitingArt = getMonopolyCityArt(awaitingTile);

  const canBuild =
    isMyTurn &&
    currentTile &&
    currentTile.type === 'property' &&
    monopolyState.owners[currentTile.index] === mySeat &&
    (monopolyState.houses[currentTile.index] || 0) < 5 &&
    (me?.cash ?? 0) >= 50;

  const easyAdvice = easyMode ? getMonopolyHintText(monopolyState, mySeat) : null;

  const turnHint =
    monopolyState.winnerSeat !== null
      ? monopolyState.statusMessage
      : !isMyTurn
        ? 'Menunggu giliran lawan...'
        : !monopolyState.hasRolled
          ? 'Giliran kamu: tekan LEMPAR 2 DADU'
          : monopolyState.awaitingBuyTile !== null
            ? `Berhenti di ${awaitingTile?.name} (${awaitingTile?.city || 'Nusantara'})`
            : 'Selesai — Tekan GILIRAN SELESAI';

  const subInfo = monopolyState.players
    .map((p) => {
      const rp = players.find((pl) => pl.seatIndex === p.seat);
      const tag = mySeat !== null && p.seat === mySeat ? 'KITA' : rp?.isBot ? 'BOT' : 'MUSUH';
      return `${tag}:$${p.cash}`;
    })
    .join(' · ');

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={mountRef} className="h-full w-full touch-none" />

      <GameOverlayChrome
        turnHint={easyAdvice || turnHint}
        subInfo={subInfo}
        isMyTurn={isMyTurn}
        isFinished={monopolyState.winnerSeat !== null}
        eventBanner={eventBanner}
        matchupStrip={
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] text-white shadow">
            {monopolyState.players.map((p) => {
              const rp = players.find((pl) => pl.seatIndex === p.seat);
              const isSelf = mySeat !== null && p.seat === mySeat;
              const shapeLabel = p.seat % 2 === 0 ? '🎩 Topi' : '🏎️ Mobil';
              const pawnHex = rp?.pawnColor || SEAT_HEX[p.seat % 4];
              return (
                <div key={p.seat} className="flex items-center gap-1.5">
                  <PlayerAvatar
                    displayName={rp?.displayName || `P${p.seat + 1}`}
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
                  <span className="text-white/80">{shapeLabel}</span>
                </div>
              );
            })}
          </div>
        }
        extraOverlay={
          purchaseNotice ? (
            <div className="pointer-events-auto absolute top-14 left-2.5 z-30 w-[min(86vw,290px)] overflow-hidden rounded-2xl border border-amber-400/50 bg-[#0f172a]/95 text-white shadow-2xl">
              {purchaseNotice.art && (
                <div className="relative h-32 w-full overflow-hidden">
                  <img
                    src={purchaseNotice.art.imageSrc}
                    alt={purchaseNotice.tile.city || purchaseNotice.tile.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-black/25 to-transparent" />
                  <div className="absolute top-2 left-2 flex items-center gap-1 rounded-lg bg-black/70 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    <MapPin className="h-3 w-3" />
                    {purchaseNotice.tile.city || purchaseNotice.art.label}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPurchaseNotice(null)}
                    className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white/80 hover:text-white"
                    aria-label="Tutup pemberitahuan"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <div className="absolute bottom-2 left-3 right-3">
                    <div className="text-sm font-extrabold leading-tight text-white drop-shadow">
                      {purchaseNotice.tile.name}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlayerAvatar
                    displayName={purchaseNotice.buyerName}
                    avatarColor={purchaseNotice.buyerColor}
                    avatarUrl={purchaseNotice.buyerAvatarUrl}
                    isBot={purchaseNotice.buyerIsBot}
                    size="sm"
                    showBotTag
                    highlightRing={purchaseNotice.isSelf ? 'self' : 'enemy'}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-[11px] font-extrabold uppercase tracking-wide ${
                        purchaseNotice.isSelf ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {purchaseNotice.isSelf
                        ? 'KITA BERHASIL MEMBELI!'
                        : purchaseNotice.buyerIsBot
                          ? 'BOT MEMBELI KOTA!'
                          : 'MUSUH MEMBELI KOTA!'}
                    </div>
                    <div className="truncate text-xs text-white/85">
                      {purchaseNotice.buyerName} · {purchaseNotice.tile.landmarkDesc || purchaseNotice.art?.subtitle}
                    </div>
                  </div>
                </div>
                {purchaseNotice.tile.price && (
                  <div className="shrink-0 text-right font-mono-num">
                    <div className="text-xs font-extrabold text-amber-300">-${purchaseNotice.tile.price}</div>
                    {purchaseNotice.tile.rent?.[0] && (
                      <div className="text-[10px] text-white/60">Sewa ${purchaseNotice.tile.rent[0]}</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : undefined
        }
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
            {((isMyTurn && awaitingTile) || canBuild) && (
              <div className="flex flex-col gap-2 rounded-2xl bg-black/55 border border-emerald-400/40 p-2 text-xs text-white shadow-lg">
                {isMyTurn && awaitingTile && awaitingArt && (
                  <div className="flex items-center gap-2.5 rounded-xl bg-white/10 p-1.5">
                    <img
                      src={awaitingArt.imageSrc}
                      alt={awaitingTile.city || awaitingTile.name}
                      className="h-12 w-16 shrink-0 rounded-lg object-cover border border-white/15"
                    />
                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex items-center gap-1 text-[10px] font-bold text-amber-300">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span>{awaitingTile.city || awaitingArt.label}</span>
                      </div>
                      <div className="truncate text-xs font-extrabold text-white">{awaitingTile.name}</div>
                      <div className="truncate text-[10px] text-white/75">{awaitingTile.landmarkDesc || awaitingArt.subtitle}</div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {isMyTurn && awaitingTile && (
                    <>
                      <button
                        type="button"
                        onClick={() => onAction({ type: 'buy' })}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500/90 px-4 font-bold text-black hover:bg-emerald-400 whitespace-nowrap"
                      >
                        <Check className="h-4 w-4" />
                        Beli {awaitingTile.name} (${awaitingTile.price})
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
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/40 border border-white/15 p-1.5 text-xs text-white shadow-lg">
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
                className="flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-amber-500/85 px-5 text-sm font-extrabold text-black hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap"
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
                  className="flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-blue-600/85 px-5 text-sm font-extrabold text-white hover:bg-blue-500 whitespace-nowrap"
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
