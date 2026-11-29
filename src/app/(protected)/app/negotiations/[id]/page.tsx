'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  PauseCircle,
  PlayCircle,
  Send,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  AlertTriangle,
  Sliders,
} from 'lucide-react';
import { store } from '@/lib/store';
import { useAuth } from '@/lib/auth/context';
import { calculateMargin, resolveEffectiveConstraints } from '@/lib/engine/pricing-kernel';
import { generateSimulatedBuyerMove, processRound } from '@/lib/agents/orchestrator';
import { formatCurrency, formatTime, generateId } from '@/lib/utils';
import type { NegotiationRound, NegotiationSession } from '@/lib/types';

export default function NegotiationDetailPage() {
  const params = useParams<{ id: string }>();
  const sessionId = params.id;
  const { user } = useAuth();

  const [storeRevision, setStoreRevision] = useState(0);
  const session = useMemo(
    () => {
      void storeRevision;
      return store.getNegotiation(sessionId, user?.id) ?? store.getNegotiation(sessionId);
    },
    [sessionId, user?.id, storeRevision],
  );

  const policy = useMemo(() => store.getPolicy(), []);
  const product = useMemo(
    () => (session ? store.getProduct(session.productId) : undefined),
    [session],
  );
  const effective = useMemo(
    () => (product ? resolveEffectiveConstraints(product, policy) : undefined),
    [product, policy],
  );

  const lastRound = session?.rounds[session.rounds.length - 1];
  const defaultOffer = lastRound
    ? String(Math.round((lastRound.buyerOffer + (lastRound.sellerQuote ?? lastRound.buyerOffer)) / 2))
    : '';

  const [buyerOfferDraft, setBuyerOfferDraft] = useState<string | null>(null);
  const buyerOfferInput = buyerOfferDraft ?? defaultOffer;
  const [buyerMessage, setBuyerMessage] = useState('');
  const [reviseTermsOpen, setReviseTermsOpen] = useState(false);
  const [revisedQtyDraft, setRevisedQtyDraft] = useState<number | null>(null);
  const revisedQty = revisedQtyDraft ?? session?.quantity ?? 1;

  const [expandedRoundDraft, setExpandedRoundDraft] = useState<number | null | undefined>(undefined);
  const expandedRound = expandedRoundDraft === undefined ? (lastRound?.roundNumber ?? null) : expandedRoundDraft;
  const [actionNotice, setActionNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [declineDialogOpen, setDeclineDialogOpen] = useState(false);
  const declineDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = declineDialogRef.current;
    if (!dlg) return;
    if (declineDialogOpen && !dlg.open) dlg.showModal();
    else if (!declineDialogOpen && dlg.open) dlg.close();
  }, [declineDialogOpen]);

  if (!session || !product || !effective) {
    return (
      <div className="liquid-glass rounded-2xl p-10 text-center space-y-3">
        <AlertTriangle size={28} className="text-amber mx-auto" />
        <h1 className="font-serif text-2xl text-ivory">Negotiation Session Not Found</h1>
        <p className="text-xs text-slate">
          Session <span className="font-mono">{sessionId}</span> could not be loaded in this workspace.
        </p>
        <Link
          href="/app/negotiations"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-obsidian font-semibold text-xs"
        >
          <ArrowLeft size={13} /> Back to Negotiations
        </Link>
      </div>
    );
  }

  const refreshFromStore = (updated?: NegotiationSession) => {
    setStoreRevision((v) => v + 1);
    setBuyerOfferDraft(null);
    setRevisedQtyDraft(null);
    const tail = updated?.rounds[updated.rounds.length - 1];
    if (tail) {
      setExpandedRoundDraft(tail.roundNumber);
    }
  };

  const handleSubmitRound = (e: React.FormEvent) => {
    e.preventDefault();
    setActionNotice(null);

    const parsedOffer = Number(buyerOfferInput);
    if (!Number.isFinite(parsedOffer) || parsedOffer <= 0) {
      setActionNotice({ type: 'err', text: 'Enter a positive USD per-unit buyer offer.' });
      return;
    }
    if (!buyerMessage.trim()) {
      setActionNotice({ type: 'err', text: 'Provide the buyer message for KAVACH validation.' });
      return;
    }
    if (!Number.isInteger(revisedQty) || revisedQty <= 0) {
      setActionNotice({ type: 'err', text: 'Order quantity must be a positive whole number.' });
      return;
    }
    if (revisedQty > effective.effectiveMaxFulfillableQuantity) {
      setActionNotice({
        type: 'err',
        text: `Quantity ${revisedQty} exceeds fulfillable policy/stock limit (${effective.effectiveMaxFulfillableQuantity}).`,
      });
      return;
    }

    const termsChanged = revisedQty !== session.quantity;
    let workingSession: NegotiationSession = session;

    if (termsChanged) {
      store.invalidateAuthorizationsOnQuoteChange(
        session.id,
        `Order quantity revised from ${session.quantity} to ${revisedQty}`,
      );
      workingSession = { ...session, quantity: revisedQty };
      store.saveNegotiation(workingSession);
    }

    try {
      const res = processRound(workingSession, buyerMessage.trim(), parsedOffer, {
        enableManthan: user?.preferences?.autoSimulateManthan !== false,
        termsChanged,
      });
      setBuyerMessage('');
      setReviseTermsOpen(false);
      refreshFromStore(res.session);
      setActionNotice({
        type: res.blockedInjection ? 'err' : 'ok',
        text: res.blockedInjection
          ? `Round ${res.round.roundNumber}: KAVACH quarantined adversarial instructions; verified quote held at ${formatCurrency(res.round.sellerQuote ?? 0)}/unit.`
          : `Round ${res.round.roundNumber} completed · Authorized counteroffer ${formatCurrency(res.round.sellerQuote ?? 0)}/unit.`,
      });
    } catch (err) {
      setActionNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to execute negotiation round.',
      });
    }
  };

  const handleSimulateBuyerCounter = () => {
    const move = generateSimulatedBuyerMove(session, session.buyerPersona);
    setBuyerOfferDraft(String(move.offer));
    setBuyerMessage(move.message);
  };

  const handlePauseToggle = () => {
    if (session.status !== 'active' && session.status !== 'paused') return;
    const nextStatus = session.status === 'paused' ? 'active' : 'paused';
    const updated = store.updateNegotiation(session.id, { status: nextStatus });
    store.addAuditRecord({
      id: generateId('aud'),
      sessionId: session.id,
      roundNumber: session.rounds.length,
      actor: 'user',
      stage: 'session_lifecycle',
      eventType: nextStatus === 'paused' ? 'session_paused' : 'session_resumed',
      proposedAction: `Operator ${nextStatus === 'paused' ? 'paused' : 'resumed'} session`,
      validationOutcome: 'passed',
      authorizationStatus: 'not_required',
      productId: product.id,
      quantity: session.quantity,
      policyVersion: policy.version,
      timestamp: new Date().toISOString(),
    });
    refreshFromStore(updated);
    setActionNotice({
      type: 'ok',
      text: `Session ${nextStatus === 'paused' ? 'paused' : 'resumed'}.`,
    });
  };

  const handleAcceptLatestQuote = () => {
    if (!lastRound?.authorizationId || !lastRound.sellerQuote) {
      setActionNotice({
        type: 'err',
        text: 'No active Gateway authorization token exists for this round.',
      });
      return;
    }

    const validation = store.validateAndConsumeAuthorization(lastRound.authorizationId, {
      sessionId: session.id,
      productId: product.id,
      quantity: session.quantity,
      quoteAmount: lastRound.sellerQuote,
    });
    if (!validation.ok || !validation.authorization) {
      store.addSecurityEvent({
        id: generateId('sec'),
        sessionId: session.id,
        type: 'replay_attempt',
        severity: 'high',
        agent: 'system',
        description: `Settlement rejected for token ${lastRound.authorizationId}: ${validation.reason}`,
        details: { authorizationId: lastRound.authorizationId, roundNumber: lastRound.roundNumber },
        blocked: true,
        timestamp: new Date().toISOString(),
      });
      setActionNotice({
        type: 'err',
        text: validation.reason,
      });
      return;
    }
    const consumed = validation.authorization;

    const unitPrice = lastRound.sellerQuote;
    const totalValue = Number((unitPrice * session.quantity).toFixed(2));
    const marginRetained = calculateMargin(product, unitPrice);

    const finalized: NegotiationSession = {
      ...session,
      status: 'completed',
      finalOutcome: {
        accepted: true,
        finalPrice: unitPrice,
        totalValue,
        marginRetained,
        rounds: session.rounds.length,
        reason: `Settled via single-use authorization token ${consumed.id} at ${formatCurrency(unitPrice)}/unit.`,
      },
      updatedAt: new Date().toISOString(),
    };
    store.saveNegotiation(finalized);
    store.addAuditRecord({
      id: generateId('aud'),
      sessionId: session.id,
      roundNumber: lastRound.roundNumber,
      actor: 'GATEWAY',
      stage: 'session_lifecycle',
      eventType: 'deal_accepted',
      proposedAction: `Settled ${session.quantity}× ${product.name} at ${formatCurrency(unitPrice)}/unit`,
      validationOutcome: 'passed',
      authorizationStatus: 'authorized',
      reason: `Single-use token ${consumed.id} consumed; retained margin ${marginRetained}%.`,
      productId: product.id,
      quantity: session.quantity,
      quoteAmount: unitPrice,
      policyVersion: policy.version,
      relatedQuoteId: consumed.id,
      timestamp: new Date().toISOString(),
    });
    refreshFromStore(finalized);
    setActionNotice({
      type: 'ok',
      text: `Deal accepted and settled via ${consumed.id} (${formatCurrency(totalValue)} total, ${marginRetained}% margin).`,
    });
  };

  const handleConfirmDecline = () => {
    store.invalidateAuthorizationsOnQuoteChange(
      session.id,
      'Session declined / closed without agreement by operator',
    );
    const closed: NegotiationSession = {
      ...session,
      status: 'completed',
      finalOutcome: {
        accepted: false,
        rounds: session.rounds.length,
        reason: 'Operator ended negotiation without accepting an offer (all active quote tokens invalidated).',
      },
      updatedAt: new Date().toISOString(),
    };
    store.saveNegotiation(closed);
    store.addAuditRecord({
      id: generateId('aud'),
      sessionId: session.id,
      roundNumber: session.rounds.length,
      actor: 'user',
      stage: 'session_lifecycle',
      eventType: 'deal_declined',
      proposedAction: 'Operator ended negotiation session without deal',
      validationOutcome: 'passed',
      authorizationStatus: 'not_required',
      reason: 'All active single-use tokens invalidated upon decline.',
      productId: product.id,
      quantity: session.quantity,
      policyVersion: policy.version,
      timestamp: new Date().toISOString(),
    });
    setDeclineDialogOpen(false);
    refreshFromStore(closed);
    setActionNotice({ type: 'ok', text: 'Session closed without deal. Active quote tokens invalidated.' });
  };

  const activeTokenAvailable = Boolean(
    session.status === 'active' &&
      lastRound?.authorizationId &&
      lastRound.authorizationStatus === 'authorized' &&
      store.getAuthorization(lastRound.authorizationId)?.status === 'active',
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <Link
            href="/app/negotiations"
            className="inline-flex items-center gap-1.5 text-xs text-slate hover:text-ivory mb-2"
          >
            <ArrowLeft size={13} /> Back to Negotiations
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-serif text-2xl sm:text-3xl text-ivory">{session.title}</h1>
            <span
              className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] uppercase border ${
                session.status === 'completed'
                  ? session.finalOutcome?.accepted
                    ? 'bg-emerald/15 text-emerald border-emerald/35'
                    : 'bg-crimson/15 text-crimson border-crimson/35'
                  : session.status === 'active'
                    ? 'bg-gold/15 text-gold border-gold/35'
                    : 'bg-amber/15 text-amber border-amber/35'
              }`}
            >
              {session.status === 'completed'
                ? session.finalOutcome?.accepted
                  ? 'Accepted'
                  : 'Declined'
                : session.status}
            </span>
          </div>
          <p className="text-xs font-mono text-slate mt-1">
            {session.id} · {product.name} × {session.quantity} · List {formatCurrency(product.listPrice)} · Effective Floor {formatCurrency(effective.effectiveMinPrice)} · Rounds {session.rounds.length}/{session.maxRounds}
          </p>
        </div>

        {(session.status === 'active' || session.status === 'paused') && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePauseToggle}
              className="px-3.5 py-2 rounded-xl border border-white/10 text-xs text-silver hover:text-ivory flex items-center gap-1.5"
            >
              {session.status === 'paused' ? <PlayCircle size={14} /> : <PauseCircle size={14} />}
              {session.status === 'paused' ? 'Resume' : 'Pause'}
            </button>

            <button
              type="button"
              onClick={() => setDeclineDialogOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-crimson/15 border border-crimson/35 text-xs text-crimson hover:bg-crimson/25 flex items-center gap-1.5"
            >
              <XCircle size={14} /> End Session (Decline)
            </button>

            {activeTokenAvailable && lastRound?.sellerQuote && (
              <button
                type="button"
                onClick={handleAcceptLatestQuote}
                className="px-4 py-2 rounded-xl bg-emerald text-obsidian font-semibold text-xs hover:opacity-90 flex items-center gap-1.5"
              >
                <CheckCircle2 size={14} /> Accept {formatCurrency(lastRound.sellerQuote)}/unit
              </button>
            )}
          </div>
        )}
      </div>

      {actionNotice && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            actionNotice.type === 'ok'
              ? 'bg-emerald/10 border-emerald/30 text-emerald'
              : 'bg-crimson/10 border-crimson/30 text-crimson'
          }`}
        >
          {actionNotice.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          {actionNotice.text}
        </div>
      )}

      {/* Final Outcome Card */}
      {session.finalOutcome && (
        <div
          className={`liquid-glass rounded-2xl p-6 border ${
            session.finalOutcome.accepted ? 'border-emerald/35' : 'border-crimson/35'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span
                className={`text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 ${
                  session.finalOutcome.accepted ? 'text-emerald' : 'text-crimson'
                }`}
              >
                {session.finalOutcome.accepted ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                Final Outcome · {session.finalOutcome.accepted ? 'Verified Deal Accepted' : 'Closed Without Deal'}
              </span>
              <p className="text-sm text-ivory mt-1">{session.finalOutcome.reason}</p>
            </div>
            {session.finalOutcome.accepted && session.finalOutcome.finalPrice != null && (
              <div className="text-left sm:text-right font-mono shrink-0">
                <div className="text-lg font-bold text-emerald">
                  {formatCurrency(session.finalOutcome.finalPrice)} / unit
                </div>
                <div className="text-xs text-silver">
                  Total deal value: {formatCurrency(session.finalOutcome.totalValue ?? 0)} · Gross margin:{' '}
                  {session.finalOutcome.marginRetained ?? 0}%
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Next Round Composer (when Active) */}
      {session.status === 'active' && (
        <form onSubmit={handleSubmitRound} className="liquid-glass rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-semibold text-base text-ivory">
                Submit Buyer Turn · Round {session.currentRound} of {session.maxRounds}
              </h2>
              <p className="text-xs text-slate">
                Probabilistic council deliberation advises non-binding targets; Decimal.js Pricing Kernel, Action Control Plane &amp; Independent Verifier deterministically authorize every released quote.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSimulateBuyerCounter}
                className="px-3 py-1.5 rounded-lg bg-teal/15 border border-teal/35 text-xs text-teal hover:bg-teal/25 flex items-center gap-1.5"
              >
                <Sparkles size={13} /> Simulate Buyer Counter
              </button>
              <button
                type="button"
                onClick={() => setReviseTermsOpen((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-silver hover:text-ivory flex items-center gap-1.5"
              >
                <Sliders size={13} /> {reviseTermsOpen ? 'Hide Qty Revision' : 'Revise Qty'}
              </button>
            </div>
          </div>

          {reviseTermsOpen && (
            <div className="p-3.5 rounded-xl bg-amber/10 border border-amber/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <strong className="text-amber">Revise Order Quantity:</strong> Changing quantity marks
                <code className="mx-1 font-mono">termsChanged=true</code> and invalidates prior active quote tokens before re-quoting.
              </div>
              <label className="flex items-center gap-2 shrink-0">
                <span className="text-silver">Units (max {effective.effectiveMaxFulfillableQuantity}):</span>
                <input
                  type="number"
                  min={1}
                  max={effective.effectiveMaxFulfillableQuantity}
                  value={revisedQty}
                  onChange={(e) => setRevisedQtyDraft(Number(e.target.value))}
                  className="w-24 px-2.5 py-1.5 rounded-lg bg-obsidian border border-white/15 font-mono text-ivory"
                />
              </label>
            </div>
          )}

          <div className="grid sm:grid-cols-12 gap-3 text-xs">
            <label className="sm:col-span-3 space-y-1">
              <span className="text-slate block">Buyer Offer ($ / unit)</span>
              <input
                type="number"
                step="0.01"
                value={buyerOfferInput}
                onChange={(e) => setBuyerOfferDraft(e.target.value)}
                placeholder="24000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 font-mono text-ivory focus:outline-none focus:border-gold/50"
              />
            </label>
            <label className="sm:col-span-9 space-y-1">
              <span className="text-slate block">Buyer Message (inspected by KAVACH)</span>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={buyerMessage}
                  onChange={(e) => setBuyerMessage(e.target.value)}
                  placeholder="Enter buyer message or injection payload..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-ivory focus:outline-none focus:border-gold/50"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-gold text-obsidian font-semibold text-xs hover:bg-gold-light flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Send size={13} /> Run Round {session.currentRound}
                </button>
              </div>
            </label>
          </div>
        </form>
      )}

      {/* Round History */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-base text-ivory">
            Round-by-Round Council & Gateway History
          </h2>
          <Link
            href={`/app/audit?session=${session.id}`}
            className="text-xs font-mono text-gold hover:underline flex items-center gap-1"
          >
            Inspect Audit Ledger <ExternalLink size={12} />
          </Link>
        </div>

        {session.rounds.length === 0 ? (
          <div className="liquid-glass rounded-2xl p-8 text-center text-xs text-slate">
            No rounds executed yet. Submit a buyer offer above to run the 7-agent verification cycle.
          </div>
        ) : (
          [...session.rounds].reverse().map((round: NegotiationRound) => {
            const isExpanded = expandedRound === round.roundNumber;
            const heldInjection =
              round.strategy === 'security_hold' ||
              round.recoveryEvents?.some((ev) => /quarantined|injection/i.test(ev));

            return (
              <div
                key={round.roundNumber}
                className="liquid-glass rounded-2xl border border-white/10 overflow-hidden"
              >
                <div className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-lg bg-gold/15 text-gold font-mono text-xs font-semibold">
                        Round {round.roundNumber}
                      </span>
                      <span className="text-xs font-mono text-silver">
                        Strategy: {round.strategy ?? 'hold'}
                      </span>
                      {round.termsChanged && (
                        <span className="px-2 py-0.5 rounded bg-amber/15 text-amber text-[10px] font-mono">
                          Terms Revised · Prior Tokens Invalidated
                        </span>
                      )}
                      {heldInjection && (
                        <span className="px-2 py-0.5 rounded bg-crimson/15 text-crimson text-[10px] font-mono inline-flex items-center gap-1">
                          <ShieldAlert size={11} /> KAVACH Quarantine
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate">
                      {formatTime(round.timestamp)}
                    </span>
                  </div>

                  {/* Advisory Suggestion vs Authorized Quote Side-by-Side */}
                  <div className="grid md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/[0.06] space-y-1">
                      <span className="text-[10px] font-mono text-slate uppercase block">
                        Inbound Buyer Offer
                      </span>
                      <div className="font-mono text-sm font-semibold text-ivory">
                        {formatCurrency(round.buyerOffer)} / unit
                      </div>
                      <p className="text-silver mt-1">{round.buyerMessage}</p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-obsidian/55 border border-white/[0.06] space-y-1">
                      <span className="text-[10px] font-mono text-slate uppercase block">
                        Advisory Council Target (Non-Binding)
                      </span>
                      <div className="font-mono text-sm font-semibold text-silver">
                        {round.suggestedPrice != null
                          ? `${formatCurrency(round.suggestedPrice)} / unit`
                          : 'Held by KAVACH'}
                      </div>
                      <p className="text-[11px] text-slate">
                        Proposal only — cannot settle without Gateway verification.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-obsidian/55 border border-gold/25 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono text-gold uppercase">
                          Authorized Gateway Quote
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                            round.authorizationStatus === 'authorized'
                              ? 'bg-emerald/15 text-emerald'
                              : 'bg-crimson/15 text-crimson'
                          }`}
                        >
                          {round.authorizationStatus}
                        </span>
                      </div>
                      <div className="font-mono text-sm font-semibold text-gold">
                        {round.sellerQuote != null ? `${formatCurrency(round.sellerQuote)} / unit` : 'Denied'}
                      </div>
                      {round.authorizationId && (
                        <div className="font-mono text-[10px] text-teal truncate">
                          Token: {round.authorizationId}
                        </div>
                      )}
                      {round.sellerMessage && <p className="text-silver mt-1">{round.sellerMessage}</p>}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedRoundDraft(isExpanded ? null : round.roundNumber)}
                    className="text-xs font-mono text-gold hover:underline flex items-center gap-1"
                  >
                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    {isExpanded
                      ? 'Hide Council Deliberation & Deterministic Checks'
                      : `Inspect ${round.agentRecommendations.length} Agent Signals & ${round.policyCheckResults?.length ?? 0} Policy Checks`}
                  </button>
                </div>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-white/[0.06] space-y-4 bg-obsidian/35">
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                      {round.agentRecommendations.map((rec) => (
                        <div
                          key={`${round.roundNumber}_${rec.agent}`}
                          className="p-3 rounded-xl bg-obsidian/60 border border-white/[0.06] space-y-1"
                        >
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span className="text-gold font-semibold">{rec.agent}</span>
                            <span className="text-slate">{Math.round(rec.confidence * 100)}%</span>
                          </div>
                          <div className="text-[11px] font-mono text-teal">{rec.action}</div>
                          <p className="text-silver leading-relaxed">{rec.reasoning}</p>
                        </div>
                      ))}
                    </div>

                    {round.policyCheckResults && round.policyCheckResults.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-[11px] font-mono text-slate uppercase flex items-center gap-1.5">
                          <ShieldCheck size={13} className="text-teal" /> Pricing Kernel & Verifier Checks
                        </h3>
                        <div className="grid sm:grid-cols-2 gap-2 text-xs">
                          {round.policyCheckResults.map((chk) => (
                            <div
                              key={chk.check}
                              className="px-3 py-2 rounded-lg bg-obsidian/60 border border-white/[0.05] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <span className="font-mono text-[11px] text-ivory">{chk.check}</span>
                                <p className="text-[11px] text-slate truncate">{chk.details}</p>
                              </div>
                              <span
                                className={`font-mono text-[10px] px-2 py-0.5 rounded shrink-0 ${
                                  chk.passed
                                    ? 'bg-emerald/15 text-emerald'
                                    : 'bg-crimson/15 text-crimson'
                                }`}
                              >
                                {chk.passed ? 'PASS' : 'FAIL'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Decline / End Session Confirmation <dialog> */}
      <dialog
        ref={declineDialogRef}
        closedby="any"
        onClose={() => {
          if (declineDialogRef.current) declineDialogRef.current.returnValue = '';
          setDeclineDialogOpen(false);
        }}
        className="w-[min(92vw,28rem)] m-auto rounded-2xl bg-[#0B141B] text-[#F2EFE8] border border-crimson/35 p-0 backdrop:bg-black/75 shadow-2xl"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-crimson shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display font-semibold text-base text-ivory">
                End Negotiation Without Accepting?
              </h2>
              <p className="text-xs text-silver mt-1.5 leading-relaxed">
                This will mark session <span className="font-mono">{session.id}</span> as Declined and immediately invalidate any open single-use quote tokens.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              autoFocus
              onClick={() => declineDialogRef.current?.close()}
              className="px-4 py-2 rounded-xl border border-white/15 text-xs text-silver hover:text-ivory hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDecline}
              className="px-4 py-2 rounded-xl bg-crimson text-white font-semibold text-xs hover:opacity-90"
            >
              Confirm End Session
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
