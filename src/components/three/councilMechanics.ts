import * as THREE from 'three';
import { AGENT_ORDER } from './councilGeometry';

export const CRYSTAL_CENTER = new THREE.Vector3(0, 0.411268, -0.041264);
export const DIAL_CENTER = new THREE.Vector3(0, 0, 0);
export const DIAL_AXIS = new THREE.Vector3(0, 1, 0);
export const GIMBAL_AXIS = new THREE.Vector3(0.32577, 0.66913, 0.66793).normalize();
export const MOTION_PERIODS = { dial: 28, gimbal: 20, crystal: 18 } as const;
const Y = new THREE.Vector3(0, 1, 0);

type Endpoint = { object: THREE.Object3D; local: THREE.Vector3 };
export interface MechanicalLink {
  mesh: THREE.Mesh;
  start: Endpoint;
  end: Endpoint;
  a: THREE.Vector3;
  b: THREE.Vector3;
  length: number;
}

export interface CouncilRig {
  orbit: THREE.Group;
  dial: THREE.Group;
  gimbal: THREE.Group;
  nodes: THREE.Object3D[];
  caps: THREE.Object3D[];
  links: MechanicalLink[];
  signals: Map<string, MechanicalLink>;
  scratch: THREE.Vector3;
  ownedGeometries: THREE.BufferGeometry[];
}

/** Preserve the authored rest pose while building a true 360-degree three-axis mechanical assembly. */
export function createCouncilRig(scene: THREE.Group): CouncilRig {
  scene.updateMatrixWorld(true);
  const nodes = AGENT_ORDER.map(name => scene.getObjectByName(`Node_${name}`)!);
  const centers = nodes.map(node => node.getWorldPosition(new THREE.Vector3()));

  // Align the circular pedestal shell concentrically beneath the vertical spindle (0, y, 0) while Base stays stationary.
  for (const name of ['Pedestal_shell', 'Pedestal_silver_lip']) {
    const part = scene.getObjectByName(name);
    if (part) {
      part.position.x += 0.22;
      part.updateMatrixWorld(true);
    }
  }

  const orbit = new THREE.Group();
  orbit.name = 'Orbital_carriage';
  orbit.position.copy(DIAL_CENTER);
  const gimbal = new THREE.Group();
  gimbal.name = 'Gimbal_bearing';
  gimbal.position.copy(CRYSTAL_CENTER);
  scene.add(orbit, gimbal);
  scene.updateMatrixWorld(true);

  const movingOrbit = scene.getObjectByName('Orbit')!;
  const dial = new THREE.Group();
  dial.name = 'Rotating_dial';
  orbit.add(dial);

  const links: MechanicalLink[] = [];
  const signals = new Map<string, MechanicalLink>();
  const ownedGeometries: THREE.BufferGeometry[] = [];
  const nodeEnd = (index: number, y: number) =>
    nodes[index].localToWorld(new THREE.Vector3(0, y, 0));

  const link = (name: string, startWorld: THREE.Vector3, endWorld: THREE.Vector3) => {
    const mesh = scene.getObjectByName(name) as THREE.Mesh;
    const direction = endWorld.clone().sub(startWorld);
    const length = direction.length();
    const orient = new THREE.Quaternion().setFromUnitVectors(Y, direction.clone().normalize());
    const basis = new THREE.Matrix4().compose(startWorld, orient, new THREE.Vector3(1, 1, 1));
    // Re-express strut geometry in its rigid local segment frame inside the rotating carriage.
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(basis.invert());
    ownedGeometries.push(geometry);
    mesh.geometry = geometry;
    orbit.add(mesh);
    mesh.position.copy(startWorld);
    mesh.quaternion.copy(orient);
    mesh.scale.set(1, 1, 1);
    mesh.matrixAutoUpdate = true;
    const start: Endpoint = { object: orbit, local: startWorld.clone() };
    const end: Endpoint = { object: orbit, local: endWorld.clone() };
    const result: MechanicalLink = { mesh, start, end, a: startWorld.clone(), b: endWorld.clone(), length };
    links.push(result);
    return result;
  };

  const feet: Record<string, [number, number, number]> = {
    TARKA: [-1.05, -1.17, 1.65],
    ARTHA: [0.48, -1.17, 1.65],
    NITI: [1.04, -1.17, 0.65],
    MANTHAN: [-1, -1.17, -1.25],
  };
  AGENT_ORDER.forEach((name, index) => {
    if (feet[name]) link(`Support_${name}`, new THREE.Vector3(...feet[name]), nodeEnd(index, -0.31));
    if (name !== 'KAVACH') {
      const angle = Math.atan2(centers[index].z, centers[index].x);
      signals.set(
        name,
        link(`Connection_${name}`, new THREE.Vector3(0.39 * Math.cos(angle), -0.69, 0.39 * Math.sin(angle)), nodeEnd(index, -0.24)),
      );
    }
  });
  link('Upper_tension', nodeEnd(AGENT_ORDER.indexOf('MANTHAN'), -0.1), nodeEnd(0, -0.23));
  signals.set('KAVACH', link('Connection_KAVACH', new THREE.Vector3(0.84, 1.02, -1.2), nodeEnd(0, -0.24)));

  // Keep the entire upper orbital assembly—outer dial ring, all 7 spheres, and bolted track feet—rigidly unified on vertical Y.
  orbit.attach(movingOrbit);
  nodes.forEach(node => orbit.attach(node));
  for (const name of ['Bolted_foot_ARTHA', 'Bolted_foot_MANTHAN', 'Bolted_foot_NITI', 'Bolted_foot_TARKA']) {
    const foot = scene.getObjectByName(name);
    if (foot) orbit.attach(foot);
  }

  // Fit the independent tilted golden meridian ribbon cleanly inside the crystal-to-KAVACH annulus [0.88, 1.29] so 360x360 motion never clips.
  const ribbon = scene.getObjectByName('Tapered_meridian_ribbon') as THREE.Mesh;
  ribbon.updateWorldMatrix(true, true);
  const ribbonGeom = ribbon.geometry.clone().applyMatrix4(ribbon.matrixWorld);
  const posAttr = ribbonGeom.getAttribute('position') as THREE.BufferAttribute;
  const rel = new THREE.Vector3();
  const radVec = new THREE.Vector3();
  let rAxisMin = Infinity;
  let rAxisMax = 0;
  for (let i = 0; i < posAttr.count; i++) {
    rel.fromBufferAttribute(posAttr, i).sub(CRYSTAL_CENTER);
    const h = rel.dot(GIMBAL_AXIS);
    const r = radVec.copy(rel).addScaledVector(GIMBAL_AXIS, -h).length();
    if (r < rAxisMin) rAxisMin = r;
    if (r > rAxisMax) rAxisMax = r;
  }
  const rSpan = Math.max(1e-5, rAxisMax - rAxisMin);
  const targetMinR = 0.88;
  const targetMaxR = 1.29;
  for (let i = 0; i < posAttr.count; i++) {
    rel.fromBufferAttribute(posAttr, i).sub(CRYSTAL_CENTER);
    const h = rel.dot(GIMBAL_AXIS);
    radVec.copy(rel).addScaledVector(GIMBAL_AXIS, -h);
    const r = radVec.length();
    if (r > 1e-5) {
      const t = (r - rAxisMin) / rSpan;
      radVec.multiplyScalar((targetMinR + t * (targetMaxR - targetMinR)) / r);
    }
    const localPoint = radVec.addScaledVector(GIMBAL_AXIS, h);
    posAttr.setXYZ(i, localPoint.x, localPoint.y, localPoint.z);
  }
  posAttr.needsUpdate = true;
  ribbonGeom.computeVertexNormals();
  ribbonGeom.computeBoundingBox();
  ribbonGeom.computeBoundingSphere();
  ownedGeometries.push(ribbonGeom);
  ribbon.geometry = ribbonGeom;
  gimbal.add(ribbon);
  ribbon.position.set(0, 0, 0);
  ribbon.quaternion.identity();
  ribbon.scale.set(1, 1, 1);

  const rig: CouncilRig = {
    orbit,
    dial,
    gimbal,
    nodes,
    caps: AGENT_ORDER.map(name => scene.getObjectByName(`${name}_ceramic_cap`)!),
    links,
    signals,
    scratch: new THREE.Vector3(),
    ownedGeometries,
  };
  poseCouncilRig(rig, 0, 0, 0);
  return rig;
}

export function poseCouncilRig(rig: CouncilRig, dialPhase: number, gimbalPhase: number, _crystalPhase: number): void {
  void _crystalPhase;
  // Upper orbital assembly rotates continuously 360 deg around vertical Y while the golden meridian spins independently on its tilted axis.
  rig.orbit.rotation.set(0, dialPhase, 0);
  rig.gimbal.quaternion.setFromAxisAngle(GIMBAL_AXIS, -gimbalPhase);
  rig.orbit.updateWorldMatrix(true, true);
  rig.gimbal.updateWorldMatrix(true, true);
  for (const link of rig.links) {
    link.a.copy(link.start.local);
    link.start.object.localToWorld(link.a);
    link.b.copy(link.end.local);
    link.end.object.localToWorld(link.b);
  }
}

/** Exact critically damped spring integration, independent of rendering frequency. */
export function springStep(state: { position: number; velocity: number }, target: number, dt: number, frequency = 5): void {
  const displacement = state.position - target;
  const term = state.velocity + frequency * displacement;
  const decay = Math.exp(-frequency * dt);
  state.position = target + (displacement + term * dt) * decay;
  state.velocity = (state.velocity - frequency * term * dt) * decay;
}
