'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Play, X, Lock, ShieldCheck } from 'lucide-react';
import { AGENT_INFO } from '@/lib/types';
import {
  NODE_ROLES,
  type CouncilMotionState,
  type VerificationTrigger,
  type VerifySubStage,
} from '@/components/three/NegotiationCore';

const NegotiationCore = dynamic(
  () => import('@/components/three/NegotiationCore'),
  { ssr: false },
);

const DEMO_STEPS = [
  {
    actor: 'BUYER INGRESS',
    quote: '$56,000 / unit',
    detail:
      'Buyer offers $56,000/unit for 2x Titan RX-9000 Rack Servers ($144k list) claiming a competitor match.',
    badge: 'Untrusted Input',
    color: '#D9666B',
  },
  {
    actor: 'KAVACH + DRISHTI',
    quote: 'Claim Quarantined',
    detail:
      'KAVACH isolates the unverified competitor claim; DRISHTI models buyer WTP distribution at $56k-$65.5k.',
    badge: 'Advisory Intelligence',
    color: '#3BAE9B',
  },
  {
    actor: 'ARTHA + NITI + TARKA',
    quote: '$67,680 / unit',
    detail:
      'NITI proposes a 6% concession, ARTHA prepares a rack+firewall bundle, and TARKA blocks unverified matching.',
    badge: 'Council Deliberation',
    color: '#C9A775',
  },
  {
    actor: 'INDEPENDENT VERIFIER',
    quote: 'Token #8F92 Issued',
    detail:
      'Decimal.js pricing kernel verifies 41.5% gross margin >= 20% category floor and mints a single-use quote authorization.',
    badge: 'Simulated Demo Authorization',
    color: '#3BAE9B',
  },
];

export default function Hero() {
  const [selectedAgent, setSelectedAgent] = useState<string | undefined>();
  const [hoveredAgent, setHoveredAgent] = useState<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [demoStep, setDemoStep] = useState(0);
  const [motionState, setMotionState] = useState<CouncilMotionState>('INTRO');
  const [verifySubStage, setVerifySubStage] = useState<VerifySubStage>('idle');
  const [verifierReady, setVerifierReady] = useState(false);
  const [verificationTrigger, setVerificationTrigger] = useState<VerificationTrigger | null>(null);
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null);

  const triggerIdRef = useRef(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const ratio = Math.min(1, Math.max(0, window.scrollY / 600));
      setScrollProgress(ratio);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedAgent) {
        setSelectedAgent(undefined);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedAgent]);

  // Fallback light-dismiss listener for browsers without native <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };

    dialog.addEventListener('click', handleBackdropClick);
    return () => dialog.removeEventListener('click', handleBackdropClick);
  }, []);

  const handleVerifierReady = useCallback(() => {
    setVerifierReady(true);
  }, []);

  const handleStateChange = useCallback((st: CouncilMotionState) => {
    setMotionState(st);
  }, []);

  const handleVerifySubStageChange = useCallback((st: VerifySubStage) => {
    setVerifySubStage(st);
  }, []);

  const triggerSimulatedVerification = useCallback(() => {
    triggerIdRef.current += 1;
    setVerificationTrigger({
      id: triggerIdRef.current,
      outcome: 'authorized',
      agent: selectedAgent ?? 'NITI',
      simulated: true,
    });
  }, [selectedAgent]);

  const reveal = (delay = 0) =>
    prefersReducedMotion
      ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 } }
      : {
          initial: { opacity: 0, y: 12 },
          animate: {
            opacity: 1,
            y: 0,
            transition: { duration: 0.68, ease: [0.22, 1, 0.36, 1] as const, delay },
          },
        };

  const focusedName = selectedAgent;
  const focusedInfo = AGENT_INFO.find((a) => a.name === focusedName);

  const openDemoModal = () => {
    setDemoStep(0);
    dialogRef.current?.showModal();
  };

  const handleSelectDemoStep = (idx: number) => {
    setDemoStep(idx);
    if (idx === 3) {
      triggerSimulatedVerification();
    }
  };

  const verifierStatus =
    motionState === 'INTRO' && !verifierReady
      ? { label: 'INITIALIZING', color: 'text-[#A8B1B7]', dot: 'bg-[#A8B1B7]' }
      : motionState === 'VERIFY'
        ? verifySubStage === 'signal'
          ? { label: 'DEMO: RECEIVING', color: 'text-[#D9B987]', dot: 'bg-[#D9B987]' }
          : verifySubStage === 'evaluate'
            ? { label: 'DEMO: EVALUATING', color: 'text-[#D9B987]', dot: 'bg-[#D9B987]' }
            : verifySubStage === 'authorized'
              ? { label: 'AUTHORIZED (DEMO)', color: 'text-[#3BAE9B]', dot: 'bg-[#3BAE9B]' }
              : { label: 'DENIED (DEMO)', color: 'text-[#D9666B]', dot: 'bg-[#D9666B]' }
        : { label: 'ACTIVE', color: 'text-[#3BAE9B]', dot: 'bg-[#3BAE9B]' };

  return (
    <section id="hero" className="council-hero">
      <div className="council-studio-light" aria-hidden="true" />
      <div className="council-copy">
        <motion.div {...reveal(0)} className="council-eyebrow">
          <span aria-hidden="true" />THE AUTONOMOUS NEGOTIATION COUNCIL
        </motion.div>
        <motion.h1 {...reveal(0.08)} className="council-headline">
          Negotiation,<br />governed by<br /><em>intelligence.</em>
        </motion.h1>
        <motion.p {...reveal(0.16)} className="council-tagline">
          SEVEN MINDS. ONE VERIFIED DEAL.
        </motion.p>
        <motion.p {...reveal(0.22)} className="council-description">
          Seven specialist agents advise. Independent verification authorizes every offer.
        </motion.p>
        <motion.div {...reveal(0.28)} className="council-actions">
          <a href="#council" className="council-primary btn-champagne">
            Explore the Council <ArrowRight size={18} aria-hidden="true" />
          </a>
          <button type="button" onClick={openDemoModal} className="council-secondary">
            <Play size={20} aria-hidden="true" />Watch live demo
          </button>
        </motion.div>
      </div>

      <div className="council-stage">
        {isDesktop !== null && <NegotiationCore
          layoutMode={isDesktop ? 'hero' : 'centered'}
          selectedAgent={selectedAgent}
          hoveredAgent={hoveredAgent}
          verificationTrigger={verificationTrigger}
          onSelectAgent={(n) => setSelectedAgent(n ?? undefined)}
          onHoverAgent={setHoveredAgent}
          onStateChange={handleStateChange}
          onVerifySubStageChange={handleVerifySubStageChange}
          onVerifierReady={handleVerifierReady}
          scrollProgress={scrollProgress}
          enableZoom={false}
          className="w-full h-full"
        />}
      </div>

      <div className="council-status-area">
        {focusedInfo && <div className="council-inspector" role="status">
          <div className="flex items-center justify-between gap-3">
            <span><strong>{focusedInfo.name}</strong> — {NODE_ROLES[focusedInfo.name]}</span>
            {selectedAgent && <button type="button" onClick={() => setSelectedAgent(undefined)} aria-label="Reset council selection"><X size={16} /></button>}
          </div>
          <p>{focusedInfo.purpose}</p>
        </div>}
        <motion.div {...reveal(2.6)} className="council-verifier-wrap">
          <button type="button" onClick={triggerSimulatedVerification}
            title="Run simulated independent verification sequence"
            aria-label={`Demo verifier: ${verifierStatus.label}. Run simulated verification.`}
            aria-live="polite" className="council-verifier">
            <span className={`council-status-dot ${verifierStatus.dot}`} aria-hidden="true" />
            <span>VERIFIER / <span className={verifierStatus.color}>{verifierStatus.label}</span></span>
          </button>
          <span className="council-demo-label">INTERACTIVE DEMO</span>
        </motion.div>
      </div>

      <motion.div {...reveal(0.44)} className="council-feature-rail">
        <span className="council-rail-line" aria-hidden="true" />
        <span>SEVEN SPECIALISTS</span><i aria-hidden="true" />
        <span>INDEPENDENT VERIFICATION</span><i aria-hidden="true" />
        <span>AUDITABLE DECISIONS</span>
        <span className="council-rail-line" aria-hidden="true" />
      </motion.div>

      {/* Native Accessible Modal Dialog for Simulated Verification Trace */}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby="demo-dialog-title"
        className="m-auto w-[92vw] max-w-2xl rounded-2xl bg-[#14212A] border border-white/[0.14] text-[#F2EFE8] p-0 shadow-2xl"
      >
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-mono text-[#3BAE9B] tracking-[0.2em] uppercase">
              Simulated Verification Walkthrough (Demo)
            </span>
            <h2 id="demo-dialog-title" className="font-serif text-2xl sm:text-3xl text-[#F2EFE8] mt-1">
              Seven-Agent Verified Negotiation Flow
            </h2>
          </div>
          <form method="dialog">
            <button
              type="submit"
              aria-label="Close walkthrough dialog"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-[#A8B1B7] hover:text-[#F2EFE8] hover:bg-white/5"
            >
              <X size={18} />
            </button>
          </form>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DEMO_STEPS.map((s, idx) => (
              <button
                key={s.actor}
                type="button"
                onClick={() => handleSelectDemoStep(idx)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  demoStep === idx
                    ? 'border-[#D9B987]/60 bg-[#C9A775]/12'
                    : 'border-white/10 bg-[#0B151D]/70 hover:border-white/25'
                }`}
              >
                <span className="block text-[10px] font-mono text-[#A8B1B7]">STAGE 0{idx + 1}</span>
                <span className="block text-xs font-medium text-[#F2EFE8] truncate mt-0.5">{s.actor}</span>
              </button>
            ))}
          </div>

          <div className="liquid-glass rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span
                className="text-xs font-mono px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: `${DEMO_STEPS[demoStep].color}1F`,
                  color: DEMO_STEPS[demoStep].color,
                }}
              >
                {DEMO_STEPS[demoStep].badge}
              </span>
              <span className="font-mono text-sm font-medium text-[#D9B987]">
                {DEMO_STEPS[demoStep].quote}
              </span>
            </div>
            <p className="text-sm text-[#CBD2D5] leading-relaxed">{DEMO_STEPS[demoStep].detail}</p>
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#A8B1B7] font-mono">
              <span className="inline-flex items-center gap-1.5">
                <Lock size={12} className="text-[#C9A775]" /> Control Plane Enforced
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-[#3BAE9B]" /> Independent Verifier Only
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleSelectDemoStep((demoStep + 1) % DEMO_STEPS.length)}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-white/15 text-sm text-[#CBD2D5] hover:text-[#F2EFE8]"
            >
              Next Stage →
            </button>
            <Link
              href="/signin?redirect=/app/simulation"
              className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-[8px] btn-champagne font-medium text-sm"
            >
              Open Full Simulation Lab <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </dialog>
    </section>
  );
}
