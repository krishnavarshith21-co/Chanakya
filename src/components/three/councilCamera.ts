import * as THREE from 'three';
const PHI = 0.1;
const DISTANCE = 32;

export function applyCameraRig(
  cam: THREE.PerspectiveCamera,
  width: number,
  height: number,
  hero: boolean,
): void {
  const responsiveScale = hero
    ? (150 * width) / 1586
    : Math.min(width / (width < 460 ? 6.6 : 6.45), height / 4.8);
  const nextFov = THREE.MathUtils.radToDeg(
    2 * Math.atan(height / (2 * DISTANCE * responsiveScale)),
  );
  Object.assign(cam, { fov: nextFov });
  cam.position.set(0, DISTANCE * Math.sin(PHI), DISTANCE * Math.cos(PHI));
  cam.lookAt(0, 0, 0);
  cam.clearViewOffset();
  if (hero) {
    cam.setViewOffset(
      width,
      height,
      -(1070 / 1586 - 0.5) * width,
      (0.5 - 480 / 992) * height,
      width,
      height,
    );
  }
  cam.updateProjectionMatrix();
}

