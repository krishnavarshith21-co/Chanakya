'use client';

import React, { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  GitBranch,
  RotateCcw,
  Shield,
  ExternalLink,
} from 'lucide-react';
import { store } from '@/lib/store';
import { AGENT_INFO } from '@/lib/types';
import { formatCurrency, formatTime } from '@/lib/utils';
import type { AgentName } from '@/lib/types';
import type { CouncilMotionState } from '@/components/three/NegotiationCore';

const NegotiationCore = dynamic(() => import('@/components/three/NegotiationCore'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[380px] rounded-2xl bg-obsidian/60 flex items-center justify-center text-xs font-mono text-slate">
      Initializing 3D Council Assembly...
    </div>
  ),
});

export default function AgentCouncilPage() {
  const [selectedAgent, setSelectedAgent] = useState<AgentName>('KAVACH');
  const [inspectFocused, setInspectFocused] = useState(true);
  const [motionState, setMotionState] = useState<CouncilMotionState>('IDLE');

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const agentStates = useMemo(() => store.getAgentStates(), []);
  const negotiations = useMemo(() => store.getNegotiations(), []);
  const cpDecisions = useMemo(() => store.getControlPlaneDecisions(), []);

  const activeInfo = AGENT_INFO.find((a) => a.name === selectedAgent) ?? AGENT_INFO[0];
  const liveState = agentStates.find((s) => s.name === selectedAgent);

  // Recent real decision history involving the selected agent
  const agentTrace = useMemo(() => {
    const items: Array<{
      id: string;
      sessionId: string;
      roundNumber: number;
      action: string;
      reasoning: string;
      quoteAmount?: number;
      authStatus?: string;
      confidence: number;
      timestamp: string;
    }> = [];

    for (const session of negotiations) {
      for (const round of session.rounds) {
        for (const rec of round.agentRecommendations) {
          if (rec.agent === selectedAgent) {
            items.push({
              id: `${session.id}_r${round.roundNumber}_${rec.agent}`,
              sessionId: session.id,
              roundNumber: round.roundNumber,
              action: rec.action,
              reasoning: rec.reasoning,
              quoteAmount: round.sellerQuote,
              authStatus: round.authorizationStatus,
              confidence: rec.confidence,
              timestamp: rec.timestamp || round.timestamp,
            });
          }
        }
      }
    }

    return items
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);
  }, [negotiations, selectedAgent]);

  const agentCpHistory = useMemo(
    () => cpDecisions.filter((d) => d.agent === selectedAgent).slice(0, 5),
    [cpDecisions, selectedAgent],
  );

  const handleTabKeyDown = (idx: number, e: React.KeyboardEvent) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % AGENT_INFO.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + AGENT_INFO.length) % AGENT_INFO.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = AGENT_INFO.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const targetAgent = AGENT_INFO[nextIdx].name;
    setSelectedAgent(targetAgent);
    setInspectFocused(true);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono text-gold uppercase tracking-widest">
            Isolated Advisory Architecture
          </span>
          <h1 className="font-serif text-3xl text-ivory mt-1">Seven-Agent Council</h1>
          <p className="text-sm text-slate mt-1">
            Inspect each specialist&apos;s strict Control Plane allowlist, failure fallback, and real negotiation trace. Use Left/Right arrows to step through agents.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
          <span className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-mono text-silver">
            Core State: <strong className="text-gold">{motionState}</strong>
          </span>
          <button
            type="button"
            onClick={() => setInspectFocused((v) => !v)}
            className="px-3 py-1.5 rounded-xl border border-white/10 text-xs text-silver hover:text-ivory flex items-center gap-1.5"
          >
            <RotateCcw size={12} />
            {inspectFocused ? 'Release Inspect Slowdown' : 'Focus Active Node'}
          </button>
        </div>
      </div>

      {/* Keyboard-Accessible Agent Tablist */}
      <div
        role="tablist"
        aria-label="CHANAKYA Council Specialist Agents"
        className="flex flex-wrap gap-2"
      >
        {AGENT_INFO.map((ag, idx) => {
          const active = ag.name === selectedAgent;
          return (
            <button
              key={ag.name}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              type="button"
              onClick={() => {
                setSelectedAgent(ag.name);
                setInspectFocused(true);
              }}
              onKeyDown={(e) => handleTabKeyDown(idx, e)}
              className={`px-3.5 py-2 rounded-xl text-xs font-mono transition-all border flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                active
                  ? 'bg-gold text-obsidian font-semibold border-gold shadow-sm'
                  : 'bg-white/[0.04] text-silver border-white/10 hover:text-ivory hover:bg-white/[0.07]'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: active ? '#060F14' : ag.color }}
              />
              {ag.name}
            </button>
          );
        })}
      </div>

      <div className="grid xl:grid-cols-12 gap-6 items-start">
        {/* Interactive 3D Council Model */}
        <div className="xl:col-span-5 liquid-glass rounded-2xl overflow-hidden border border-white/10">
          <div className="h-[440px] sm:h-[470px] w-full relative bg-[#071117]">
            <NegotiationCore
              layoutMode="centered"
              selectedAgent={inspectFocused ? selectedAgent : undefined}
              hoveredAgent={null}
              onSelectAgent={(name) => {
                if (name) {
                  setSelectedAgent(name as AgentName);
                  setInspectFocused(true);
                } else {
                  setInspectFocused(false);
                }
              }}
              onStateChange={setMotionState}
              enableZoom
              showLabels={false}
              className="w-full h-full"
            />
          </div>
          <div className="px-4 py-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono text-slate">
            <span>Drag to orbit · Scroll to zoom · Click sphere or tab to focus</span>
            <span className="text-gold">{selectedAgent}</span>
          </div>
        </div>

        {/* Agent Capability & Boundary Inspector */}
        <div className="xl:col-span-7 space-y-5">
          <div className="liquid-glass rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: activeInfo.color }}
                  />
                  <h2 className="font-display font-bold text-xl text-ivory">{activeInfo.name}</h2>
                  <span className="text-xs font-mono text-gold">· {activeInfo.fullName}</span>
                </div>
                <p className="text-sm text-silver mt-2 leading-relaxed">{activeInfo.purpose}</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-white/[0.05] text-xs font-mono text-teal shrink-0 self-start">
                State: {liveState?.status ?? 'idle'}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-emerald/10 border border-emerald/25 space-y-2">
                <div className="font-mono text-[11px] uppercase text-emerald flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Allowed Control Plane Ops
                </div>
                <ul className="space-y-1.5 font-mono text-silver">
                  {activeInfo.allowedOps.map((op) => (
                    <li key={op}>• {op}</li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-crimson/10 border border-crimson/25 space-y-2">
                <div className="font-mono text-[11px] uppercase text-crimson flex items-center gap-1.5">
                  <XCircle size={14} /> Strictly Prohibited Ops
                </div>
                <ul className="space-y-1.5 font-mono text-silver">
                  {activeInfo.restrictedOps.map((op) => (
                    <li key={op}>× {op}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-white/[0.06]">
              <div>
                <span className="text-[10px] font-mono text-slate uppercase block mb-1">
                  Input / Output Contract
                </span>
                <p className="text-silver">
                  <strong className="text-ivory">In:</strong> {activeInfo.inputTypes.join(', ')}
                </p>
                <p className="text-silver mt-1">
                  <strong className="text-ivory">Out:</strong> {activeInfo.outputTypes.join(', ')}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-mono text-slate uppercase block mb-1">
                  Dependencies & Deterministic Fallback
                </span>
                <p className="text-silver flex items-center gap-1.5">
                  <GitBranch size={12} className="text-gold shrink-0" />
                  {activeInfo.dependencies.length > 0
                    ? activeInfo.dependencies.join(' → ')
                    : 'Entry pipeline stage (independent)'}
                </p>
                <p className="text-silver mt-1">{activeInfo.fallbackBehavior}</p>
              </div>
            </div>
          </div>

          {/* Control Plane Boundary Checks */}
          {agentCpHistory.length > 0 && (
            <div className="liquid-glass rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-mono text-gold uppercase tracking-wider flex items-center gap-1.5">
                <Shield size={13} /> Control Plane Gate Decisions ({activeInfo.name})
              </h3>
              <div className="space-y-2 text-xs">
                {agentCpHistory.map((d) => (
                  <div
                    key={d.id}
                    className="px-3.5 py-2.5 rounded-xl bg-obsidian/50 border border-white/[0.06] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-ivory">{d.requestedAction}</span>
                      <p className="text-slate truncate">{d.reason}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] shrink-0 ${
                        d.permitted ? 'bg-emerald/15 text-emerald' : 'bg-crimson/15 text-crimson'
                      }`}
                    >
                      {d.permitted ? 'EXECUTED' : 'BLOCKED'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Decision History Trace */}
      <div className="liquid-glass rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-semibold text-base text-ivory">
              Recent {activeInfo.name} Decision History Trace
            </h2>
            <p className="text-xs text-slate mt-0.5">
              Advisories linked to verified session quotes and Gateway outcomes.
            </p>
          </div>
          <Link
            href="/app/audit"
            className="text-xs font-mono text-gold hover:underline flex items-center gap-1"
          >
            Full Audit Trail <ArrowRight size={13} />
          </Link>
        </div>

        {agentTrace.length === 0 ? (
          <p className="text-xs text-slate">
            No negotiation turns recorded for {activeInfo.name} yet.
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3 text-xs">
            {agentTrace.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-obsidian/50 border border-white/[0.06] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/app/negotiations/${item.sessionId}`}
                    className="font-mono text-gold hover:underline flex items-center gap-1"
                  >
                    {item.sessionId} · R{item.roundNumber} <ExternalLink size={11} />
                  </Link>
                  <div className="flex items-center gap-2 font-mono text-[10px]">
                    {item.quoteAmount != null && (
                      <span className="text-ivory">{formatCurrency(item.quoteAmount)}</span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded ${
                        item.authStatus === 'authorized'
                          ? 'bg-emerald/15 text-emerald'
                          : 'bg-crimson/15 text-crimson'
                      }`}
                    >
                      {item.authStatus ?? 'recorded'}
                    </span>
                  </div>
                </div>
                <div className="font-mono text-[11px] text-teal">{item.action}</div>
                <p className="text-silver leading-relaxed">{item.reasoning}</p>
                <div className="flex justify-between text-[10px] font-mono text-slate pt-1">
                  <span>Confidence: {Math.round(item.confidence * 100)}%</span>
                  <span>{formatTime(item.timestamp)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
