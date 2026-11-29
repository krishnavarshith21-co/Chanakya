import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createCouncilRig, poseCouncilRig, springStep, CRYSTAL_CENTER, MOTION_PERIODS } from '@/components/three/councilMechanics';
import { applyCameraRig } from '@/components/three/councilCamera';
import { createMotionSnapshot, stepCouncilMotion, transitionCouncilState } from '@/components/three/councilTimeline';

let model: THREE.Group;
beforeAll(async () => {
  const file = readFileSync(new URL('../../public/models/chanakya-council.glb', import.meta.url));
  model = (await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')).scene;
});

describe('Actual GLB mechanical motion', () => {
  it('keeps the pedestal fixed, orbits all 7 nodes full 360 degrees with rigid links, and prevents collisions', () => {
    const scene = model.clone(true);
    const base = scene.getObjectByName('Base')!;
    const axle = scene.getObjectByName('Axle')!;
    scene.updateMatrixWorld(true);
    const baseMatrix = base.matrixWorld.clone();
    const axleMatrix = axle.matrixWorld.clone();
    const rig = createCouncilRig(scene);
    const pedShell = scene.getObjectByName('Pedestal_shell')!;
    pedShell.updateWorldMatrix(true, false);
    const fixedPedShellMatrix = pedShell.matrixWorld.clone();
    const restCenters = rig.nodes.map(node => node.getWorldPosition(new THREE.Vector3()));
    const moved = rig.nodes.map(() => 0);
    const nodePoints = rig.nodes.map(() => new THREE.Vector3());

    for (let second = 0; second <= 28; second += 1) {
      poseCouncilRig(
        rig,
        (second * Math.PI * 2) / MOTION_PERIODS.dial,
        (second * Math.PI * 2) / MOTION_PERIODS.gimbal,
        (second * Math.PI * 2) / MOTION_PERIODS.crystal,
      );
      expect(base.matrixWorld.equals(baseMatrix)).toBe(true);
      expect(axle.matrixWorld.equals(axleMatrix)).toBe(true);
      expect(pedShell.matrixWorld.equals(fixedPedShellMatrix)).toBe(true);
      rig.nodes.forEach((node, index) => {
        node.getWorldPosition(nodePoints[index]);
        moved[index] = Math.max(moved[index], nodePoints[index].distanceTo(restCenters[index]));
        expect(nodePoints[index].distanceTo(CRYSTAL_CENTER)).toBeGreaterThan(0.86 + 0.28);
      });
      for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) expect(nodePoints[a].distanceTo(nodePoints[b])).toBeGreaterThan(0.56);
      for (const link of rig.links) {
        const origin = new THREE.Vector3().applyMatrix4(link.mesh.matrixWorld);
        const end = new THREE.Vector3(0, link.length, 0).applyMatrix4(link.mesh.matrixWorld);
        expect(origin.distanceTo(link.a)).toBeLessThan(0.00001);
        expect(end.distanceTo(link.b)).toBeLessThan(0.00001);
        const clearance = new THREE.Line3(link.a, link.b).closestPointToPoint(CRYSTAL_CENTER, true, new THREE.Vector3()).distanceTo(CRYSTAL_CENTER);
        expect(clearance, link.mesh.name).toBeGreaterThan(0.875);
      }
      for (const footName of ['Bolted_foot_ARTHA', 'Bolted_foot_MANTHAN', 'Bolted_foot_NITI', 'Bolted_foot_TARKA']) {
        const footPos = scene.getObjectByName(footName)!.getWorldPosition(new THREE.Vector3());
        expect(Math.hypot(footPos.x, footPos.z), footName).toBeLessThan(2.09);
      }
    }
    moved.forEach(distance => {
      expect(distance).toBeGreaterThan(2);
    });
  });

  it('keeps both ring surfaces outside the crystal and clear of KAVACH across independent 360-degree spins', () => {
    const scene = model.clone(true);
    const rig = createCouncilRig(scene);
    const kavCap = scene.getObjectByName('KAVACH_ceramic_cap') as THREE.Mesh;
    const ribbon = scene.getObjectByName('Tapered_meridian_ribbon') as THREE.Mesh;
    const dial = scene.getObjectByName('Broad_titanium_dial') as THREE.Mesh;

    for (let degOrbit = 0; degOrbit < 360; degOrbit += 45) {
      for (let degGimbal = 0; degGimbal < 360; degGimbal += 30) {
        poseCouncilRig(rig, THREE.MathUtils.degToRad(degOrbit), THREE.MathUtils.degToRad(degGimbal), 0);
        for (const mesh of [dial, ribbon]) {
          mesh.updateWorldMatrix(true, false);
          const positions = mesh.geometry.getAttribute('position');
          const vertex = new THREE.Vector3();
          let minimum = Infinity;
          for (let i = 0; i < positions.count; i += 4) {
            vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
            minimum = Math.min(minimum, vertex.distanceTo(CRYSTAL_CENTER));
          }
          expect(minimum, mesh.name).toBeGreaterThan(0.9);
        }

        ribbon.updateWorldMatrix(true, false);
        const kavCenter = new THREE.Box3().setFromObject(kavCap).getCenter(new THREE.Vector3());
        const rPos = ribbon.geometry.getAttribute('position');
        const v = new THREE.Vector3();
        let minKav = Infinity;
        for (let i = 0; i < rPos.count; i += 8) {
          v.fromBufferAttribute(rPos, i).applyMatrix4(ribbon.matrixWorld);
          minKav = Math.min(minKav, v.distanceTo(kavCenter));
        }
        expect(minKav).toBeGreaterThan(0.32);
      }
    }
  });

  it('keeps the moving node housings in the existing desktop and mobile camera frames across 360 degrees', () => {
    const rig = createCouncilRig(model.clone(true));
    for (const [width, height, hero] of [[1586, 1024, true], [1440, 900, true], [390, 400, false], [768, 490, false]] as const) {
      const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
      applyCameraRig(camera, width, height, hero);
      camera.updateMatrixWorld();
      for (let second = 0; second <= 28; second += 2) {
        poseCouncilRig(
          rig,
          (second * Math.PI * 2) / MOTION_PERIODS.dial,
          (second * Math.PI * 2) / MOTION_PERIODS.gimbal,
          (second * Math.PI * 2) / MOTION_PERIODS.crystal,
        );
        for (const node of rig.nodes) {
          const center = node.getWorldPosition(new THREE.Vector3());
          for (const offset of [[-0.28, 0, 0], [0.28, 0, 0], [0, 0.28, 0], [0, -0.35, 0]]) {
            const point = center.clone().add(new THREE.Vector3(...offset)).project(camera);
            expect(Math.abs(point.x)).toBeLessThan(0.99);
            expect(Math.abs(point.y)).toBeLessThan(0.99);
          }
        }
      }
    }
  });
});

describe('Pause, accessibility, and damping', () => {
  it('freezes mechanical phases and signals while paused or using reduced motion', () => {
    for (const input of [{ paused: true, reducedMotion: false }, { paused: false, reducedMotion: true }]) {
      const snapshot = createMotionSnapshot(true); snapshot.signalElapsed = 0;
      for (let i = 0; i < 120; i++) stepCouncilMotion(snapshot, { dt: 1 / 60, ...input });
      expect(snapshot.coreAngle).toBe(0); expect(snapshot.mainRingAngle).toBe(0);
      expect(snapshot.gimbalAngle).toBe(0); expect(snapshot.signalElapsed).toBe(0);
    }
  });
  it('has matching phases and critically damped parallax at 30, 60, and 120 fps', () => {
    const results = [30, 60, 120].map(fps => {
      const snapshot = createMotionSnapshot(true);
      const spring = { position: 0, velocity: 0 };
      for (let i = 0; i < fps * 3; i++) {
        stepCouncilMotion(snapshot, { dt: 1 / fps, reducedMotion: false });
        springStep(spring, 0.022, 1 / fps);
      }
      return { snapshot, spring };
    });
    for (const result of results) {
      expect(result.snapshot.coreAngle).toBeCloseTo(Math.PI / 3, 8);
      expect(result.spring.position).toBeCloseTo(results[0].spring.position, 10);
      expect(result.spring.position).toBeLessThanOrEqual(0.022);
    }
  });

  it('runs IDLE -> INSPECT -> VERIFY -> INSPECT cleanly without competing state transitions', () => {
    const snapshot = createMotionSnapshot(true);
    const stages: string[] = [];
    expect(snapshot.state).toBe('IDLE');

    stepCouncilMotion(snapshot, { dt: 0.2, reducedMotion: false, inspectedAgent: 'ARTHA' });
    expect(snapshot.state).toBe('INSPECT');
    expect(snapshot.inspectWeights[3]).toBeGreaterThan(0.5);

    snapshot.verifyOutcome = 'authorized';
    transitionCouncilState(snapshot, 'VERIFY', {
      onVerifySubStageChange: (stage) => stages.push(stage),
    });
    expect(snapshot.state).toBe('VERIFY');

    for (let i = 0; i < 40; i++) {
      stepCouncilMotion(
        snapshot,
        { dt: 0.1, reducedMotion: false, inspectedAgent: 'ARTHA' },
        { onVerifySubStageChange: (stage) => stages.push(stage) },
      );
    }

    expect(stages).toContain('signal');
    expect(stages).toContain('evaluate');
    expect(stages).toContain('authorized');
    expect(snapshot.state).toBe('INSPECT');
  });
});
