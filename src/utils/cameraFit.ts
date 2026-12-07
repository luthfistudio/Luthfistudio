import * as THREE from 'three';

export interface TopDownFitOptions {
  /** Setengah lebar papan di sumbu X (meter) */
  halfWidth: number;
  /** Setengah panjang papan di sumbu Z (meter) */
  halfDepth: number;
  /** Tinggi permukaan papan (meter) */
  boardY: number;
  /** Putar papan 90 derajat saat layar portrait (khusus meja persegi panjang 8 Ball Pool) */
  rotateForPortrait?: boolean;
  /** Balik orientasi atas-bawah 180 derajat (misal bidak Hitam pada Catur) */
  flipTopBottom?: boolean;
  /** Faktor kelonggaran agar seluruh papan muat dekat & besar di viewport */
  margin?: number;
}

/**
 * Mengunci kamera tepat dari atas papan (top-down 90 derajat) dengan jarak lebih dekat
 * agar papan terlihat besar & jelas di layar HP maupun desktop.
 */
export function lockTopDownCamera(
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  opts: TopDownFitOptions
): void {
  const safeW = Math.max(width, 200);
  const safeH = Math.max(height, 200);
  const aspect = safeW / safeH;
  const isPortrait = aspect < 1;

  camera.aspect = aspect;
  camera.fov = isPortrait ? 43 : 39;
  camera.updateProjectionMatrix();

  const vRad = THREE.MathUtils.degToRad(camera.fov);
  const tanHalfV = Math.tan(vRad / 2);
  const tanHalfH = tanHalfV * aspect;

  const rotated = Boolean(opts.rotateForPortrait && isPortrait);
  // Margin lebih rapat (1.07) supaya kamera top-down lebih dekat ke papan permainan
  const margin = opts.margin ?? (isPortrait ? 1.09 : 1.07);

  const spanH = (rotated ? opts.halfDepth : opts.halfWidth) * margin;
  const spanV = (rotated ? opts.halfWidth : opts.halfDepth) * margin;

  const distH = spanH / tanHalfH;
  const distV = spanV / tanHalfV;
  const distance = Math.max(distH, distV);

  if (rotated) {
    camera.up.set(1, 0, 0);
  } else if (opts.flipTopBottom) {
    camera.up.set(0, 0, 1);
  } else {
    camera.up.set(0, 0, -1);
  }

  camera.position.set(0, opts.boardY + distance, 0);
  camera.lookAt(0, opts.boardY, 0);
}

/**
 * Menghitung posisi kamera 3D / top-down yang pas layar untuk game yang mendukung
 * kamera bebas & Zoom +/- (Catur 3D dan Monopoly 3D).
 */
export function fitOrbitCameraToBoard(
  camera: THREE.PerspectiveCamera,
  controlsTarget: THREE.Vector3,
  width: number,
  height: number,
  opts: {
    halfWidth: number;
    halfDepth: number;
    boardY: number;
    viewDir: THREE.Vector3;
    margin?: number;
  },
  zoomFactor = 1
): { distance: number; pos: THREE.Vector3 } {
  const aspect = Math.max(width, 200) / Math.max(height, 200);
  camera.aspect = aspect;
  camera.fov = aspect < 1 ? 45 : 41;
  camera.up.set(0, 1, 0);
  camera.updateProjectionMatrix();

  const vRad = THREE.MathUtils.degToRad(camera.fov);
  const tanHalfV = Math.tan(vRad / 2);
  const tanHalfH = tanHalfV * aspect;

  const dir = opts.viewDir.clone().normalize();
  const pitchCos = Math.max(0.45, Math.abs(dir.y));
  const margin = opts.margin ?? (aspect < 1 ? 1.18 : 1.12);

  const spanH = opts.halfWidth * margin;
  const spanV = (opts.halfDepth / Math.max(pitchCos, 0.55)) * margin;

  const distH = spanH / tanHalfH;
  const distV = spanV / tanHalfV;
  const baseDistance = Math.max(distH, distV);
  const distance = baseDistance / THREE.MathUtils.clamp(zoomFactor, 0.65, 2.2);

  controlsTarget.set(0, opts.boardY, 0);
  const pos = controlsTarget.clone().addScaledVector(dir, distance);
  return { distance, pos };
}
