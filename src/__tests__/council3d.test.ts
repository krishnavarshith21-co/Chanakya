import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  AGENT_ORDER,
  AGENT_ORBIT_ANGLES,
  CORE_SPEC,
  NODE_ROLES,
  computeHeroFraming,
  getAgentWorldPosition,
  getLocalConnectorEnd,
  getLocalConnectorStart,
  getWorldOrbitPosition,
} from '@/components/three/councilGeometry';
import {
  ANGULAR_VELOCITIES,
  VERIFY_TIMING,
  buildIntroTimeline,
  createMotionSnapshot,
  stepCouncilMotion,
  transitionCouncilState,
  type VerifySubStage,
} from '@/components/three/councilTimeline';

describe('CHANAKYA 3D Mechanical Assembly & Viewport Framing', () => {
  it('parents all 7 ceramic nodes cleanly with zero sphere or ring intersections across 360 degrees', () => {
    const coreCenter = new THREE.Vector3(0, CORE_SPEC.crystalCenterY, 0);
    const minCoreToSat = CORE_SPEC.crystalRadius + CORE_SPEC.satelliteRadius;

    // Nested radial clearance between inner meridian arch and outer broad dial bezel
    expect(CORE_SPEC.orbitRadius - CORE_SPEC.orbitTrackHalfWidth).toBeGreaterThan(
      CORE_SPEC.meridianRadius + CORE_SPEC.meridianHalfWidth + 0.35,
    );

    for (let deg = 0; deg < 360; deg += 15) {
      const orbitRotY = THREE.MathUtils.degToRad(deg);

      for (const name of AGENT_ORDER) {
        const satWorld = getAgentWorldPosition(name, orbitRotY);
        const minGap = name === 'KAVACH' ? minCoreToSat + 0.25 : minCoreToSat + 0.85;
        expect(satWorld.distanceTo(coreCenter)).toBeGreaterThan(minGap);
        expect(satWorld.y - CORE_SPEC.satelliteRadius).toBeGreaterThan(CORE_SPEC.baseTopY);

        if (name !== 'KAVACH') {
          const connStart = getLocalConnectorStart(AGENT_ORBIT_ANGLES[name])
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), orbitRotY);
          const connEnd = getWorldOrbitPosition(
            getLocalConnectorEnd(AGENT_ORBIT_ANGLES[name]),
            orbitRotY,
          );
          const connMid = connStart.clone().lerp(connEnd, 0.5);
          expect(connStart.distanceTo(coreCenter)).toBeGreaterThan(CORE_SPEC.crystalRadius + 0.35);
          expect(connMid.distanceTo(coreCenter)).toBeGreaterThan(CORE_SPEC.crystalRadius + 0.5);
        }
      }
    }

    expect(Object.keys(NODE_ROLES)).toHaveLength(7);
  });

  it('keeps all 7 orbiting specialists unclipped inside camera frustum across 1586x1024, 1920x1080, 1440x900, tablet, and mobile', () => {
    const viewports = [
      { mode: 'hero' as const, w: 1586, h: 1024 },
      { mode: 'hero' as const, w: 1920, h: 1080 },
      { mode: 'hero' as const, w: 1440, h: 900 },
      { mode: 'centered' as const, w: 768, h: 480 },
      { mode: 'centered' as const, w: 390, h: 380 },
    ];

    for (const vp of viewports) {
      const framing = computeHeroFraming(vp.mode, vp.w, vp.h);
      const cam = new THREE.PerspectiveCamera(framing.fov, vp.w / vp.h, 0.1, 100);
      cam.position.set(0, framing.baseY, framing.baseZ);
      cam.lookAt(framing.heroShiftX * 0.04, 0, 0);
      cam.updateMatrixWorld();

      for (let deg = 0; deg < 360; deg += 30) {
        const orbitRotY = THREE.MathUtils.degToRad(deg);
        for (const name of AGENT_ORDER) {
          const satWorld = getAgentWorldPosition(name, orbitRotY)
            .multiplyScalar(framing.sculptureScale)
            .add(new THREE.Vector3(framing.heroShiftX, framing.heroShiftY, 0));

          const ndc = satWorld.project(cam);
          expect(Math.abs(ndc.x)).toBeLessThan(0.96);
          expect(Math.abs(ndc.y)).toBeLessThan(0.96);
        }
      }
    }
  });
});

describe('CHANAKYA Coordinated 0.0-3.0s Entrance & Four-State Motion FSM', () => {
  it('reveals lighting over three seconds without moving or disassembling grounded geometry', () => {
    const snap = createMotionSnapshot(false);
    let completed = 0;

    const tl = buildIntroTimeline(snap, {
      onComplete: () => {
        completed += 1;
        transitionCouncilState(snap, 'IDLE');
      },
    });

    tl.seek(0.4, false);
    expect(snap.baseReveal).toBeGreaterThan(0.5);
    expect(snap.coreReveal).toBe(1);
    expect(snap.sceneReveal).toBeGreaterThan(0.5);
    expect(snap.nodeAppears.every(value => value === 1)).toBe(true);

    tl.seek(1.0, false);
    expect(snap.coreReveal).toBeGreaterThan(0.5);
    expect(snap.ringAssemble).toBe(1);
    expect(snap.introPulseProgress).toBeGreaterThan(0);

    tl.seek(1.85, false);
    expect(snap.ringAssemble).toBeGreaterThan(0.75);
    expect(snap.nodeAppears[0]).toBeGreaterThan(0.8);
    expect(snap.coreWarmth).toBe(1);
    expect(snap.motionBlend).toBeGreaterThan(0);

    tl.seek(3.05, false);
    expect(snap.coreWarmth).toBeCloseTo(1, 2);
    expect(completed).toBe(1);
    expect(snap.state).toBe('IDLE');
    tl.kill();
  });

  it('runs delta-time IDLE (18s core, 28s main orbit, 20s gimbal), damps cleanly in INSPECT, and resolves VERIFY back to IDLE', () => {
    const snap = createMotionSnapshot(true);
    expect(snap.state).toBe('IDLE');
    expect(createMotionSnapshot(false).motionBlend).toBe(1);

    for (let i = 0; i < 60 * 30; i++) {
      stepCouncilMotion(snap, { dt: 1 / 60, reducedMotion: false });
    }
    expect(snap.coreAngle).toBeCloseTo((30 * Math.PI * 2) / 18, 3);
    expect(snap.mainRingAngle).toBeCloseTo((30 * Math.PI * 2) / 28, 3);
    expect(snap.gimbalAngle).toBeCloseTo((30 * Math.PI * 2) / 20, 3);
    expect(snap.coreAngle).toBeCloseTo(30 * ANGULAR_VELOCITIES.coreRadPerSec, 3);
    expect(snap.mainRingAngle).toBeCloseTo(30 * ANGULAR_VELOCITIES.mainRingRadPerSec, 3);
    expect(snap.gimbalAngle).toBeCloseTo(30 * ANGULAR_VELOCITIES.gimbalRadPerSec, 3);
    expect(snap.turretGearAngle).toBeCloseTo(30 * ANGULAR_VELOCITIES.turretGearRadPerSec, 3);

    for (let i = 0; i < 45; i++) {
      stepCouncilMotion(snap, { dt: 1 / 60, reducedMotion: false, inspectedAgent: 'ARTHA' });
    }
    expect(snap.state).toBe('INSPECT');
    expect(snap.motionSpeedFactor).toBeLessThan(0.25);

    const observedSubStages: VerifySubStage[] = [];
    snap.verifyOutcome = 'authorized';
    snap.verifySimulated = true;
    transitionCouncilState(snap, 'VERIFY', {
      onVerifySubStageChange: (st) => observedSubStages.push(st),
    });

    for (let i = 0; i < 55; i++) {
      stepCouncilMotion(
        snap,
        { dt: 0.02, reducedMotion: false },
        { onVerifySubStageChange: (st) => observedSubStages.push(st) },
      );
    }
    expect(snap.verifySubStage).toBe('evaluate');
    expect(snap.verifyAuthorizedBlend).toBe(0);

    for (let i = 0; i < Math.ceil(VERIFY_TIMING.settleEnd / 0.02); i++) {
      stepCouncilMotion(
        snap,
        { dt: 0.02, reducedMotion: false },
        { onVerifySubStageChange: (st) => observedSubStages.push(st) },
      );
    }
    expect(observedSubStages).toEqual(['signal', 'evaluate', 'authorized', 'idle']);
    expect(snap.state).toBe('IDLE');
  });
});
