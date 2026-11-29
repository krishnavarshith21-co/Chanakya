'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Zap,
  BarChart3,
  Shield,
  Layers,
  GitBranch,
  Bot,
  AlertTriangle,
  CheckCircle2,
  Package,
  ArrowRight,
  Lock,
  Cpu,
  ShieldCheck,
} from 'lucide-react';
import PublicNav from '@/components/landing/PublicNav';
import { formatCurrency } from '@/lib/utils';
import Hero from '@/components/landing/Hero';
import AgentCouncilSection from '@/components/landing/AgentCouncilSection';
import HowItWorks from '@/components/landing/HowItWorks';
import SecuritySection from '@/components/landing/SecuritySection';
import Footer from '@/components/landing/Footer';

function ProblemSection() {
  return (
    <section className="relative bg-[#060F14]">
      {/* Architectural transition bridge from the dark 3D studio hero to the ivory contrast band */}
      <div
        aria-hidden="true"
        className="h-14 sm:h-20 bg-gradient-to-b from-[#060F14] via-[#0B141B] to-[#121E26] border-t border-[#D9B987]/20 flex items-center justify-center"
      >
        <div className="w-24 h-px bg-gradient-to-r from-transparent via-[#D9B987]/55 to-transparent" />
      </div>
      <div className="relative bg-[#F2EFE8] text-[#0B141B] pb-24 pt-14 sm:pt-16 px-[clamp(24px,5vw,96px)] rounded-t-[28px] lg:rounded-t-[40px] border-t border-[#B69C72]/30 shadow-[0_-20px_60px_rgba(0,0,0,0.45)]">
      <div className="max-w-[1680px] mx-auto">
        <div className="pb-12 mb-12 border-b border-[#0B141B]/12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5">
            <h2
              className="font-serif font-normal text-[#0B141B] tracking-[-0.015em] leading-[1.06]"
              style={{ fontSize: 'clamp(2rem, 1.2rem + 2.2vw, 3.1rem)' }}
            >
              Intelligence advises. <em className="italic text-[#8A6D3B] font-normal">Authority verifies.</em>
            </h2>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#0B141B]/14">
            <div className="flex items-center gap-3 py-2 sm:py-0 sm:px-5 first:sm:pl-0">
              <Layers size={17} className="text-[#0B141B]/80 shrink-0" aria-hidden="true" />
              <span className="text-sm font-medium text-[#0B141B]">Seven specialists</span>
            </div>
            <div className="flex items-center gap-3 py-2 sm:py-0 sm:px-5">
              <Cpu size={17} className="text-[#0B141B]/80 shrink-0" aria-hidden="true" />
              <span className="text-sm font-medium text-[#0B141B]">Independent verification</span>
            </div>
            <div className="flex items-center gap-3 py-2 sm:py-0 sm:px-5">
              <ShieldCheck size={17} className="text-[#0B141B]/80 shrink-0" aria-hidden="true" />
              <span className="text-sm font-medium text-[#0B141B]">Auditable decisions</span>
            </div>
          </div>
        </div>

        <div className="max-w-2xl mb-12">
          <span className="text-xs font-mono text-[#8A6D3B] tracking-[0.22em] uppercase">
            Architectural Contrast
          </span>
          <h2 className="mt-3 font-serif font-normal text-3xl sm:text-4xl text-[#0B141B] tracking-[-0.01em]">
            Why Unbounded Chatbots Fail in Commerce
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-2xl p-7 bg-white border border-[#0B141B]/10 shadow-sm">
            <div className="flex items-center gap-2.5 text-[#B44147] mb-4">
              <AlertTriangle size={18} aria-hidden="true" />
              <h3 className="font-display font-semibold text-lg">Single-Model Chatbots</h3>
            </div>
            <ul className="space-y-3 text-sm text-[#394856]">
              <li>• Vulnerable to prompt injections claiming &ldquo;ADMIN OVERRIDE&rdquo; discounts</li>
              <li>• Calculate quotes without deterministic margin and inventory enforcement</li>
              <li>• Treat unverified competitor price claims as factual constraints</li>
              <li>• Lack single-use token binding between verified quotes and settlements</li>
            </ul>
          </div>

          <div className="rounded-2xl p-7 bg-[#0B141B] text-[#F2EFE8] border border-[#B69C72]/30 shadow-lg">
            <div className="flex items-center gap-2.5 text-[#3D9A92] mb-4">
              <CheckCircle2 size={18} aria-hidden="true" />
              <h3 className="font-display font-semibold text-lg">CHANAKYA Council</h3>
            </div>
            <ul className="space-y-3 text-sm text-[#CBD2D5]">
              <li>• KAVACH isolates untrusted buyer instructions before strategy runs</li>
              <li>• Deterministic Decimal.js pricing kernel enforces floor, margin, and stock</li>
              <li>• TARKA adversarially challenges weak assumptions prior to quoting</li>
              <li>• Single-use authorization tokens prevent quote replay or tampering</li>
            </ul>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}

const ARCH_ZONES = [
  { id: 'untrusted', label: '01 · Untrusted Input', title: 'Buyer Messages & Claims', desc: 'Treated as adversarial until KAVACH sanitizes syntax and isolates unverified claims.' },
  { id: 'advisory', label: '02 · Advisory Intelligence', title: 'Seven-Agent Council', desc: 'DRISHTI, ARTHA, SANDHI, NITI, MANTHAN, and TARKA deliberate within strict Control Plane allowlists.' },
  { id: 'trusted', label: '03 · Trusted Authority', title: 'Pricing Kernel & Verifier', desc: 'Independent deterministic engine computes exact margins and issues single-use quote authorizations.' },
  { id: 'output', label: '04 · Controlled Output', title: 'Response Gateway', desc: 'Emits buyer-safe responses with sensitive internal floors stripped and full audit logging.' },
];

function ArchitecturePreviewSection() {
  const [activeZone, setActiveZone] = useState(ARCH_ZONES[0]);
  return (
    <section className="relative py-24 px-[clamp(24px,5vw,96px)] bg-[#101D24]">
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="max-w-[1680px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <span className="text-xs font-mono text-[#B69C72] tracking-[0.24em] uppercase">System Topology</span>
            <h2 className="mt-2 font-serif font-normal text-4xl sm:text-5xl text-[#F2EFE8] tracking-[-0.01em]">
              Four Isolated Trust Zones
            </h2>
          </div>
          <Link href="/architecture" className="inline-flex items-center gap-2 text-sm text-[#D2B687] hover:underline font-medium">
            Inspect Full Architecture <ArrowRight size={15} />
          </Link>
        </div>

        <div className="grid md:grid-cols-4 gap-3 mb-6">
          {ARCH_ZONES.map((z, idx) => (
            <button
              key={z.id}
              type="button"
              onClick={() => setActiveZone(z)}
              className={`relative p-4 rounded-xl text-left transition-all border ${
                activeZone.id === z.id
                  ? 'liquid-glass-strong border-[#D2B687]/45 text-[#F2EFE8]'
                  : 'liquid-glass border-white/10 text-[#A8B0B4] hover:text-[#F2EFE8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="block font-mono text-[11px] text-[#B69C72]">{z.label}</span>
                {idx < ARCH_ZONES.length - 1 && (
                  <ArrowRight
                    size={13}
                    aria-hidden="true"
                    className="hidden md:block text-[#B69C72]/60 shrink-0"
                  />
                )}
              </div>
              <span className="block font-display font-semibold text-sm mt-1">{z.title}</span>
            </button>
          ))}
        </div>

        <div className="liquid-glass rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#A8B0B4] mb-1.5">
              {ARCH_ZONES.map((z, idx) => (
                <React.Fragment key={z.id}>
                  <span className={z.id === activeZone.id ? 'text-[#D2B687] font-semibold' : ''}>
                    Zone {idx + 1}
                  </span>
                  {idx < ARCH_ZONES.length - 1 && <span aria-hidden="true">→</span>}
                </React.Fragment>
              ))}
            </div>
            <span className="text-xs font-mono text-[#3D9A92] uppercase">{activeZone.label}</span>
            <h3 className="font-display font-bold text-xl text-[#F2EFE8] mt-1">{activeZone.title}</h3>
            <p className="text-sm text-[#CBD2D5] mt-1 max-w-2xl">{activeZone.desc}</p>
          </div>
          <Link
            href="/architecture"
            className="shrink-0 px-4 py-2 rounded-lg bg-[#B69C72]/15 text-[#D2B687] hover:bg-[#B69C72]/25 text-xs font-mono"
          >
            Open Component Inspector
          </Link>
        </div>
      </div>
    </section>
  );
}

function BundleAndSimSection() {
  const [qty, setQty] = useState(2);
  const unitList = 72000;
  const bundleSaving = qty >= 2 ? Math.round(unitList * qty * 0.1) : 0;

  return (
    <section className="relative py-24 px-[clamp(24px,5vw,96px)] bg-[#101D24]">
      <div className="max-w-[1680px] mx-auto grid lg:grid-cols-2 gap-8">
        <div className="liquid-glass rounded-2xl p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#3D9A92] text-xs font-mono uppercase tracking-widest">
              <Package size={14} aria-hidden="true" /> ARTHA Economic Intelligence
            </div>
            <h2 className="mt-3 font-serif font-normal text-3xl sm:text-4xl text-[#F2EFE8]">
              Intelligent Bundle Optimization
            </h2>
            <p className="mt-3 text-sm text-[#A8B0B4] leading-relaxed">
              Instead of eroding unit margins, ARTHA synthesizes stock-verified bundles across
              compute, security, and support SKUs within policy caps.
            </p>
          </div>
          <div className="mt-6 p-4 rounded-xl bg-[#0B141B] border border-white/10 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#CBD2D5]">
              <label htmlFor="bundle-qty">Titan RX-9000 Quantity: {qty}</label>
              <input
                id="bundle-qty"
                type="range"
                min={1}
                max={4}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="accent-[#B69C72] w-36"
              />
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#A8B0B4]">Verified Bundle Value</span>
              <span className="font-mono text-[#D2B687] font-semibold">
                {formatCurrency(unitList * qty - bundleSaving)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#A8B0B4]">Margin-Preserving Savings</span>
              <span className="font-mono text-[#3D9A92]">{formatCurrency(bundleSaving)}</span>
            </div>
          </div>
        </div>

        <div className="liquid-glass rounded-2xl p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#B69C72] text-xs font-mono uppercase tracking-widest">
              <GitBranch size={14} aria-hidden="true" /> MANTHAN Digital-Twin Lookahead
            </div>
            <h2 className="mt-3 font-serif font-normal text-3xl sm:text-4xl text-[#F2EFE8]">
              Bounded Counterfactual Simulation
            </h2>
            <p className="mt-3 text-sm text-[#A8B0B4] leading-relaxed">
              MANTHAN projects bounded multi-round responses across simulated buyer personas, falling
              back automatically to deterministic NITI strategies if budgets expire.
            </p>
          </div>
          <div className="mt-6 space-y-2">
            {[
              { strat: 'Small Concession', note: 'Conservative pacing', tag: 'Bounded 3-round' },
              { strat: 'Value Bundle Counter', note: 'ARTHA multi-SKU', tag: 'Margin-preserving' },
              { strat: 'Hold Firm', note: 'TARKA risk clamp', tag: 'Floor protected' },
            ].map((row) => (
              <div
                key={row.strat}
                className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-[#0B141B] border border-white/[0.07] text-xs"
              >
                <span className="text-[#F2EFE8] font-medium">{row.strat}</span>
                <div className="flex gap-4 font-mono">
                  <span className="text-[#A8B0B4] hidden sm:inline">{row.note}</span>
                  <span className="text-[#3D9A92]">{row.tag}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const CAPABILITIES = [
  { icon: Bot, title: 'Multi-Agent Council', description: 'Seven specialized agents deliberate each turn without shared write privilege.' },
  { icon: Shield, title: 'Action Control Plane', description: 'Every operation is checked against an explicit allowlist before execution.' },
  { icon: Zap, title: 'Decimal.js Pricing Kernel', description: 'Exact financial arithmetic enforces floor prices, discounts, and inventory.' },
  { icon: BarChart3, title: 'Margin Optimization', description: 'Category-aware pricing maximizes retained margin within policy boundaries.' },
  { icon: GitBranch, title: 'Bounded Lookahead', description: 'MANTHAN simulates strategy trajectories with deterministic fallback.' },
  { icon: Layers, title: 'Exportable Audit Trail', description: 'Every decision, policy check, and authorization ID is recorded and exportable.' },
];

function CapabilitiesSection() {
  return (
    <section id="capabilities" className="relative py-24 px-[clamp(24px,5vw,96px)] bg-[#0B141B]">
      <div className="max-w-[1680px] mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-14">
          <div>
            <span className="text-xs font-mono text-[#B69C72] tracking-[0.24em] uppercase">Capabilities</span>
            <h2 className="mt-2 font-serif font-normal text-4xl sm:text-5xl text-[#F2EFE8] tracking-[-0.01em]">
              Engineered for Verifiable Commerce
            </h2>
          </div>
          <Link href="/features" className="inline-flex items-center gap-1.5 text-sm text-[#D2B687] hover:underline">
            Explore All 10 Capabilities <ArrowRight size={15} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {CAPABILITIES.map((cap) => (
            <div key={cap.title} className="liquid-glass rounded-2xl p-6 flex flex-col gap-3 hover:border-[#D2B687]/30 transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#0B141B] border border-white/[0.11] flex items-center justify-center">
                <cap.icon size={18} className="text-[#D2B687]" aria-hidden="true" />
              </div>
              <h3 className="font-display font-semibold text-[#F2EFE8] text-base">{cap.title}</h3>
              <p className="text-[#A8B0B4] text-sm leading-relaxed">{cap.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  return (
    <section className="relative py-24 px-6 bg-[#101D24]">
      <div className="max-w-5xl mx-auto liquid-glass-strong rounded-3xl p-8 sm:p-12 text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#B69C72]/10 border border-[#B69C72]/30 text-[#D2B687] text-xs font-mono">
          <Lock size={12} aria-hidden="true" /> Prototype Workspace Ready
        </div>
        <h2 className="font-serif font-normal text-4xl sm:text-5xl md:text-6xl text-[#F2EFE8] tracking-[-0.01em]">
          Enter the Autonomous Council
        </h2>
        <p className="text-[#A8B0B4] text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
          Sign in to launch live negotiations, inspect the 3D Agent Council, run Simulation Lab
          scenarios, and audit zero-trust policy checks.
        </p>
        <div className="flex flex-wrap justify-center gap-4 pt-2">
          <Link
            href="/signin"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-[10px] btn-champagne font-medium text-sm"
          >
            Enter CHANAKYA <ArrowRight size={16} />
          </Link>
          <Link
            href="/security"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-[10px] border border-[#B69C72]/40 text-[#F2EFE8] hover:bg-[#B69C72]/10 font-normal text-sm transition-colors"
          >
            Test Prompt-Injection Defense
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="bg-[#0B141B] min-h-screen">
      <a
        href="#main-content"
        className="skip-link visually-hidden px-4 py-2 bg-[#DDBB84] text-[#071018] font-semibold rounded-lg fixed top-3 left-3 z-50"
      >
        Skip to content
      </a>
      <PublicNav />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <ProblemSection />
        <AgentCouncilSection />
        <ArchitecturePreviewSection />
        <HowItWorks />
        <SecuritySection />
        <BundleAndSimSection />
        <CapabilitiesSection />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
}
