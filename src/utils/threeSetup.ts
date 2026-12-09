import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GraphicsQuality } from '../../shared/gameTypes';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = false;
    return false;
  }
}

export interface StudioRig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  isSoftwareGl: boolean;
  applyQuality: (quality: GraphicsQuality) => void;
  dispose: () => void;
}

export function createStudioScene(
  container: HTMLElement,
  quality: GraphicsQuality,
  options?: {
    bgColor?: number;
    fogDensity?: number;
    cameraFov?: number;
    cameraPos?: [number, number, number];
  }
): StudioRig {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 240);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && quality !== 'petato',
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.84;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const bg = options?.bgColor ?? 0x06080c;
  scene.background = new THREE.Color(bg);
  scene.fog = new THREE.FogExp2(bg, options?.fogDensity ?? 0.036);

  const camera = new THREE.PerspectiveCamera(
    options?.cameraFov ?? 42,
    width / height,
    0.05,
    100
  );
  const camPos = options?.cameraPos ?? [0, 3.2, 0.01];
  camera.position.set(camPos[0], camPos[1], camPos[2]);

  // Mandatory Studio Environment Map via RoomEnvironment (balanced so surfaces are not washed out)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  // Moody Lounge Three-Point Lighting Rig (natural shadows, rich contrast, not overly bright)
  const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.36);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe8c8, 1.15);
  keyLight.position.set(1.8, 6.2, 1.6);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -4;
  keyLight.shadow.camera.right = 4;
  keyLight.shadow.camera.top = 4;
  keyLight.shadow.camera.bottom = -4;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.38);
  rimLight.position.set(-3.2, 3.8, -2.8);
  scene.add(rimLight);

  function applyQuality(q: GraphicsQuality) {
    if (isSoftwareGl) {
      renderer.setPixelRatio(q === 'petato' ? 0.75 : 1);
      renderer.shadowMap.enabled = false;
      keyLight.castShadow = false;
    } else if (q === 'hd') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.shadowMap.enabled = true;
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
    } else if (q === 'sedang') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
      renderer.shadowMap.enabled = true;
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
    } else {
      // petato
      renderer.setPixelRatio(0.75);
      renderer.shadowMap.enabled = false;
      keyLight.castShadow = false;
    }
    scene.environmentIntensity = q === 'petato' ? 0.34 : 0.58;
    if (keyLight.shadow.map) {
      keyLight.shadow.map.dispose();
      keyLight.shadow.map = null;
    }
    renderer.shadowMap.needsUpdate = true;
  }

  applyQuality(quality);

  function dispose() {
    envTex.dispose();
    renderer.dispose();
    if (renderer.domElement.parentElement === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return {
    renderer,
    scene,
    camera,
    keyLight,
    hemiLight,
    rimLight,
    isSoftwareGl,
    applyQuality,
    dispose,
  };
}

// ============================================================================
// PROCEDURAL CANVAS TEXTURES (ZERO 404 EXTERNAL ASSETS)
// ============================================================================

export function createFeltTexture(
  renderer: THREE.WebGLRenderer,
  baseHex = '#084b2e',
  highlightHex = '#0d633d',
  decalId = 'crown_8'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 1024, 512);

  // Pencahayaan studio lembut di atas meja karpet biliar
  const grad = ctx.createRadialGradient(512, 256, 70, 512, 256, 590);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
  grad.addColorStop(0.86, 'rgba(0, 0, 0, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Serat anyaman kain wol beludru meja biliar yang halus & nyata
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.48 ? highlightHex : 'rgba(0,0,0,0.18)';
    ctx.globalAlpha = 0.13;
    ctx.fillRect(x, y, 2.5, 1.2);
  }
  ctx.globalAlpha = 1;

  // Gambar tengah meja (Decal kustom dari Toko Luthfigame)
  ctx.save();
  ctx.translate(512, 256);
  const ink = 'rgba(0, 0, 0, 0.34)';
  const accentMap: Record<string, string> = {
    crown_8: 'rgba(251, 191, 36, 0.24)',
    golden_dragon: 'rgba(245, 158, 11, 0.28)',
    phoenix_crest: 'rgba(56, 189, 248, 0.28)',
    diamond_club: 'rgba(192, 132, 252, 0.28)',
    luthfi_champion: 'rgba(74, 222, 128, 0.28)',
  };
  const glow = accentMap[decalId] || accentMap.crown_8;

  if (decalId === 'golden_dragon') {
    // Ornamen lingkaran Naga Emas
    ctx.strokeStyle = glow;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(64, 0);
      ctx.lineTo(86, -8);
      ctx.lineTo(86, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = glow;
    ctx.font = 'bold 34px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DRAGON', 0, -4);
    ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PRO LEAGUE', 0, 26);
  } else if (decalId === 'phoenix_crest') {
    // Lambang Sayap Garuda simetris
    ctx.strokeStyle = glow;
    ctx.fillStyle = glow;
    ctx.lineWidth = 4;
    for (const dir of [-1, 1]) {
      for (let w = 0; w < 4; w++) {
        ctx.beginPath();
        ctx.moveTo(dir * 26, -12 + w * 14);
        ctx.quadraticCurveTo(dir * (84 - w * 10), -34 + w * 14, dir * (112 - w * 14), -8 + w * 14);
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.strokeStyle = glow;
    ctx.stroke();
    ctx.fillStyle = glow;
    ctx.font = 'bold 42px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('9', 0, 2);
  } else if (decalId === 'diamond_club') {
    // Pola Berlian VIP & Bintang
    ctx.strokeStyle = glow;
    ctx.lineWidth = 4;
    for (const r of [84, 58]) {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 1.15, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 1.15, 0);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.fillStyle = glow;
    ctx.font = 'bold 28px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VIP CLUB', 0, 0);
  } else if (decalId === 'luthfi_champion') {
    // Trofi Turnamen Luthfigame
    ctx.strokeStyle = glow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(-30, -34);
    ctx.lineTo(30, -34);
    ctx.lineTo(18, 8);
    ctx.lineTo(-18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-6, 8, 12, 22);
    ctx.fillRect(-24, 30, 48, 8);
    ctx.font = 'bold 16px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LUTHFIGAME', 0, 56);
  } else {
    // Default: Mahkota Bola 8 klasik
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-28, -74);
    ctx.lineTo(-34, -96);
    ctx.lineTo(-14, -84);
    ctx.lineTo(0, -104);
    ctx.lineTo(14, -84);
    ctx.lineTo(34, -96);
    ctx.lineTo(28, -74);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 64px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('8', 0, 3);
  }
  ctx.restore();

  // Garis baulk, D-zone & titik spot meja
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 62, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.beginPath();
  ctx.arc(256, 256, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(768, 256, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

export function createWoodTexture(
  renderer: THREE.WebGLRenderer,
  base = '#42200e',
  grain = '#241005'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 3) {
    ctx.strokeStyle = grain;
    ctx.globalAlpha = 0.2 + Math.random() * 0.24;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + (Math.random() - 0.5) * 14, 340, y + (Math.random() - 0.5) * 14, 512, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

// Vivid Aramith-inspired saturated billiard ball palette
const POOL_BALL_COLORS: Record<number, string> = {
  0: '#f5f2e8',
  1: '#fbbf24',
  2: '#1d4ed8',
  3: '#ef4444',
  4: '#7c3aed',
  5: '#f97316',
  6: '#16a34a',
  7: '#991b1b',
  8: '#0d0f14',
  9: '#fbbf24',
  10: '#1d4ed8',
  11: '#ef4444',
  12: '#7c3aed',
  13: '#f97316',
  14: '#16a34a',
  15: '#991b1b',
};

export function createPoolBallTexture(
  renderer: THREE.WebGLRenderer,
  ballId: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const mainColor = POOL_BALL_COLORS[ballId] || '#ffffff';

  if (ballId === 0) {
    ctx.fillStyle = '#f5f2e8';
    ctx.fillRect(0, 0, 512, 256);
    // Pro-cup red training dots
    ctx.fillStyle = '#dc2626';
    for (const [cx, cy] of [
      [128, 128],
      [384, 128],
      [256, 64],
      [256, 192],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (ballId >= 9) {
    // Striped ball with vivid center band
    ctx.fillStyle = '#f5f2e8';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = mainColor;
    ctx.fillRect(0, 56, 512, 144);
  } else {
    // Solid ball
    ctx.fillStyle = mainColor;
    ctx.fillRect(0, 0, 512, 256);
  }

  if (ballId > 0) {
    // Crisp number circles with thin outline ring on both hemispheres
    for (const cx of [128, 384]) {
      ctx.fillStyle = '#faf8f2';
      ctx.beginPath();
      ctx.arc(cx, 128, 43, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(17, 19, 24, 0.25)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#0f1218';
      ctx.font = 'bold 46px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(ballId), cx, 130);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

export function createDiceFaceTexture(
  renderer: THREE.WebGLRenderer,
  dots: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8f6ef';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#d4d0c5';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);

  const pipMap: Record<number, Array<[number, number]>> = {
    1: [[64, 64]],
    2: [
      [34, 34],
      [94, 94],
    ],
    3: [
      [34, 34],
      [64, 64],
      [94, 94],
    ],
    4: [
      [34, 34],
      [94, 34],
      [34, 94],
      [94, 94],
    ],
    5: [
      [34, 34],
      [94, 34],
      [64, 64],
      [34, 94],
      [94, 94],
    ],
    6: [
      [34, 30],
      [94, 30],
      [34, 64],
      [94, 64],
      [34, 98],
      [94, 98],
    ],
  };

  ctx.fillStyle = dots === 1 ? '#dc2626' : '#111318';
  for (const [px, py] of pipMap[dots] || pipMap[1]) {
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/** Tekstur gagang stik biliar realistis dengan tatah mata tombak, lilitan linen/kulit, dan cincin logam. */
export function createPoolCueButtTexture(
  renderer: THREE.WebGLRenderer,
  cue: { buttHex: string; wrapHex: string; ringHex: string; stylePattern: string }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Dasar kayu pernis / karbon
  ctx.fillStyle = cue.buttHex;
  ctx.fillRect(0, 0, 512, 128);

  // Serat kayu / anyaman karbon di area gagang
  if (cue.stylePattern === 'carbon') {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < 512; x += 8) {
      for (let y = 0; y < 128; y += 8) {
        if (((x + y) / 8) % 2 === 0) ctx.fillRect(x, y, 4, 4);
      }
    }
  } else {
    for (let y = 0; y < 128; y += 3) {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + 4, 340, y - 4, 512, y);
      ctx.stroke();
    }
  }

  // Area lilitan pegangan (Irish linen / kulit) di tengah gagang (x: 135..345)
  ctx.fillStyle = cue.wrapHex;
  ctx.fillRect(135, 0, 210, 128);
  for (let x = 135; x < 345; x += 4) {
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 6, 128);
    ctx.stroke();
  }

  // Mata tombak tatah (spliced points) di bagian depan (x: 345..490)
  ctx.fillStyle = cue.ringHex;
  if (cue.stylePattern === 'points' || cue.stylePattern === 'royal') {
    for (let i = 0; i < 4; i++) {
      const cy = 16 + i * 32;
      ctx.beginPath();
      ctx.moveTo(350, cy - 8);
      ctx.lineTo(475, cy);
      ctx.lineTo(350, cy + 8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (cue.stylePattern === 'flame') {
    for (let i = 0; i < 4; i++) {
      const cy = 16 + i * 32;
      ctx.beginPath();
      ctx.moveTo(348, cy - 7);
      ctx.quadraticCurveTo(415, cy - 12, 480, cy);
      ctx.quadraticCurveTo(415, cy + 12, 348, cy + 7);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    for (const rx of [365, 395, 435, 470]) {
      ctx.fillRect(rx, 0, 5, 128);
    }
  }

  // Cincin dekoratif & bantalan ujung
  ctx.fillStyle = cue.ringHex;
  ctx.fillRect(36, 0, 8, 128);
  ctx.fillRect(126, 0, 9, 128);
  ctx.fillRect(345, 0, 8, 128);
  ctx.fillRect(496, 0, 16, 128);

  // Karet bumper di pangkal gagang
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 26, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/** Tekstur lantai lounge gelap bermotif ornamen klasik di sekitar meja biliar. */
export function createPoolFloorDamaskTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 512, 512);

  // Motif ubin ornamen halus emas redup seperti karpet ruang biliar mewah
  ctx.strokeStyle = 'rgba(217, 168, 78, 0.08)';
  ctx.lineWidth = 2;
  for (let gx = 0; gx < 512; gx += 128) {
    for (let gy = 0; gy < 512; gy += 128) {
      const cx = gx + 64;
      const cy = gy + 64;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy - 54);
      ctx.lineTo(cx + 54, cy);
      ctx.lineTo(cx, cy + 54);
      ctx.lineTo(cx - 54, cy);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = 'rgba(217, 168, 78, 0.05)';
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

/** Tekstur sisik kulit ular realistis untuk ular 3D hidup di papan Ular Tangga. */
export function createSnakeSkinTexture(
  renderer: THREE.WebGLRenderer,
  primaryHex: string,
  stripeHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 128);

  // Belang & pola berlian sisik ular
  ctx.fillStyle = stripeHex;
  for (let x = 0; x < 256; x += 28) {
    ctx.beginPath();
    ctx.ellipse(x + 14, 64, 9, 44, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tekstur sisik heksagonal tipis
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.2;
  for (let y = 0; y < 128; y += 12) {
    const offset = (y / 12) % 2 === 0 ? 0 : 8;
    for (let x = -8; x < 264; x += 16) {
      ctx.beginPath();
      ctx.arc(x + offset, y, 6, 0, Math.PI);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

