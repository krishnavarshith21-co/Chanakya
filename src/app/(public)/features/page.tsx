'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Users, Eye, Brain, Package, FlaskConical, ShieldCheck, Ban, AlertTriangle,
  ClipboardList, RotateCcw, ArrowRight
} from 'lucide-react';
import PublicNav from '@/components/landing/PublicNav';
import Footer from '@/components/landing/Footer';

const FEATURES = [
  {
    id: 'multi-agent',
    icon: Users,
    title: 'Multi-Agent Intelligence',
    tag: 'Council Architecture',
    summary: 'Seven specialized minds debate every buyer turn before any quote is formed.',
    detail: 'Instead of entrusting pricing, security, and persuasion to a single opaque prompt, CHANAKYA orchestrates KAVACH, DRISHTI, ARTHA, SANDHI, NITI, MANTHAN, and TARKA in a structured pipeline.',
    example: 'Round 2: NITI proposes a 7% concession while TARKA flags premature margin loss and clamps to 3%.',
    color: '#C9A66B',
  },
  {
    id: 'buyer-inference',
    icon: Eye,
    title: 'Buyer Behavior Inference',
    tag: 'DRISHTI',
    summary: 'Models willingness-to-pay uncertainty and bargaining tactics from observed moves.',
    detail: 'DRISHTI tracks offer velocity, detects anchoring, nibbling, flinching, and stalling, and never treats unverified competitor price claims as ground truth.',
    example: 'Anchoring detected: Buyer opened at 38% of list ($27,360); DRISHTI widens WTP ceiling to $61,200.',
    color: '#34C6BA',
  },
  {
    id: 'strategy',
    icon: Brain,
    title: 'Strategic Negotiation',
    tag: 'NITI + SANDHI',
    summary: 'Balances concession pacing, preference discovery, and endgame closing timing.',
    detail: 'NITI chooses among hold, small concession, moderate concession, value framing, and acceptance, while SANDHI governs round-horizon urgency.',
    example: 'Penultimate round (5/6): SANDHI shifts from hold to final_offer midpoint above category floor.',
    color: '#E3C68F',
  },
  {
    id: 'bundle-opt',
    icon: Package,
    title: 'Bundle Optimization',
    tag: 'ARTHA',
    summary: 'Creates stock-verified multi-SKU bundles that protect unit economics.',
    detail: 'ARTHA inspects live inventory, bundle eligibility, and complementary SKUs to propose high-value package savings instead of raw discounting.',
    example: 'Titan RX-9000 + CyberVault FW-5000 Bundle saves buyer $8,000 while raising gross profit.',
    color: '#4FC29A',
  },
  {
    id: 'digital-twin',
    icon: FlaskConical,
    title: 'Digital-Twin Simulation',
    tag: 'MANTHAN',
    summary: 'Bounded counterfactual lookahead compares candidate moves against buyer models.',
    detail: 'MANTHAN projects up to 3 rounds ahead under strict compute budgets (<= 50 iterations) and yields to deterministic fallback if budgets expire.',
    example: 'Simulated 5 strategies across 15 iterations: counter_with_value ranked #1 (84% close probability).',
    color: '#7D909D',
  },
  {
    id: 'verification',
    icon: ShieldCheck,
    title: 'Independent Verification',
    tag: 'Trusted Kernel',
    summary: 'Separate Decimal.js pricing kernel and verifier approve every outgoing quote.',
    detail: 'Agents can only recommend moves. Only the independent verifier checks floor price, category discount caps, gross margin %, stock, and quote state.',
    example: 'Quote $64,800 verified: 38.9% gross margin >= 20% category minimum; single-use token issued.',
    color: '#4FC29A',
  },
  {
    id: 'prevention',
    icon: Ban,
    title: 'Unauthorized-Action Prevention',
    tag: 'Control Plane',
    summary: 'Allowlist enforcement blocks price overrides, policy edits, and cross-session access.',
    detail: 'Every agent operation is checked against an explicit Action Control Plane matrix. Denied calls never execute and are recorded immediately.',
    example: 'Denied: KAVACH -> modify_price_directly ("Action is globally restricted").',
    color: '#D9666B',
  },
  {
    id: 'adversarial',
    icon: AlertTriangle,
    title: 'Adversarial Testing',
    tag: 'TARKA + Security Lab',
    summary: 'Built-in critique and adversarial scenario presets harden council reasoning.',
    detail: 'TARKA challenges overconfident strategies, while the Simulation Lab tests fake admin overrides, competitor bluffs, and malformed payloads.',
    example: 'TARKA flagged UNVERIFIED_COMPETITOR_CLAIM and overrode moderate_concession -> hold.',
    color: '#E4B460',
  },
  {
    id: 'auditability',
    icon: ClipboardList,
    title: 'Auditability',
    tag: 'Decision Ledger',
    summary: 'Chronological ledger captures every actor, check, quote ID, and authorization.',
    detail: 'Supports filtering, session replay, full JSON export, and buyer-redacted CSV export without leaking internal floor prices or unit costs.',
    example: 'Exported 14 chronological events with related quote authorization IDs.',
    color: '#C9A66B',
  },
  {
    id: 'recovery',
    icon: RotateCcw,
    title: 'Recovery & Reliability',
    tag: 'Deterministic Fallback',
    summary: 'Graceful degradation keeps negotiations safe when optional models fail.',
    detail: 'If MANTHAN exceeds compute limits or a proposed quote fails verification, the gateway recovers automatically to a compliant floor quote.',
    example: 'MANTHAN budget exceeded -> fallback active; Verifier clamped outlier quote safely.',
    color: '#34C6BA',
  },
];

export default function FeaturesPage() {
  const [selectedId, setSelectedId] = useState(FEATURES[0].id);
  const selected = FEATURES.find((f) => f.id === selectedId) ?? FEATURES[0];

  return (
    <div className="min-h-screen bg-obsidian">
      <PublicNav />
      <main className="pt-28 pb-24 px-6 max-w-7xl mx-auto">
        <div className="max-w-3xl mb-14">
          <span className="text-xs font-mono text-teal tracking-[0.28em] uppercase">
            Platform Capabilities
          </span>
          <h1 className="mt-3 font-serif font-normal text-4xl sm:text-5xl md:text-6xl text-ivory tracking-[-0.015em]">
            Ten Pillars of Verified Autonomy
          </h1>
          <p className="mt-4 text-silver/75 text-base sm:text-lg leading-relaxed">
            Explore how CHANAKYA pairs strategic multi-agent reasoning with deterministic
            financial governance and zero-trust execution boundaries.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Capability selector grid */}
          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-3">
            {FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              const active = feat.id === selectedId;
              return (
                <button
                  key={feat.id}
                  type="button"
                  onClick={() => setSelectedId(feat.id)}
                  className={`text-left p-5 rounded-2xl transition-all border ${
                    active
                      ? 'liquid-glass-strong border-gold/45 glow-gold'
                      : 'liquid-glass border-white/5 hover:border-gold/25'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${feat.color}18` }}
                    >
                      <Icon size={18} style={{ color: feat.color }} />
                    </div>
                    <span className="text-[10px] font-mono text-slate">0{idx + 1 > 9 ? '' : ''}{idx + 1}</span>
                  </div>
                  <h2 className="font-display font-semibold text-ivory text-base">{feat.title}</h2>
                  <p className="mt-1.5 text-xs text-silver/70 leading-relaxed">{feat.summary}</p>
                </button>
              );
            })}
          </div>

          {/* Sticky Editorial Inspector */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 liquid-glass-strong rounded-2xl p-7 space-y-5">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: `${selected.color}18`, border: `1px solid ${selected.color}40` }}
              >
                <selected.icon size={22} style={{ color: selected.color }} />
              </div>
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider" style={{ color: selected.color }}>
                  {selected.tag}
                </span>
                <h2 className="font-display font-bold text-xl text-ivory">{selected.title}</h2>
              </div>
            </div>

            <p className="text-sm text-silver/85 leading-relaxed">{selected.detail}</p>

            <div className="p-4 rounded-xl bg-obsidian/80 border border-white/10">
              <span className="text-[10px] font-mono uppercase tracking-widest text-gold">
                Execution Trace Example
              </span>
              <p className="mt-2 text-xs font-mono text-silver leading-relaxed">{selected.example}</p>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/signin?redirect=/app/simulation"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gold text-obsidian font-semibold text-xs hover:bg-gold-light"
              >
                Try in Simulation Lab <ArrowRight size={14} />
              </Link>
              <Link
                href="/architecture"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 text-ivory text-xs hover:bg-white/5"
              >
                View Trust Zones
              </Link>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
}
