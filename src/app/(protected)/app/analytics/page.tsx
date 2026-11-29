'use client';

import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  ShieldCheck,
  ShieldAlert,
  Info,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { store } from '@/lib/store';
import { useAuth } from '@/lib/auth/context';
import { calculateMargin } from '@/lib/engine/pricing-kernel';
import { formatCurrency } from '@/lib/utils';

const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#0B141B',
  border: '1px solid rgba(213, 179, 114, 0.35)',
  borderRadius: '10px',
  color: '#F2EFE8',
  fontSize: '12px',
};

export default function AnalyticsPage() {
  const { user } = useAuth();
  const metrics = useMemo(() => store.getDashboardMetrics(user?.id), [user?.id]);
  const negotiations = useMemo(() => store.getNegotiations(user?.id), [user?.id]);
  const products = useMemo(() => store.getProducts(), []);

  const productMap = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, p]));
    return map;
  }, [products]);

  const statusBreakdown = useMemo(
    () => [
      { status: 'Accepted', count: metrics.acceptedDeals, fill: '#2CC98F' },
      { status: 'Declined', count: metrics.declinedDeals, fill: '#D9666B' },
      { status: 'Active', count: metrics.activeSessions, fill: '#D5B372' },
      { status: 'Paused', count: metrics.pausedSessions, fill: '#E5A93B' },
      { status: 'Timed-Out', count: metrics.timedOutSessions, fill: '#8B9BB4' },
      { status: 'Cancelled', count: metrics.cancelledSessions, fill: '#64748B' },
    ],
    [metrics],
  );

  const categoryMarginData = useMemo(() => {
    const agg: Record<string, { marginSum: number; deals: number; revenue: number }> = {};
    for (const session of negotiations) {
      if (
        session.status === 'completed' &&
        session.finalOutcome?.accepted &&
        session.finalOutcome.finalPrice != null
      ) {
        const prod = productMap.get(session.productId);
        if (!prod) continue;
        const margin = calculateMargin(prod, session.finalOutcome.finalPrice);
        if (!agg[prod.category]) agg[prod.category] = { marginSum: 0, deals: 0, revenue: 0 };
        agg[prod.category].marginSum += margin;
        agg[prod.category].deals += 1;
        agg[prod.category].revenue += session.finalOutcome.totalValue ?? 0;
      }
    }
    return Object.entries(agg).map(([category, v]) => ({
      category: category.charAt(0).toUpperCase() + category.slice(1),
      avgMargin: Math.round((v.marginSum / v.deals) * 10) / 10,
      deals: v.deals,
      revenue: Math.round(v.revenue * 100) / 100,
    }));
  }, [negotiations, productMap]);

  const acceptedRevenue = useMemo(() => {
    let total = 0;
    for (const s of negotiations) {
      if (s.status === 'completed' && s.finalOutcome?.accepted) {
        total += s.finalOutcome.totalValue ?? 0;
      }
    }
    return total;
  }, [negotiations]);

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-mono text-gold uppercase tracking-widest">
          Single Source of Truth · Reconciled With Dashboard
        </span>
        <h1 className="font-serif text-3xl text-ivory mt-1">Commercial & Verification Analytics</h1>
        <p className="text-sm text-slate mt-1">
          Computed deterministically across {metrics.totalNegotiations} total sessions ({metrics.closedSessions} closed, {metrics.activeSessions} active, {metrics.pausedSessions} paused).
        </p>
      </div>

      {/* Synthetic Workspace Disclosure */}
      <div className="rounded-xl px-4 py-3 bg-gold/10 border border-gold/30 text-xs text-silver flex items-start gap-2.5">
        <Info size={16} className="text-gold shrink-0 mt-0.5" />
        <div>
          <strong className="text-ivory">Local Prototype Telemetry Notice:</strong> Metrics below are aggregated strictly from your local browser store (including seeded synthetic demo scenarios and user-initiated interactive negotiations/simulations). They do not represent external production benchmarks or industry SLA averages.
        </div>
      </div>

      {/* Canonical KPI Grid matching Dashboard metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="liquid-glass rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate">
            <span>Deal Acceptance Rate</span>
            <CheckCircle2 size={15} className="text-emerald" />
          </div>
          <div className="font-display font-bold text-2xl text-ivory mt-2">
            {metrics.dealCompletionRate}%
          </div>
          <p className="text-[11px] font-mono text-slate mt-1">
            {metrics.acceptedDeals} accepted / {metrics.closedSessions} closed ({metrics.overallDealRate}% of {metrics.totalNegotiations} total)
          </p>
        </div>

        <div className="liquid-glass rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate">
            <span>Accepted Gross Margin (Avg)</span>
            <TrendingUp size={15} className="text-gold" />
          </div>
          <div className="font-display font-bold text-2xl text-gold mt-2">
            {metrics.marginRetained}%
          </div>
          <p className="text-[11px] font-mono text-slate mt-1">
            Total accepted deal volume: {formatCurrency(acceptedRevenue)}
          </p>
        </div>

        <div className="liquid-glass rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate">
            <span>Authorized vs Failed Quotes</span>
            <ShieldCheck size={15} className="text-teal" />
          </div>
          <div className="font-display font-bold text-2xl text-ivory mt-2">
            {metrics.authorizedOffers} <span className="text-sm text-slate">/ {metrics.quoteVerificationFailures} rejected</span>
          </div>
          <p className="text-[11px] font-mono text-slate mt-1">
            Unique blocked attempts: {metrics.uniqueBlockedAttempts}
          </p>
        </div>

        <div className="liquid-glass rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate">
            <span>Average Rounds</span>
            <Clock size={15} className="text-silver" />
          </div>
          <div className="font-display font-bold text-2xl text-ivory mt-2">
            {metrics.avgRoundsCompleted}
          </div>
          <p className="text-[11px] font-mono text-slate mt-1">
            Completed avg · All sessions avg: {metrics.avgRoundsAll}
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Session Outcome Lifecycle Chart */}
        <div className="liquid-glass rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display font-semibold text-base text-ivory flex items-center gap-2">
              <BarChart3 size={17} className="text-gold" /> Session Lifecycle Distribution
            </h2>
            <p className="text-xs text-slate mt-0.5">
              Explicitly separates Accepted, Declined, Active, Paused, Timed-Out, and Cancelled sessions.
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusBreakdown} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,155,180,0.16)" />
                <XAxis dataKey="status" tick={{ fill: '#8B9BB4', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#8B9BB4', fontSize: 11 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '11px', color: '#CBD2D5' }} />
                <Bar dataKey="count" name="Sessions" radius={[6, 6, 0, 0]}>
                  {statusBreakdown.map((entry) => (
                    <Cell key={entry.status} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Margin Performance */}
        <div className="liquid-glass rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display font-semibold text-base text-ivory flex items-center gap-2">
              <ShieldAlert size={17} className="text-teal" /> Margin Retained by Category
            </h2>
            <p className="text-xs text-slate mt-0.5">
              Derived directly via Decimal.js pricing-kernel margin formula across settled deals.
            </p>
          </div>
          {categoryMarginData.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-xs text-slate border border-dashed border-white/10 rounded-xl">
              No settled accepted deals in workspace yet — accept a negotiation offer to populate category margins.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryMarginData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,155,180,0.16)" />
                  <XAxis dataKey="category" tick={{ fill: '#8B9BB4', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#8B9BB4', fontSize: 11 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#CBD2D5' }} />
                  <Bar dataKey="avgMargin" name="Avg Margin (%)" fill="#D5B372" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Security Enforcement Breakdown */}
      <div className="liquid-glass rounded-2xl p-6 grid sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
        <div className="p-4 rounded-xl bg-obsidian/45 border border-white/[0.06]">
          <span className="text-[10px] font-mono text-slate uppercase">Unique Blocked Attempts</span>
          <div className="font-display font-bold text-xl text-ivory mt-1">
            {metrics.uniqueBlockedAttempts}
          </div>
          <p className="text-slate mt-1">Deduplicated per session-turn or probe action.</p>
        </div>
        <div className="p-4 rounded-xl bg-obsidian/45 border border-white/[0.06]">
          <span className="text-[10px] font-mono text-slate uppercase">Prompt Injections</span>
          <div className="font-display font-bold text-xl text-crimson mt-1">
            {metrics.promptInjectionDetections}
          </div>
          <p className="text-slate mt-1">Override & suspicious instruction payloads quarantined by KAVACH.</p>
        </div>
        <div className="p-4 rounded-xl bg-obsidian/45 border border-white/[0.06]">
          <span className="text-[10px] font-mono text-slate uppercase">Control Plane Denials</span>
          <div className="font-display font-bold text-xl text-amber mt-1">
            {metrics.controlPlaneDenials}
          </div>
          <p className="text-slate mt-1">
            Restricted capabilities denied prior to execution.
          </p>
        </div>
        <div className="p-4 rounded-xl bg-obsidian/45 border border-white/[0.06]">
          <span className="text-[10px] font-mono text-slate uppercase">Quote Verifier Failures</span>
          <div className="font-display font-bold text-xl text-silver mt-1">
            {metrics.quoteVerificationFailures}
          </div>
          <p className="text-slate mt-1">Outbound proposals failing floor, margin, or cap verification.</p>
        </div>
        <div className="p-4 rounded-xl bg-obsidian/45 border border-white/[0.06]">
          <span className="text-[10px] font-mono text-slate uppercase">Token Replay Rejections</span>
          <div className="font-display font-bold text-xl text-teal mt-1">
            {metrics.tokenReplayRejections}
          </div>
          <p className="text-slate mt-1">Stale, consumed, invalidated, or mismatched token attempts.</p>
        </div>
      </div>
    </div>
  );
}
