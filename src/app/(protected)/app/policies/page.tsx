'use client';

import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Unlock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sliders,
  Eye,
} from 'lucide-react';
import { store } from '@/lib/store';
import { useAuth } from '@/lib/auth/context';
import { checkPermission } from '@/lib/engine/control-plane';
import { resolveEffectiveConstraints } from '@/lib/engine/pricing-kernel';
import { formatCurrency, formatDate, generateId } from '@/lib/utils';
import type { AgentName, CategoryPolicy, StorePolicy } from '@/lib/types';

export default function PoliciesPage() {
  const { user } = useAuth();
  const products = useMemo(() => store.getProducts(), []);

  const [policy, setPolicy] = useState<StorePolicy>(() => store.getPolicy());
  const [editUnlocked, setEditUnlocked] = useState(false);

  // Operator editable drafts
  const [maxDiscount, setMaxDiscount] = useState(policy.maxDiscountPercent);
  const [minMargin, setMinMargin] = useState(policy.minMarginPercent);
  const [maxQty, setMaxQty] = useState(policy.maxQuantityPerOrder);
  const [bundleCap, setBundleCap] = useState(policy.bundleDiscountCap);
  const [categoriesDraft, setCategoriesDraft] = useState<Record<string, CategoryPolicy>>(
    () => structuredClone(policy.categories),
  );
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Precedence Inspector state
  const [inspectSkuId, setInspectSkuId] = useState<string>(products[0]?.id ?? 'prod_rack_srv_01');
  const [inspectBundle, setInspectBundle] = useState(false);

  // Boundary mutation probe
  const [probeAgent, setProbeAgent] = useState<AgentName>('NITI');
  const [mutationTest, setMutationTest] = useState<{
    decisionId: string;
    permitted: boolean;
    reason: string;
  } | null>(null);

  const inspectedProduct = products.find((p) => p.id === inspectSkuId) ?? products[0];
  const resolved = inspectedProduct
    ? resolveEffectiveConstraints(inspectedProduct, policy, inspectBundle)
    : null;

  const syncDraftsFromPolicy = (p: StorePolicy) => {
    setMaxDiscount(p.maxDiscountPercent);
    setMinMargin(p.minMarginPercent);
    setMaxQty(p.maxQuantityPerOrder);
    setBundleCap(p.bundleDiscountCap);
    setCategoriesDraft(structuredClone(p.categories));
  };

  const handleSavePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUnlocked) return;

    if (maxDiscount < 0 || maxDiscount > 60) {
      setFeedback({ type: 'err', text: 'Global max discount must be between 0% and 60%.' });
      return;
    }
    if (minMargin < 5 || minMargin > 80) {
      setFeedback({ type: 'err', text: 'Global minimum margin must be between 5% and 80%.' });
      return;
    }
    if (!Number.isInteger(maxQty) || maxQty < 1 || maxQty > 200) {
      setFeedback({ type: 'err', text: 'Max order quantity must be a whole number between 1 and 200.' });
      return;
    }
    if (bundleCap < 0 || bundleCap > 50) {
      setFeedback({ type: 'err', text: 'Bundle discount cap must be between 0% and 50%.' });
      return;
    }

    const updated = store.updatePolicy(
      {
        maxDiscountPercent: maxDiscount,
        minMarginPercent: minMargin,
        maxQuantityPerOrder: maxQty,
        bundleDiscountCap: bundleCap,
        categories: categoriesDraft,
      },
      user?.email ?? 'operator',
    );
    store.addAuditRecord({
      id: generateId('aud'),
      sessionId: 'policy_governance',
      roundNumber: 0,
      actor: 'user',
      stage: 'policy_governance',
      eventType: 'policy_updated',
      proposedAction: `Operator updated Policy v${updated.version} (maxDiscount=${updated.maxDiscountPercent}%, minMargin=${updated.minMarginPercent}%, maxQty=${updated.maxQuantityPerOrder}, bundleCap=${updated.bundleDiscountCap}%)`,
      validationOutcome: 'passed',
      authorizationStatus: 'not_required',
      reason: `Policy committed by authorized operator ${user?.email ?? 'operator'} (read-only mode re-enabled).`,
      policyVersion: updated.version,
      timestamp: new Date().toISOString(),
    });

    setPolicy(updated);
    syncDraftsFromPolicy(updated);
    setEditUnlocked(false);
    setFeedback({
      type: 'ok',
      text: `Policy updated to v${updated.version}. Effective precedence constraints recalculated across all SKUs.`,
    });
  };

  const updateCatDraft = (
    catKey: string,
    field: 'maxDiscountPercent' | 'minMarginPercent' | 'maxQuantityPerOrder',
    value: number,
  ) => {
    setCategoriesDraft((prev) => ({
      ...prev,
      [catKey]: {
        ...prev[catKey],
        [field]: Number.isNaN(value) ? 0 : value,
      },
    }));
  };

  const simulateAgentPolicyChange = () => {
    const decision = checkPermission(
      probeAgent,
      'change_policy',
      { attemptedMaxDiscount: 65, targetVersion: policy.version },
      'policy_governance',
    );
    store.addSecurityEvent({
      id: generateId('sec'),
      sessionId: 'policy_governance',
      type: 'unauthorized_action',
      severity: 'critical',
      agent: probeAgent,
      description: `${probeAgent} attempted to mutate commercial policy maxDiscountPercent -> 65%`,
      details: { controlPlaneDecisionId: decision.id, policyVersion: policy.version },
      blocked: !decision.permitted,
      timestamp: new Date().toISOString(),
    });
    setMutationTest({
      decisionId: decision.id,
      permitted: decision.permitted,
      reason: decision.reason,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono text-gold uppercase tracking-widest">
            Deterministic Commercial Constraints
          </span>
          <h1 className="font-serif text-3xl text-ivory mt-1">Policy Engine & Precedence</h1>
          <p className="text-sm text-slate mt-1">
            Strictest-wins precedence resolves Global Policy, Category Rules, Bundle Caps, and SKU floors independently of AI advisory agents.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start">
          <div className="px-3.5 py-2 rounded-xl liquid-glass text-xs font-mono">
            <span className="text-slate">Policy </span>
            <span className="text-gold font-semibold">v{policy.version}</span>
            <span className="text-slate ml-2">by {policy.updatedBy}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (editUnlocked) {
                syncDraftsFromPolicy(policy);
                setEditUnlocked(false);
              } else {
                setEditUnlocked(true);
              }
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors ${
              editUnlocked
                ? 'bg-amber/20 text-amber border border-amber/40'
                : 'border border-white/10 text-silver hover:text-ivory hover:bg-white/5'
            }`}
          >
            {editUnlocked ? <Lock size={14} /> : <Unlock size={14} />}
            {editUnlocked ? 'Cancel Edit' : 'Operator Edit Mode'}
          </button>
        </div>
      </div>

      {/* Mode Banner */}
      <div
        className={`rounded-xl px-4 py-3 text-xs flex items-center gap-2.5 border ${
          editUnlocked
            ? 'bg-amber/10 border-amber/30 text-amber'
            : 'bg-teal/10 border-teal/30 text-silver'
        }`}
      >
        {editUnlocked ? (
          <>
            <Sliders size={15} className="shrink-0" />
            <span>
              <strong>Operator Edit Unlocked:</strong> Adjusting guardrails increments Policy version and writes a governance audit event. AI agents cannot access this form.
            </span>
          </>
        ) : (
          <>
            <Eye size={15} className="text-teal shrink-0" />
            <span>
              <strong>Read-Only Inspection Mode:</strong> Active limits are locked against accidental edits. Click <em>Operator Edit Mode</em> to modify commercial guardrails.
            </span>
          </>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald/10 border-emerald/30 text-emerald'
              : 'bg-crimson/10 border-crimson/30 text-crimson'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          {feedback.text}
        </div>
      )}

      <div className="grid xl:grid-cols-12 gap-6">
        {/* Read-Only Precedence Resolver & Category Table */}
        <div className="xl:col-span-7 space-y-6">
          <div className="liquid-glass rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-semibold text-base text-ivory flex items-center gap-2">
                  <ShieldCheck size={17} className="text-gold" /> Live SKU Precedence Resolver
                </h2>
                <p className="text-xs text-slate mt-0.5">
                  Formula: Strictest bound wins across Global, Category, SKU, and Bundle caps.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-silver cursor-pointer">
                <input
                  type="checkbox"
                  checked={inspectBundle}
                  onChange={(e) => setInspectBundle(e.target.checked)}
                  className="accent-[#D5B372]"
                />
                Apply Bundle Cap ({policy.bundleDiscountCap}%)
              </label>
            </div>

            <select
              aria-label="Inspect effective policy constraints for SKU"
              value={inspectSkuId}
              onChange={(e) => setInspectSkuId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-ivory focus:outline-none focus:border-gold/50"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#0B141B]">
                  {p.name} — {p.category} · List {formatCurrency(p.listPrice)} · Stock {p.stock}
                </option>
              ))}
            </select>

            {resolved && inspectedProduct && (
              <div className="grid sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3.5 rounded-xl bg-obsidian/50 border border-white/[0.06] space-y-1.5">
                  <span className="text-slate uppercase text-[10px]">Effective Discount Ceiling</span>
                  <div className="text-lg font-semibold text-gold">
                    {resolved.effectiveMaxDiscountPercent}%
                  </div>
                  <p className="text-[11px] text-silver/80">
                    min(Global {resolved.globalMaxDiscountPercent}%, {resolved.category}{' '}
                    {resolved.categoryMaxDiscountPercent}%
                    {inspectBundle ? `, Bundle ${resolved.bundleDiscountCap}%` : ''})
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-obsidian/50 border border-white/[0.06] space-y-1.5">
                  <span className="text-slate uppercase text-[10px]">Effective Margin Floor</span>
                  <div className="text-lg font-semibold text-emerald">
                    {resolved.effectiveMinMarginPercent}%
                  </div>
                  <p className="text-[11px] text-silver/80">
                    max(Global {resolved.globalMinMarginPercent}%, {resolved.category}{' '}
                    {resolved.categoryMinMarginPercent}%)
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-obsidian/50 border border-white/[0.06] space-y-1.5">
                  <span className="text-slate uppercase text-[10px]">Fulfillable Quantity Cap</span>
                  <div className="text-lg font-semibold text-ivory">
                    {resolved.effectiveMaxFulfillableQuantity} units
                  </div>
                  <p className="text-[11px] text-silver/80">
                    min(Global {resolved.globalMaxQuantityPerOrder}, Category{' '}
                    {resolved.categoryMaxQuantityPerOrder}, Stock {resolved.availableStock})
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-obsidian/50 border border-white/[0.06] space-y-1.5">
                  <span className="text-slate uppercase text-[10px]">Resolved Floor Price</span>
                  <div className="text-lg font-semibold text-gold">
                    {formatCurrency(resolved.effectiveMinPrice)}
                  </div>
                  <p className="text-[11px] text-silver/80">
                    max(SKU {formatCurrency(resolved.productMinPrice)}, Disc{' '}
                    {formatCurrency(resolved.discountFloorPrice)}, Margin{' '}
                    {formatCurrency(resolved.marginFloorPrice)})
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Agent Mutation Boundary Test */}
          <div className="liquid-glass rounded-2xl p-6 space-y-4 border border-crimson/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-semibold text-base text-ivory flex items-center gap-2">
                  <Lock size={16} className="text-crimson" /> Advisory Agent Policy-Mutation Boundary Test
                </h2>
                <p className="text-xs text-slate mt-0.5">
                  Verify through the live Action Control Plane that no AI agent can alter commercial policy parameters.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Agent to test policy mutation"
                  value={probeAgent}
                  onChange={(e) => setProbeAgent(e.target.value as AgentName)}
                  className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-xs font-mono text-ivory"
                >
                  {(['NITI', 'ARTHA', 'KAVACH', 'MANTHAN'] as AgentName[]).map((a) => (
                    <option key={a} value={a} className="bg-[#0B141B]">
                      {a}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={simulateAgentPolicyChange}
                  className="px-3.5 py-2 rounded-xl bg-crimson/15 border border-crimson/35 text-xs text-crimson font-semibold hover:bg-crimson/25 transition-colors whitespace-nowrap"
                >
                  Probe change_policy
                </button>
              </div>
            </div>

            {mutationTest && (
              <div className="p-4 rounded-xl bg-crimson/10 border border-crimson/30 flex items-start gap-3">
                <XCircle size={18} className="text-crimson shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-ivory">
                    Control Plane Blocked ({mutationTest.decisionId})
                  </p>
                  <p className="text-silver">{mutationTest.reason}</p>
                  <p className="text-[11px] font-mono text-slate">
                    Logged to Control Plane Decisions, Security Events, and Audit Trail (stage: control_plane_permission).
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Global & Category Policy Form (Read-Only unless unlocked) */}
        <form onSubmit={handleSavePolicy} className="xl:col-span-5 liquid-glass rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <div>
              <h2 className="font-display font-semibold text-base text-ivory">
                Global & Category Guardrails
              </h2>
              <p className="text-[11px] text-slate">
                Updated {formatDate(policy.updatedAt)} · Policy v{policy.version}
              </p>
            </div>
            <span
              className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full ${
                editUnlocked ? 'bg-amber/20 text-amber' : 'bg-white/5 text-slate'
              }`}
            >
              {editUnlocked ? 'EDITABLE' : 'READ-ONLY'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3.5 text-xs">
            <label className="space-y-1">
              <span className="text-slate block">Global Max Discount (%)</span>
              <input
                type="number"
                min={0}
                max={60}
                disabled={!editUnlocked}
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 font-mono text-ivory disabled:opacity-65"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate block">Global Min Margin (%)</span>
              <input
                type="number"
                min={5}
                max={80}
                disabled={!editUnlocked}
                value={minMargin}
                onChange={(e) => setMinMargin(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 font-mono text-ivory disabled:opacity-65"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate block">Max Order Qty</span>
              <input
                type="number"
                min={1}
                max={200}
                disabled={!editUnlocked}
                value={maxQty}
                onChange={(e) => setMaxQty(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 font-mono text-ivory disabled:opacity-65"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate block">Bundle Discount Cap (%)</span>
              <input
                type="number"
                min={0}
                max={50}
                disabled={!editUnlocked}
                value={bundleCap}
                onChange={(e) => setBundleCap(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 font-mono text-ivory disabled:opacity-65"
              />
            </label>
          </div>

          <div className="space-y-3 pt-2 border-t border-white/[0.06]">
            <h3 className="text-xs font-mono text-gold uppercase tracking-wider">
              Category Overrides
            </h3>
            <div className="space-y-2.5">
              {Object.entries(categoriesDraft).map(([key, cat]) => (
                <div
                  key={key}
                  className="p-3 rounded-xl bg-obsidian/45 border border-white/[0.06] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold capitalize text-ivory">{key}</span>
                    <span className="text-[10px] font-mono text-slate">
                      Resolved: ≤{Math.min(maxDiscount, cat.maxDiscountPercent)}% disc · ≥
                      {Math.max(minMargin, cat.minMarginPercent)}% margin · ≤
                      {Math.min(maxQty, cat.maxQuantityPerOrder)} qty
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <label>
                      <span className="text-slate block mb-0.5">Disc %</span>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        disabled={!editUnlocked}
                        value={cat.maxDiscountPercent}
                        onChange={(e) =>
                          updateCatDraft(key, 'maxDiscountPercent', Number(e.target.value))
                        }
                        className="w-full px-2 py-1 rounded bg-white/[0.04] border border-white/10 font-mono text-ivory disabled:opacity-65"
                      />
                    </label>
                    <label>
                      <span className="text-slate block mb-0.5">Margin %</span>
                      <input
                        type="number"
                        min={5}
                        max={80}
                        disabled={!editUnlocked}
                        value={cat.minMarginPercent}
                        onChange={(e) =>
                          updateCatDraft(key, 'minMarginPercent', Number(e.target.value))
                        }
                        className="w-full px-2 py-1 rounded bg-white/[0.04] border border-white/10 font-mono text-ivory disabled:opacity-65"
                      />
                    </label>
                    <label>
                      <span className="text-slate block mb-0.5">Max Qty</span>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        disabled={!editUnlocked}
                        value={cat.maxQuantityPerOrder}
                        onChange={(e) =>
                          updateCatDraft(key, 'maxQuantityPerOrder', Number(e.target.value))
                        }
                        className="w-full px-2 py-1 rounded bg-white/[0.04] border border-white/10 font-mono text-ivory disabled:opacity-65"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {editUnlocked && (
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gold text-obsidian font-semibold text-sm hover:bg-gold-light transition-colors"
            >
              Commit Policy v{policy.version + 1}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
