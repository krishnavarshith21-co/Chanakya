import * as THREE from 'three';

export const NODE_ROLES: Record<string, string> = {
  KAVACH: 'Security',
  DRISHTI: 'Buyer intelligence',
  NITI: 'Strategy',
  ARTHA: 'Bundle optimization',
  TARKA: 'Adversarial critique',
  SANDHI: 'Endgame planning',
  MANTHAN: 'Scenario simulation',
};

export const AGENT_ORDER = [
  'KAVACH',
  'DRISHTI',
  'NITI',
  'ARTHA',
  'TARKA',
  'SANDHI',
  'MANTHAN',
] as const;

export const CORE_SPEC = {
  // Luminous smoky-quartz optical core seated flush on the turned champagne-brass chalice cup
  crystalRadius: 0.84,
  innerQuartzRadius: 0.8,
  crystalCenterY: 0.42,
  // Heavyweight machined brushed-titanium drum pedestal & stepped escapement turret
  baseTopY: -1.04,
  plinthRadiusTop: 1.94,
  plinthRadiusBottom: 2.0,
  plinthHeight: 0.36,
  // Outer broad elliptical brushed bronze-titanium bezel ring (parents 6 satellites & outer tracks)
  orbitRadius: 2.42,
  orbitTrackHalfWidth: 0.178,
  orbitCenterY: 0.16,
  orbitTilt: new THREE.Euler(0.18, 0.0, 0.12, 'XYZ'),
  // Secondary inclined brushed champagne-gold meridian armillary hoop (carries upright KAVACH at apex)
  meridianRadius: 1.32,
  meridianHalfWidth: 0.032,
  meridianCenterY: 0.32,
  meridianTilt: new THREE.Euler(0.85, 0.18, 0.55, 'XYZ'),
  kavachMeridianAngle: -0.54,
  // Central brass turret collar anchor radius below the crystal (strictly clear of sphere)
  connectorHubRadius: 0.68,
  connectorHubLocalY: -0.84,
  // Seven satin-obsidian ceramic satellites with turned champagne-gold double cups
  satelliteRadius: 0.258,
  satelliteMountLocalY: 0.245,
} as const;

export const AGENT_ORBIT_ANGLES: Record<string, number> = {
  KAVACH: CORE_SPEC.kavachMeridianAngle,
  DRISHTI: -0.42,
  NITI: 0.76,
  ARTHA: 1.43,
  TARKA: 2.22,
  SANDHI: 3.06,
  MANTHAN: -2.20,
};

export const RING_STANCHION_ANGLES = [2.02, 0.96, -2.02, -0.96] as const;

export function getLocalSatellitePosition(angle: number): THREE.Vector3 {
  return new THREE.Vector3(
    Math.cos(angle) * CORE_SPEC.orbitRadius,
    CORE_SPEC.satelliteMountLocalY,
    Math.sin(angle) * CORE_SPEC.orbitRadius,
  );
}

/**
 * Returns the crest point ON the inclined meridian ring in meridianRotateRef local space.
 */
export function getLocalMeridianCrestPoint(
  angle: number = CORE_SPEC.kavachMeridianAngle,
): THREE.Vector3 {
  return new THREE.Vector3(
    Math.cos(angle) * CORE_SPEC.meridianRadius,
    0,
    Math.sin(angle) * CORE_SPEC.meridianRadius,
  ).applyEuler(CORE_SPEC.meridianTilt);
}

/**
 * Upright horizontal-cup position for KAVACH in meridianRotateRef local space
 * (centered atop a vertical brass pedestal stem bolted to the meridian ring crest).
 */
export function getLocalMeridianSatellitePosition(
  angle: number = CORE_SPEC.kavachMeridianAngle,
): THREE.Vector3 {
  return getLocalMeridianCrestPoint(angle).add(new THREE.Vector3(0, 0.21, 0));
}

export function getLocalConnectorStart(angle: number): THREE.Vector3 {
  return new THREE.Vector3(
    Math.cos(angle) * CORE_SPEC.connectorHubRadius,
    CORE_SPEC.connectorHubLocalY,
    Math.sin(angle) * CORE_SPEC.connectorHubRadius,
  );
}

export function getLocalConnectorEnd(angle: number): THREE.Vector3 {
  return new THREE.Vector3(
    Math.cos(angle) * CORE_SPEC.orbitRadius,
    0.04,
    Math.sin(angle) * CORE_SPEC.orbitRadius,
  );
}

export function getWorldOrbitPosition(
  localPos: THREE.Vector3,
  orbitRotationY = 0,
): THREE.Vector3 {
  return localPos
    .clone()
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), orbitRotationY)
    .applyEuler(CORE_SPEC.orbitTilt)
    .add(new THREE.Vector3(0, CORE_SPEC.orbitCenterY, 0));
}

export function getWorldMeridianPosition(
  localPos: THREE.Vector3,
  orbitRotationY = 0,
): THREE.Vector3 {
  return localPos
    .clone()
    .add(new THREE.Vector3(0, CORE_SPEC.meridianCenterY, 0))
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), orbitRotationY);
}

export function getAgentWorldPosition(
  name: string,
  orbitRotationY = 0,
): THREE.Vector3 {
  if (name === 'KAVACH') {
    return getWorldMeridianPosition(
      getLocalMeridianSatellitePosition(CORE_SPEC.kavachMeridianAngle),
      orbitRotationY,
    );
  }
  return getWorldOrbitPosition(
    getLocalSatellitePosition(AGENT_ORBIT_ANGLES[name]),
    orbitRotationY,
  );
}

export function createCircularTrackGeometry(
  radius: number,
  halfWidth: number,
  segments = 160,
  depth = 0.056,
): THREE.ExtrudeGeometry {
  const outer = radius + halfWidth;
  const inner = radius - halfWidth;

  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.014,
    bevelThickness: 0.014,
    curveSegments: segments,
  });
  geo.rotateX(Math.PI / 2);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const span = outer * 2;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / span + 0.5, pos.getZ(i) / span + 0.5);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface HeroFraming {
  fov: number;
  baseZ: number;
  baseY: number;
  sculptureScale: number;
  heroShiftX: number;
  heroShiftY: number;
}

/**
 * Matches the oblique three-quarter camera perspective & right-57% desktop framing
 * of the approved reference composition while keeping all 7 satellites unclipped across viewports.
 */
export function computeHeroFraming(
  layoutMode: 'hero' | 'centered',
  width: number,
  height: number,
): HeroFraming {
  const fov = 33;
  const safeH = Math.max(height, 1);
  const aspect = width / safeH;
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fov / 2));

  const outerHalfSpan =
    CORE_SPEC.orbitRadius + CORE_SPEC.orbitTrackHalfWidth + CORE_SPEC.satelliteRadius;
  const isWideHero = layoutMode === 'hero' && width >= 1024;

  if (isWideHero) {
    const targetSpanFrac = 0.56;
    const desiredVisibleHalfW = outerHalfSpan / targetSpanFrac;
    const baseZ = Math.max(8.45, desiredVisibleHalfW / (tanHalfV * Math.max(aspect, 1.15)));
    const visibleHalfW = baseZ * tanHalfV * aspect;
    const sculptureScale = aspect >= 1.6 ? 1.04 : 1.0;
    const heroShiftX = Math.min(1.96, visibleHalfW - outerHalfSpan * sculptureScale - 0.14);
    return {
      fov,
      baseZ,
      baseY: 1.75,
      sculptureScale,
      heroShiftX,
      heroShiftY: 0.31,
    };
  }

  const marginFactor = 1.1;
  const requiredZ = (outerHalfSpan * marginFactor) / (tanHalfV * Math.max(aspect, 0.56));
  const baseZ = Math.max(7.6, requiredZ);
  const sculptureScale = Math.min(1.04, Math.max(0.9, aspect * 0.96));

  return {
    fov,
    baseZ,
    baseY: 2.15,
    sculptureScale,
    heroShiftX: 0,
    heroShiftY: 0.02,
  };
}
