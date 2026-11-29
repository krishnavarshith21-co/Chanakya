'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Shield, Cpu, Lock, Send, ArrowRight, Layers } from 'lucide-react';
import PublicNav from '@/components/landing/PublicNav';
import Footer from '@/components/landing/Footer';

const MiniCore = dynamic(() => import('@/components/three/MiniCore'), { ssr: false });

interface ArchComponent {
  id: string;
  zone: 'untrusted' | 'advisory' | 'trusted' | 'output';
  name: string;
  responsibility: string;
  inputs: string[];
  outputs: string[];
  permissions: string[];
  dependencies: string[];
  boundary: string;
}

const COMPONENTS: ArchComponent[] = [
  {
    id: 'buyer_input',
    zone: 'untrusted',
    name: 'Untrusted Buyer Input Channel',
    responsibility: 'Accepts raw external buyer offers, messages, and free-text assertions.',
    inputs: ['Buyer message string', 'Offered unit price', 'Session identifier'],
    outputs: ['Unvalidated payload passed exclusively to KAVACH'],
    permissions: ['submit_offer', 'ask_question', 'accept_quote'],
    dependencies: [],
    boundary: 'Zero direct access to catalog pricing, store policy, database state, or authorization tokens.',
  },
  {
    id: 'kavach',
    zone: 'advisory',
    name: 'KAVACH (Security & Protocol)',
    responsibility: 'Sanitizes HTML/control characters, detects prompt injection, and isolates unverified claims.',
    inputs: ['Raw buyer input', 'Session metadata'],
    outputs: ['Sanitized event', 'Unverified claim ledger', 'Security flags'],
    permissions: ['validate_input', 'extract_claims', 'flag_suspicious', 'log_security_event'],
    dependencies: ['Untrusted Buyer Input Channel'],
    boundary: 'Cannot alter prices, edit policy rules, or issue authorizations.',
  },
  {
    id: 'council_core',
    zone: 'advisory',
    name: 'DRISHTI · ARTHA · SANDHI · NITI · MANTHAN · TARKA',
    responsibility: 'Collaborative multi-agent deliberation: WTP estimation, bundle optimization, endgame horizon, strategy selection, bounded lookahead, and adversarial critique.',
    inputs: ['Validated event', 'Round history', 'Read-only catalog & policy'],
    outputs: ['Candidate strategy', 'Recommended counteroffer', 'Risk critique'],
    permissions: ['estimate_wtp', 'generate_bundles', 'assess_closing', 'recommend_move', 'bounded_lookahead', 'challenge_assumption'],
    dependencies: ['KAVACH'],
    boundary: 'Advisory only. Every call is gated by the Action Control Plane allowlist.',
  },
  {
    id: 'control_plane',
    zone: 'trusted',
    name: 'Agent Action Control Plane',
    responsibility: 'Enforces per-agent allowlists and global deny rules before any agent operation executes.',
    inputs: ['Agent identity', 'Requested operation', 'Parameters', 'Session ID'],
    outputs: ['Permit / Deny decision', 'Immutable ControlPlaneDecision audit log'],
    permissions: ['enforce_allowlist', 'deny_restricted_ops', 'record_audit'],
    dependencies: ['Session Ownership Store'],
    boundary: 'Globally blocks modify_price_directly, change_policy, bypass_verification, and cross-session access.',
  },
  {
    id: 'pricing_verifier',
    zone: 'trusted',
    name: 'Pricing Kernel & Independent Verifier',
    responsibility: 'Re-derives discounts, gross margin %, floor price, stock, and round limits using Decimal.js exact arithmetic.',
    inputs: ['Product SKU', 'Quantity', 'Proposed price', 'Active StorePolicy'],
    outputs: ['PolicyCheckResult[]', 'Verified boolean', 'Single-use Authorization token'],
    permissions: ['compute_exact_money', 'verify_constraints', 'mint_single_use_token'],
    dependencies: ['Catalog & Policy Service'],
    boundary: 'Completely isolated from agent prompts; never consumes unverified buyer claims.',
  },
  {
    id: 'gateway',
    zone: 'output',
    name: 'Controlled Response Gateway',
    responsibility: 'Issues buyer-safe counteroffers bound to a single-use authorization ID and records final audit entries.',
    inputs: ['Verified quote', 'Authorization token', 'Sanitized seller message'],
    outputs: ['Public seller quote', 'Buyer-safe message', 'Audit record'],
    permissions: ['emit_authorized_quote', 'consume_token', 'strip_internal_floors'],
    dependencies: ['Pricing Kernel & Independent Verifier', 'Single-Use Authorization Registry'],
    boundary: 'Never leaks unitCost, minPrice floors, or internal TARKA critiques in buyer-facing output.',
  },
];

const ZONES = [
  { id: 'untrusted' as const, title: 'Zone 1 · Untrusted Buyer Input', icon: AlertCircleIcon, color: '#D9666B' },
  { id: 'advisory' as const, title: 'Zone 2 · Advisory Intelligence', icon: Cpu, color: '#34C6BA' },
  { id: 'trusted' as const, title: 'Zone 3 · Trusted Authority', icon: Lock, color: '#C9A66B' },
  { id: 'output' as const, title: 'Zone 4 · Controlled Output', icon: Send, color: '#4FC29A' },
];

function AlertCircleIcon({ size, style }: { size: number; style?: React.CSSProperties }) {
  return <Shield size={size} style={style} />;
}

export default function ArchitecturePage() {
  const [selectedId, setSelectedId] = useState<string>('pricing_verifier');
  const selected = COMPONENTS.find((c) => c.id === selectedId) ?? COMPONENTS[0];

  return (
    <div className="min-h-screen bg-obsidian">
      <PublicNav />
      <main className="pt-28 pb-24 px-6 max-w-7xl mx-auto space-y-14">
        {/* Header with 3D Accent */}
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8">
            <span className="text-xs font-mono text-gold tracking-[0.28em] uppercase">
              Technical Architecture
            </span>
            <h1 className="mt-3 font-serif font-normal text-4xl sm:text-5xl md:text-6xl text-ivory tracking-[-0.015em]">
              Separation of Reasoning & Authority
            </h1>
            <p className="mt-4 text-silver/75 text-base sm:text-lg max-w-2xl leading-relaxed">
              CHANAKYA isolates untrusted inputs and probabilistic agent advice from
              deterministic pricing and single-use token-bound deal authorization.
            </p>
          </div>
          <div className="lg:col-span-4 h-48 rounded-2xl liquid-glass overflow-hidden relative">
            <MiniCore className="w-full h-full" />
            <span className="absolute bottom-3 left-4 text-[10px] font-mono text-gold/80 tracking-widest uppercase">
              3D Verification Topology
            </span>
          </div>
        </div>

        {/* Interactive 4-Zone Trust Diagram */}
        <section id="control-plane" className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            {ZONES.map((zone) => {
              const items = COMPONENTS.filter((c) => c.zone === zone.id);
              return (
                <div
                  key={zone.id}
                  className="liquid-glass rounded-2xl p-5"
                  style={{ borderLeft: `3px solid ${zone.color}` }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono uppercase tracking-wider" style={{ color: zone.color }}>
                      {zone.title}
                    </span>
                    <Layers size={14} className="text-slate" />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {items.map((comp) => {
                      const active = comp.id === selectedId;
                      return (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => setSelectedId(comp.id)}
                          className={`p-4 rounded-xl text-left transition-all border ${
                            active
                              ? 'bg-gold/12 border-gold/50 text-ivory'
                              : 'bg-obsidian/60 border-white/10 text-silver/80 hover:border-white/25'
                          }`}
                        >
                          <p className="font-display font-semibold text-sm text-ivory">{comp.name}</p>
                          <p className="mt-1 text-xs text-slate line-clamp-2">{comp.responsibility}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Component Inspector */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 liquid-glass-strong rounded-2xl p-6 space-y-5">
            <div>
              <span className="text-[11px] font-mono text-teal uppercase tracking-wider">
                Component Inspector · {selected.zone.toUpperCase()} ZONE
              </span>
              <h2 className="mt-1 font-display font-bold text-xl text-ivory">{selected.name}</h2>
              <p className="mt-2 text-sm text-silver/80 leading-relaxed">{selected.responsibility}</p>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h3 className="font-mono uppercase tracking-wider text-gold mb-1.5">Inputs</h3>
                <ul className="space-y-1 text-silver/80">
                  {selected.inputs.map((i) => <li key={i}>• {i}</li>)}
                </ul>
              </div>
              <div>
                <h3 className="font-mono uppercase tracking-wider text-teal mb-1.5">Outputs</h3>
                <ul className="space-y-1 text-silver/80">
                  {selected.outputs.map((o) => <li key={o}>• {o}</li>)}
                </ul>
              </div>
              <div>
                <h3 className="font-mono uppercase tracking-wider text-verified mb-1.5">Permissions</h3>
                <div className="flex flex-wrap gap-1.5">
                  {selected.permissions.map((p) => (
                    <span key={p} className="px-2 py-0.5 rounded bg-verified/10 text-verified font-mono">{p}</span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-mono uppercase tracking-wider text-silver mb-1.5">Dependencies</h3>
                <p className="text-slate">
                  {selected.dependencies.length > 0 ? selected.dependencies.join(' → ') : 'None (Ingress boundary)'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-critical/5 border border-critical/25">
                <h3 className="font-mono uppercase tracking-wider text-critical mb-1">Security Boundary</h3>
                <p className="text-silver/80 leading-relaxed">{selected.boundary}</p>
              </div>
            </div>

            <Link
              href="/security"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gold/15 text-gold hover:bg-gold/25 text-xs font-semibold transition-colors"
            >
              Test Security Boundary Live <ArrowRight size={14} />
            </Link>
          </aside>
        </section>
      </main>
      <Footer />
    </div>
  );
}
