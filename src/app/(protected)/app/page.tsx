'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/context';
import { store } from '@/lib/store';
import { ensureDemoWorkspaceSeeded } from '@/lib/store/demo-seed';
import type { DashboardMetrics, AgentState, NegotiationSession, AuditRecord } from '@/lib/types';
import { AGENT_INFO } from '@/lib/types';
import { formatCurrency, getGreeting } from '@/lib/utils';
import {
  TrendingUp, Target, Percent, Shield, CheckCircle, XCircle,
  ArrowRight, PlusCircle, FlaskConical, Users, Activity, AlertTriangle
} from 'lucide-react';

const statusColors: Record<string, string> = {
  idle: 'text-slate',
  analyzing: 'text-teal',
  proposing: 'text-gold',
  reviewing: 'text-warning',
  waiting: 'text-slate',
  completed: 'text-verified',
  failed: 'text-critical',
};

const statusDots: Record<string, string> = {
  idle: 'bg-slate/50',
  analyzing: 'bg-teal animate-pulse',
  proposing: 'bg-gold animate-pulse',
  reviewing: 'bg-warning animate-pulse',
  waiting: 'bg-slate/50',
  completed: 'bg-verified',
  failed: 'bg-critical',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [agents, setAgents] = useState<AgentState[]>([]);
  const [negotiations, setNegotiations] = useState<NegotiationSession[]>([]);
  const [recentAudit, setRecentAudit] = useState<AuditRecord[]>([]);

  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => {
      ensureDemoWorkspaceSeeded(user.id);
      setMetrics(store.getDashboardMetrics(user.id));
      setAgents(store.getAgentStates());
      setNegotiations(store.getNegotiations(user.id));
      setRecentAudit(store.getAuditRecords().slice(0, 8));
    }, 0);
    return () => clearTimeout(t);
  }, [user]);

  const activeNeg = negotiations.find((n) => n.status === 'active') ?? negotiations[0];
  const activeProduct = activeNeg ? store.getProduct(activeNeg.productId) : undefined;
  const activeLastRound = activeNeg?.rounds[activeNeg.rounds.length - 1];
  const hasDemoData = negotiations.some((n) => n.isDemoData);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-ivory font-display">
            {getGreeting()}, {user?.fullName || 'Operator'}.
          </h1>
          <p className="text-slate mt-1 text-sm">
            Zero-trust autonomous negotiation overview — live state derived directly from stored sessions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasDemoData && (
            <span className="px-3 py-1 rounded-full bg-warning/10 border border-warning/25 text-warning text-xs font-mono">
              Demo Data Active
            </span>
          )}
          <Link
            href="/app/requests/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-obsidian font-semibold text-xs hover:bg-gold-light"
          >
            <PlusCircle size={14} /> New Negotiation
          </Link>
        </div>
      </div>

      {/* 1. Primary Negotiation Status */}
      <section aria-labelledby="primary-neg-heading" className="liquid-glass-strong rounded-2xl p-5 lg:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-white/10">
          <div>
            <span className="text-[11px] font-mono text-teal uppercase tracking-wider">
              1 · Primary Negotiation Status
            </span>
            <h2 id="primary-neg-heading" className="text-lg sm:text-xl font-bold text-ivory font-display mt-0.5">
              {activeNeg ? activeNeg.title : 'No Stored Negotiation Session'}
            </h2>
          </div>
          {activeNeg && (
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-full bg-teal/15 text-teal font-mono text-xs capitalize">
                {activeNeg.status} · R{activeNeg.rounds.length}/{activeNeg.maxRounds}
              </span>
              <Link
                href={`/app/negotiations/${activeNeg.id}`}
                className="text-xs text-gold hover:text-gold-light inline-flex items-center gap-1 font-semibold"
              >
                Open Command Center <ArrowRight size={13} />
              </Link>
            </div>
          )}
        </div>

        {activeNeg && activeLastRound ? (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-obsidian/60 border border-white/10">
                <span className="text-[11px] font-mono text-slate uppercase block">Latest Buyer Offer (per unit)</span>
                <p className="text-lg font-bold text-ivory font-mono mt-1">
                  {formatCurrency(activeLastRound.buyerOffer)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-obsidian/60 border border-white/10">
                <span className="text-[11px] font-mono text-slate uppercase block">Authorized Quote (per unit)</span>
                <p className="text-lg font-bold text-gold font-mono mt-1">
                  {activeLastRound.sellerQuote ? formatCurrency(activeLastRound.sellerQuote) : 'Pending'}
                </p>
                {activeLastRound.sellerQuote != null && (
                  <span className="text-[11px] font-mono text-slate block mt-0.5">
                    {formatCurrency(activeLastRound.sellerQuote * activeNeg.quantity)} total deal value
                  </span>
                )}
              </div>
              <div className="p-3.5 rounded-xl bg-obsidian/60 border border-white/10">
                <span className="text-[11px] font-mono text-slate uppercase block">Strategy & Mode</span>
                <p className="text-sm font-semibold text-teal mt-1 capitalize">
                  {(activeLastRound.strategy || 'hold').replace(/_/g, ' ')} · {activeNeg.mode}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-obsidian/60 border border-white/10">
                <span className="text-[11px] font-mono text-slate uppercase block">Gateway Verification</span>
                <p className={`text-sm font-semibold mt-1 capitalize ${
                  activeLastRound.authorizationStatus === 'authorized' ? 'text-verified' : 'text-critical'
                }`}>
                  {activeLastRound.authorizationStatus}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-mono text-slate uppercase mb-2">
                Verified Round Progression ({activeProduct?.name ?? activeNeg.productId} × {activeNeg.quantity})
              </p>
              <div className="flex flex-wrap gap-2">
                {activeNeg.rounds.map((r) => (
                  <div
                    key={r.roundNumber}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/10 text-xs font-mono"
                  >
                    <span className="text-slate">R{r.roundNumber}:</span>{' '}
                    <span className="text-ivory">{formatCurrency(r.buyerOffer)}</span>{' '}
                    <span className="text-slate">→</span>{' '}
                    <span className="text-gold">{r.sellerQuote ? formatCurrency(r.sellerQuote) : '—'}</span>
                    {r.strategy === 'security_hold' && (
                      <span className="ml-1.5 text-[10px] text-warning">(Hold)</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-7 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-slate text-sm">
              Start a live negotiation or inspect Simulation Lab scenarios to populate council telemetry.
            </p>
            <Link
              href="/app/requests/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold/15 text-gold hover:bg-gold/25 text-xs font-semibold"
            >
              <PlusCircle size={14} /> Create Negotiation Request
            </Link>
          </div>
        )}
      </section>

      {/* 2. Key Operational Metrics (Canonical Single Source with Analytics) */}
      {metrics && (
        <section aria-labelledby="kpi-metrics-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="kpi-metrics-heading" className="text-xs font-mono text-slate uppercase tracking-wider">
              2 · Key Operational Metrics · Verified Store Denominators
            </h2>
            <span className="text-[11px] font-mono text-slate">
              Active {metrics.activeSessions} · Paused {metrics.pausedSessions} · Accepted {metrics.acceptedDeals} · Declined {metrics.declinedDeals} · Timed-Out {metrics.timedOutSessions}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="liquid-glass rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate uppercase tracking-wider">Total & Deal Rate</span>
                <Target size={16} className="text-gold" />
              </div>
              <p className="text-2xl font-bold text-ivory font-display">
                {metrics.dealCompletionRate}%{' '}
                <span className="text-sm font-mono font-normal text-silver">
                  ({metrics.acceptedDeals}/{metrics.closedSessions} closed)
                </span>
              </p>
              <p className="text-xs text-slate">
                {metrics.totalNegotiations} total sessions ({metrics.overallDealRate}% all-session acceptance)
              </p>
            </div>

            <div className="liquid-glass rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate uppercase tracking-wider">Accepted Gross Margin & Rounds</span>
                <Percent size={16} className="text-verified" />
              </div>
              <p className="text-2xl font-bold text-gold-light font-display">
                {metrics.marginRetained}%{' '}
                <span className="text-sm font-mono font-normal text-silver">
                  · {metrics.avgRounds} rnds
                </span>
              </p>
              <p className="text-xs text-slate">
                (Verified − Cost) / Verified · {metrics.avgRoundsCompleted} closed / {metrics.avgRoundsAll} all rnds
              </p>
            </div>

            <div className="liquid-glass rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate uppercase tracking-wider">Authorized Quotes</span>
                <TrendingUp size={16} className="text-teal" />
              </div>
              <p className="text-2xl font-bold text-ivory font-display">
                {metrics.authorizedOffers}{' '}
                <span className="text-sm font-mono font-normal text-silver">
                  / {metrics.authorizedOffers + metrics.quoteVerificationFailures} checked
                </span>
              </p>
              <p className="text-xs text-slate">
                {metrics.activeSessions} active · {metrics.quoteVerificationFailures} verifier rejections
              </p>
            </div>

            <div className="liquid-glass rounded-xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate uppercase tracking-wider">Unique Blocked Attempts</span>
                <Shield size={16} className="text-critical" />
              </div>
              <p className="text-2xl font-bold text-critical font-display">{metrics.uniqueBlockedAttempts}</p>
              <p className="text-xs text-slate">
                {metrics.promptInjectionDetections} injections · {metrics.controlPlaneDenials} CP denials · {metrics.tokenReplayRejections} replays
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 3. Seven-Agent Council Activity + 4. Recent Security & Audit Events */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section aria-labelledby="council-status-heading" className="liquid-glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-[11px] font-mono text-gold uppercase">3 · Advisory Council</span>
              <h2 id="council-status-heading" className="text-lg font-semibold text-ivory font-display">
                Seven-Agent Council Status
              </h2>
            </div>
            <Link href="/app/agent-council" className="text-xs text-gold hover:text-gold-light inline-flex items-center gap-1">
              Inspect 3D Council <ArrowRight size={12} />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {agents.map((agent) => {
              const info = AGENT_INFO.find((a) => a.name === agent.name);
              return (
                <div
                  key={agent.name}
                  className="flex items-center gap-3 p-3 rounded-lg bg-white/[0.02] border border-white/10"
                >
                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: info?.color || '#7D909D' }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-ivory">{agent.name}</p>
                    <p className="text-xs text-slate truncate">{agent.lastAction || info?.fullName}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className={`w-1.5 h-1.5 rounded-full ${statusDots[agent.status]}`} />
                    <span className={`text-xs capitalize ${statusColors[agent.status]}`}>{agent.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="recent-audit-heading" className="liquid-glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-[11px] font-mono text-teal uppercase">4 · Decision Ledger</span>
              <h2 id="recent-audit-heading" className="text-lg font-semibold text-ivory font-display">
                Recent Security & Audit Events
              </h2>
            </div>
            <Link href="/app/audit" className="text-xs text-gold hover:text-gold-light inline-flex items-center gap-1">
              Full Audit Ledger <ArrowRight size={12} />
            </Link>
          </div>
          {recentAudit.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-slate text-sm">No audit events recorded yet.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {recentAudit.map((rec) => {
                const isNeg = rec.authorizationStatus === 'denied' || rec.validationOutcome === 'failed';
                return (
                  <div
                    key={rec.id}
                    className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white/[0.02] border border-white/10 text-xs"
                  >
                    {isNeg ? (
                      <XCircle size={14} className="text-critical shrink-0 mt-0.5" />
                    ) : rec.authorizationStatus === 'authorized' ? (
                      <CheckCircle size={14} className="text-verified shrink-0 mt-0.5" />
                    ) : (
                      <Activity size={14} className="text-gold shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-silver truncate">{rec.proposedAction}</p>
                      <p className="text-[11px] text-slate font-mono mt-0.5">
                        {rec.stage ? rec.stage.replace(/_/g, ' ') : rec.eventType} · {rec.actor} ·{' '}
                        <span className={rec.validationOutcome === 'failed' ? 'text-critical' : 'text-verified'}>
                          val:{rec.validationOutcome}
                        </span>{' '}
                        ·{' '}
                        <span className={rec.authorizationStatus === 'denied' ? 'text-critical' : rec.authorizationStatus === 'authorized' ? 'text-teal' : 'text-slate'}>
                          auth:{rec.authorizationStatus}
                        </span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 5. Quick Actions */}
      <section aria-labelledby="quick-actions-heading" className="liquid-glass rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 id="quick-actions-heading" className="text-xs font-mono text-slate uppercase tracking-wider">
            5 · Quick Workspace Actions
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { href: '/app/requests/new', label: 'Start Negotiation', sub: '5-step verified builder', icon: PlusCircle, color: 'text-gold' },
            { href: '/app/simulation', label: 'Simulation Lab', sub: 'Compare strategies locally', icon: FlaskConical, color: 'text-teal' },
            { href: '/app/agent-council', label: '3D Agent Council', sub: 'Inspect role boundaries', icon: Users, color: 'text-gold-light' },
            { href: '/app/security', label: 'Security Red-Team', sub: 'Test live injection blocks', icon: AlertTriangle, color: 'text-critical' },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-white/10 hover:border-gold/30 hover:bg-white/[0.04] transition-all group"
              >
                <Icon size={18} className={action.color} />
                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ivory">{action.label}</span>
                  <span className="block text-xs text-slate truncate">{action.sub}</span>
                </div>
                <ArrowRight size={14} className="text-slate/40 group-hover:text-gold transition-colors" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
