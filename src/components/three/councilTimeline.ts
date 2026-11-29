import gsap from 'gsap';
import { MOTION_PERIODS } from './councilMechanics';
import { AGENT_ORDER } from './councilGeometry';

export type CouncilMotionState = 'INTRO' | 'IDLE' | 'INSPECT' | 'VERIFY';

export type VerifySubStage = 'idle' | 'signal' | 'evaluate' | 'authorized' | 'denied';

export interface VerificationTrigger {
  id: number;
  outcome: 'authorized' | 'denied';
  agent?: string;
  simulated: boolean;
}

export interface EngineMotionSnapshot {
  state: CouncilMotionState;
  // INTRO timeline phases (0.0-3.0s)
  sceneReveal: number;
  baseReveal: number;
  coreReveal: number;
  coreIntroSpin: number;
  ringAssemble: number;
  nodeAppears: number[];
  coreWarmth: number;
  introPulseProgress: number;
  introHighlight: number[];
  // Continuous delta-time motion
  coreAngle: number;
  gimbalAngle: number;
  motionBlend: number;
  signalElapsed: number;
  signalAgent?: string;
  mainRingAngle: number;
  turretGearAngle: number;
  motionSpeedFactor: number;
  // INSPECT state weights
  inspectWeights: number[];
  // VERIFY sequence state
  verifySubStage: VerifySubStage;
  verifyElapsed: number;
  verifySignalU: number;
  verifyCoreGlow: number;
  verifyAuthorizedBlend: number;
  verifyTargetAgent?: string;
  verifyOutcome: 'authorized' | 'denied';
  verifySimulated: boolean;
}

export const ANGULAR_VELOCITIES = {
  coreRadPerSec: (Math.PI * 2) / MOTION_PERIODS.crystal,
  mainRingRadPerSec: (Math.PI * 2) / MOTION_PERIODS.dial,
  gimbalRadPerSec: (Math.PI * 2) / MOTION_PERIODS.gimbal,
  turretGearRadPerSec: 0, // The pedestal and axial support remain fixed.
} as const;

export const VERIFY_TIMING = {
  signalDuration: 0.75,
  evaluateEnd: 1.55,
  settleEnd: 2.9,
} as const;

export function createMotionSnapshot(immediate = false): EngineMotionSnapshot {
  const v = immediate ? 1 : 0;
  return {
    state: immediate ? 'IDLE' : 'INTRO',
    sceneReveal: v,
    baseReveal: 1,
    coreReveal: 1,
    coreIntroSpin: 0,
    ringAssemble: 1,
    nodeAppears: AGENT_ORDER.map(() => 1),
    coreWarmth: v,
    introPulseProgress: v,
    introHighlight: AGENT_ORDER.map(() => 0),
    coreAngle: 0,
    gimbalAngle: 0,
    motionBlend: 1,
    signalElapsed: 2,
    mainRingAngle: 0,
    turretGearAngle: 0,
    motionSpeedFactor: 1,
    inspectWeights: AGENT_ORDER.map(() => 0),
    verifySubStage: 'idle',
    verifyElapsed: 0,
    verifySignalU: 0,
    verifyCoreGlow: 0,
    verifyAuthorizedBlend: 0,
    verifyTargetAgent: undefined,
    verifyOutcome: 'authorized',
    verifySimulated: true,
  };
}

export interface IntroTimelineCallbacks {
  onComplete?: () => void;
}

/** Three-second lighting reveal while 360-degree continuous motion runs from frame one. */
export function buildIntroTimeline(
  snap: EngineMotionSnapshot,
  callbacks: IntroTimelineCallbacks = {},
): gsap.core.Timeline {
  const tl = gsap.timeline({ paused: true, onComplete: callbacks.onComplete });
  tl.to(snap, { sceneReveal: 1, duration: 0.65, ease: 'power2.out' }, 0);
  tl.to(snap, { introPulseProgress: 1, coreWarmth: 1, duration: 0.9, ease: 'sine.inOut' }, 0.65);
  AGENT_ORDER.forEach((_, index) => {
    const at = 1.6 + index * 0.09;
    tl.to(snap.introHighlight, { [index]: 0.35, duration: 0.18, ease: 'sine.inOut' }, at);
    tl.to(snap.introHighlight, { [index]: 0, duration: 0.45, ease: 'sine.inOut' }, at + 0.18);
  });
  return tl;
}

export interface StepInput {
  dt: number;
  reducedMotion: boolean;
  inspectedAgent?: string;
  paused?: boolean;
}

export interface StepCallbacks {
  onStateChange?: (state: CouncilMotionState) => void;
  onVerifySubStageChange?: (
    stage: VerifySubStage,
    outcome: 'authorized' | 'denied',
    simulated: boolean,
  ) => void;
}

export function transitionCouncilState(
  snap: EngineMotionSnapshot,
  nextState: CouncilMotionState,
  cb?: StepCallbacks,
): void {
  if (snap.state === nextState) return;
  const prev = snap.state;

  if (prev === 'VERIFY') {
    snap.verifySubStage = 'idle';
    snap.verifyElapsed = 0;
    snap.verifySignalU = 0;
    snap.verifyCoreGlow = 0;
    snap.verifyAuthorizedBlend = 0;
    snap.verifyTargetAgent = undefined;
    cb?.onVerifySubStageChange?.('idle', snap.verifyOutcome, snap.verifySimulated);
  }

  snap.state = nextState;

  if (nextState === 'VERIFY') {
    snap.verifyElapsed = 0;
    snap.verifySignalU = 0;
    snap.verifyCoreGlow = 0;
    snap.verifyAuthorizedBlend = 0;
    snap.verifySubStage = 'signal';
    cb?.onVerifySubStageChange?.('signal', snap.verifyOutcome, snap.verifySimulated);
  }

  cb?.onStateChange?.(nextState);
}

export function stepCouncilMotion(
  snap: EngineMotionSnapshot,
  input: StepInput,
  cb?: StepCallbacks,
): void {
  const dt = input.paused ? 0 : Math.min(Math.max(input.dt, 0), 1.5);
  const { reducedMotion, inspectedAgent } = input;

  if (snap.state !== 'INTRO') {
    if (snap.state === 'VERIFY') {
      // Remain in VERIFY until sequence completes
    } else if (inspectedAgent) {
      if (snap.state !== 'INSPECT') transitionCouncilState(snap, 'INSPECT', cb);
    } else if (snap.state !== 'IDLE') {
      transitionCouncilState(snap, 'IDLE', cb);
    }
  }

  const targetSpeedFactor =
    snap.state === 'INSPECT' ? 0.14 : snap.state === 'VERIFY' ? 0.25 : 1.0;
  const dampAlpha = 1 - Math.exp(-dt * 6.5);
  snap.motionSpeedFactor =
    snap.motionSpeedFactor + (targetSpeedFactor - snap.motionSpeedFactor) * dampAlpha;

  const inspectedIdx = inspectedAgent
    ? AGENT_ORDER.indexOf(inspectedAgent as (typeof AGENT_ORDER)[number])
    : -1;
  for (let i = 0; i < AGENT_ORDER.length; i++) {
    const target = i === inspectedIdx ? 1 : 0;
    snap.inspectWeights[i] =
      input.paused || reducedMotion ? target :
      snap.inspectWeights[i] + (target - snap.inspectWeights[i]) * (1 - Math.exp(-dt * 7.5));
  }

  if (!reducedMotion) {
    const motionDt = dt * snap.motionBlend;
    snap.coreAngle += motionDt * ANGULAR_VELOCITIES.coreRadPerSec * snap.motionSpeedFactor;
    snap.mainRingAngle += motionDt * ANGULAR_VELOCITIES.mainRingRadPerSec * snap.motionSpeedFactor;
    snap.gimbalAngle += motionDt * ANGULAR_VELOCITIES.gimbalRadPerSec * snap.motionSpeedFactor;
    snap.signalElapsed = Math.min(2, snap.signalElapsed + dt);
    snap.turretGearAngle += motionDt * ANGULAR_VELOCITIES.turretGearRadPerSec * snap.motionSpeedFactor;
  }

  if (snap.state === 'VERIFY') {
    const speedUp = reducedMotion ? 3.5 : 1.0;
    snap.verifyElapsed += dt * speedUp;
    const t = snap.verifyElapsed;

    if (t < VERIFY_TIMING.signalDuration) {
      if (snap.verifySubStage !== 'signal') {
        snap.verifySubStage = 'signal';
        cb?.onVerifySubStageChange?.('signal', snap.verifyOutcome, snap.verifySimulated);
      }
      snap.verifySignalU = t / VERIFY_TIMING.signalDuration;
      snap.verifyCoreGlow = snap.verifySignalU * 0.45;
      snap.verifyAuthorizedBlend = 0;
    } else if (t < VERIFY_TIMING.evaluateEnd) {
      if (snap.verifySubStage !== 'evaluate') {
        snap.verifySubStage = 'evaluate';
        cb?.onVerifySubStageChange?.('evaluate', snap.verifyOutcome, snap.verifySimulated);
      }
      const evalP =
        (t - VERIFY_TIMING.signalDuration) /
        (VERIFY_TIMING.evaluateEnd - VERIFY_TIMING.signalDuration);
      snap.verifySignalU = 1;
      snap.verifyCoreGlow = 0.45 + 0.55 * Math.sin(evalP * Math.PI);
      snap.verifyAuthorizedBlend = 0;
    } else if (t < VERIFY_TIMING.settleEnd) {
      const resolvedStage: VerifySubStage =
        snap.verifyOutcome === 'authorized' ? 'authorized' : 'denied';
      if (snap.verifySubStage !== resolvedStage) {
        snap.verifySubStage = resolvedStage;
        cb?.onVerifySubStageChange?.(resolvedStage, snap.verifyOutcome, snap.verifySimulated);
      }
      snap.verifySignalU = 0;
      snap.verifyCoreGlow = 0.8;
      snap.verifyAuthorizedBlend = Math.min(1, snap.verifyAuthorizedBlend + dt * 5);
    } else {
      transitionCouncilState(snap, inspectedAgent ? 'INSPECT' : 'IDLE', cb);
    }
  }
}
