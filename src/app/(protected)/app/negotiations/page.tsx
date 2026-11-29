'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  MessageSquare,
  Plus,
  Search,
  ArrowRight,
  CheckCircle2,
  XCircle,
  PauseCircle,
  Clock,
  Activity,
} from 'lucide-react';
import { store } from '@/lib/store';
import { useAuth } from '@/lib/auth/context';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { NegotiationSession } from '@/lib/types';

const STATUS_TABS = ['all', 'active', 'paused', 'completed', 'expired', 'cancelled'] as const;

function sessionBadge(s: NegotiationSession) {
  if (s.status === 'completed') {
    if (s.finalOutcome?.accepted) {
      return { label: 'Accepted', cls: 'bg-emerald/15 text-emerald border-emerald/30', Icon: CheckCircle2 };
    }
    return { label: 'Declined', cls: 'bg-crimson/15 text-crimson border-crimson/30', Icon: XCircle };
  }
  if (s.status === 'active') {
    return { label: 'Active', cls: 'bg-gold/15 text-gold border-gold/30', Icon: Activity };
  }
  if (s.status === 'paused') {
    return { label: 'Paused', cls: 'bg-amber/15 text-amber border-amber/30', Icon: PauseCircle };
  }
  if (s.status === 'expired' || s.status === 'failed') {
    return { label: 'Timed-Out', cls: 'bg-white/10 text-slate border-white/15', Icon: Clock };
  }
  return { label: 'Cancelled', cls: 'bg-white/5 text-slate border-white/10', Icon: XCircle };
}

export default function NegotiationsListPage() {
  const { user } = useAuth();
  const negotiations = useMemo(() => store.getNegotiations(user?.id), [user?.id]);
  const products = useMemo(() => store.getProducts(), []);
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_TABS)[number]>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    return negotiations.filter((s) => {
      if (statusFilter !== 'all') {
        if (statusFilter === 'expired') {
          if (s.status !== 'expired' && s.status !== 'failed') return false;
        } else if (s.status !== statusFilter) {
          return false;
        }
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const prod = productMap.get(s.productId);
        return (
          s.title.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          (prod?.name.toLowerCase().includes(q) ?? false) ||
          s.buyerPersona.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [negotiations, statusFilter, search, productMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono text-gold uppercase tracking-widest">
            Commercial Deal Workspace
          </span>
          <h1 className="font-serif text-3xl text-ivory mt-1">Negotiations</h1>
          <p className="text-sm text-slate mt-1">
            {negotiations.length} total sessions tracked with single-use Gateway offer authorizations.
          </p>
        </div>

        <Link
          href="/app/requests/new"
          className="px-4 py-2.5 rounded-xl bg-gold text-obsidian font-semibold text-xs hover:bg-gold-light flex items-center gap-1.5 self-start transition-colors"
        >
          <Plus size={14} /> New Negotiation Request
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by session title, ID, SKU, or persona..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-ivory placeholder:text-slate focus:outline-none focus:border-gold/50"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs capitalize transition-colors border ${
                statusFilter === tab
                  ? 'bg-gold text-obsidian font-semibold border-gold'
                  : 'bg-white/[0.04] text-silver border-white/10 hover:text-ivory'
              }`}
            >
              {tab === 'expired' ? 'Timed-Out' : tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-12 text-center space-y-3">
          <MessageSquare size={28} className="text-slate mx-auto" />
          <p className="text-sm text-ivory font-medium">No negotiation sessions match this view.</p>
          <Link
            href="/app/requests/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold/15 text-gold text-xs font-semibold hover:bg-gold/25"
          >
            Start a Verified Negotiation <ArrowRight size={13} />
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => {
            const product = productMap.get(s.productId);
            const lastRound = s.rounds[s.rounds.length - 1];
            const badge = sessionBadge(s);
            const Icon = badge.Icon;
            const quotedUnit = s.finalOutcome?.finalPrice ?? lastRound?.sellerQuote;

            return (
              <Link
                key={s.id}
                href={`/app/negotiations/${s.id}`}
                className="block liquid-glass rounded-2xl p-5 border border-white/10 hover:border-gold/35 transition-all"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono border ${badge.cls}`}
                      >
                        <Icon size={12} /> {badge.label}
                      </span>
                      <span className="font-mono text-[11px] text-slate">{s.id}</span>
                      <span className="text-[11px] font-mono text-gold capitalize">
                        {s.buyerPersona.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] font-mono text-silver">
                        · {s.mode} mode
                      </span>
                    </div>

                    <h2 className="font-display font-semibold text-base text-ivory truncate">
                      {s.title}
                    </h2>

                    <div className="text-xs text-slate flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        {product?.name ?? s.productId} × {s.quantity}
                      </span>
                      <span>·</span>
                      <span>
                        Rounds: {s.rounds.length} / {s.maxRounds}
                      </span>
                      <span>·</span>
                      <span>Updated {formatDate(s.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/[0.06]">
                    <div className="text-left lg:text-right font-mono">
                      <span className="text-[10px] text-slate uppercase block">
                        {s.finalOutcome?.accepted ? 'Settled Unit Price' : 'Latest Verified Quote'}
                      </span>
                      <span className="text-sm font-semibold text-gold">
                        {quotedUnit != null ? formatCurrency(quotedUnit) : 'Pending'}
                      </span>
                      {lastRound && (
                        <span className="block text-[11px] text-slate">
                          Buyer bid: {formatCurrency(lastRound.buyerOffer)}
                        </span>
                      )}
                    </div>
                    <ArrowRight size={17} className="text-gold shrink-0" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
