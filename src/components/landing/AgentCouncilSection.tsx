'use client';

import React from 'react';
import { motion, useInView } from 'framer-motion';
import {
  Shield,
  Eye,
  Brain,
  Package,
  AlertTriangle,
  Handshake,
  FlaskConical,
} from 'lucide-react';
import { AGENT_INFO } from '@/lib/types';
import { NODE_ROLES } from '@/components/three/NegotiationCore';

const ICON_MAP: Record<string, React.ElementType> = {
  Shield,
  Eye,
  Brain,
  Package,
  AlertTriangle,
  Handshake,
  FlaskConical,
};

function AgentCard({ agent, index }: { agent: (typeof AGENT_INFO)[number]; index: number }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const Icon = ICON_MAP[agent.icon] ?? Shield;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      className="group liquid-glass rounded-2xl overflow-hidden hover:border-[#DDBB84]/35 transition-all duration-300"
    >
      <div className="h-[1.5px] w-full bg-gradient-to-r from-transparent via-[#B69C72]/60 to-transparent" />

      <div className="p-6 flex flex-col gap-4 h-full">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#0B141B] border border-white/[0.11]">
              <Icon size={18} className="text-[#D2B687]" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display font-bold text-[#F2EFE8] text-sm tracking-wide">
                {agent.name}
              </h3>
              <p className="text-[11px] font-mono text-[#3D9A92]">
                {NODE_ROLES[agent.name] || agent.fullName}
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono text-[#A8B0B4]/65">0{index + 1}</span>
        </div>

        <p className="text-[#A8B0B4] text-sm leading-relaxed">{agent.purpose}</p>

        <div className="flex flex-wrap gap-1.5 mt-auto pt-2 border-t border-white/[0.06]">
          {agent.allowedOps.slice(0, 3).map((op) => (
            <span
              key={op}
              className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[#CBD2D5] text-[10px] font-mono tracking-wide"
            >
              {op}
            </span>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export default function AgentCouncilSection() {
  const titleRef = React.useRef<HTMLDivElement>(null);
  const titleInView = useInView(titleRef, { once: true, margin: '-80px' });

  return (
    <section id="council" className="relative py-24 px-[clamp(24px,5vw,96px)] bg-[#0B141B]">
      <div className="max-w-[1680px] mx-auto">
        <motion.div
          ref={titleRef}
          initial={{ opacity: 0, y: 20 }}
          animate={titleInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.65 }}
          className="max-w-3xl mb-14"
        >
          <span className="text-xs font-mono text-[#B69C72] tracking-[0.24em] uppercase">
            The Council
          </span>
          <h2 className="mt-3 font-serif font-normal text-4xl sm:text-5xl text-[#F2EFE8] tracking-[-0.01em]">
            Seven Advisory Minds. <em className="italic text-[#D2B687] font-normal">Zero Implicit Privilege.</em>
          </h2>
          <p className="mt-4 text-[#A8B0B4] text-base leading-relaxed">
            Each specialist advises strictly within its Action Control Plane boundary.
            No advisory agent can finalize prices, mutate policy, or bypass the verifier.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {AGENT_INFO.map((agent, i) => (
            <AgentCard key={agent.name} agent={agent} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
