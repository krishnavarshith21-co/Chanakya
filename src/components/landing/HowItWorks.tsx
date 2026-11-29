'use client';

import React from 'react';
import { motion, useInView } from 'framer-motion';
import {
  MessageSquare,
  ShieldCheck,
  Users,
  Calculator,
  CheckCircle2,
  Send,
} from 'lucide-react';

const STEPS = [
  {
    icon: MessageSquare,
    title: 'Buyer Submits Offer',
    description: 'Raw offer and optional text enter strictly as untrusted external input.',
  },
  {
    icon: ShieldCheck,
    title: 'KAVACH Validates',
    description: 'Sanitizes payloads, isolates claims, and blocks prompt-injection attempts.',
  },
  {
    icon: Users,
    title: 'Council Deliberates',
    description: 'DRISHTI, ARTHA, SANDHI, NITI, MANTHAN, and TARKA evaluate moves.',
  },
  {
    icon: Calculator,
    title: 'Pricing Kernel Computes',
    description: 'Exact Decimal.js math enforces margin floors, discount caps, and stock.',
  },
  {
    icon: CheckCircle2,
    title: 'Verifier Authorizes',
    description: 'Independent verifier checks policy and mints a single-use quote token.',
  },
  {
    icon: Send,
    title: 'Gateway Responds',
    description: 'Delivers buyer-safe counteroffer with complete internal audit trace.',
  },
];

export default function HowItWorks() {
  const titleRef = React.useRef<HTMLDivElement>(null);
  const titleInView = useInView(titleRef, { once: true, margin: '-80px' });

  return (
    <section id="how-it-works" className="relative py-24 px-[clamp(24px,5vw,96px)] bg-[#101D24]">
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      <div className="max-w-[1680px] mx-auto">
        <motion.div
          ref={titleRef}
          initial={{ opacity: 0, y: 20 }}
          animate={titleInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.65 }}
          className="text-center max-w-2xl mx-auto mb-16"
        >
          <span className="text-xs font-mono text-[#3D9A92] tracking-[0.24em] uppercase">
            Execution Pipeline
          </span>
          <h2 className="mt-3 font-serif font-normal text-4xl sm:text-5xl text-[#F2EFE8] tracking-[-0.01em]">
            How Verified Negotiation Works
          </h2>
          <p className="mt-4 text-[#A8B0B4] text-base">
            Every round flows through a six-stage governed execution pipeline separating probabilistic advisory intelligence from deterministic financial authority.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-5">
          {STEPS.map((step, i) => (
            <div
              key={step.title}
              className="liquid-glass rounded-2xl p-5 flex flex-col items-start text-left"
            >
              <div className="w-full flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#0B141B] border border-white/[0.11] flex items-center justify-center">
                  <step.icon size={18} className="text-[#D2B687]" aria-hidden="true" />
                </div>
                <span className="font-mono text-[11px] text-[#3D9A92]">0{i + 1}</span>
              </div>
              <h3 className="font-display font-semibold text-[#F2EFE8] text-sm mb-1.5">{step.title}</h3>
              <p className="text-[#A8B0B4] text-xs leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
