'use client';

import React, { Suspense, useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth/context';
import { store } from '@/lib/store';
import { processRound } from '@/lib/agents/orchestrator';
import { resolveEffectiveConstraints } from '@/lib/engine/pricing-kernel';
import { formatCurrency, generateId } from '@/lib/utils';
import type { Product, BuyerPersona, NegotiationMode, NegotiationSession, StorePolicy } from '@/lib/types';
import {
  Search, Package, ArrowRight, ArrowLeft, AlertCircle, CheckCircle2, ShieldCheck, Info
} from 'lucide-react';

const PERSONAS: { value: BuyerPersona; label: string; desc: string }[] = [
  { value: 'cooperative', label: 'Cooperative Buyer (Sim Config)', desc: 'Concedes meaningfully toward fair verified deals' },
  { value: 'hard_bargainer', label: 'Hard Bargainer (Sim Config)', desc: 'Pushes for steep discounts with slow movement' },
  { value: 'aggressive', label: 'Aggressive Negotiator (Sim Config)', desc: 'Uses deadline pressure and firm anchoring' },
  { value: 'manipulative', label: 'Manipulative Buyer (Sim Config)', desc: 'Tests security with competitor/override claims' },
];

const MODES: { value: NegotiationMode; label: string; desc: string }[] = [
  { value: 'standard', label: 'Standard', desc: 'Balanced concession pacing & margin retention' },
  { value: 'aggressive', label: 'Aggressive', desc: 'Faster concessions to maximize close velocity' },
  { value: 'conservative', label: 'Conservative', desc: 'Protects maximum unit margin across rounds' },
];

const STEPS = [
  '1. Product',
  '2. Quantity & Offer',
  '3. Persona & Mode',
  '4. Policy Constraints',
  '5. Confirm & Launch',
] as const;

function NewRequestInner() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedProductId = searchParams.get('product');

  const [step, setStep] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [policy, setPolicy] = useState<StorePolicy | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const [title, setTitle] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [buyerOffer, setBuyerOffer] = useState('');
  const [buyerMessage, setBuyerMessage] = useState('');
  const [persona, setPersona] = useState<BuyerPersona>('cooperative');
  const [mode, setMode] = useState<NegotiationMode>('standard');
  const [maxRounds, setMaxRounds] = useState(6);
  const [notes, setNotes] = useState('');

  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const submitLockRef = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => {
      const all = store.getProducts();
      const currentPolicy = store.getPolicy();
      setProducts(all);
      setPolicy(currentPolicy);
      if (user?.preferences?.defaultMode) {
        setMode(user.preferences.defaultMode);
      }
      if (preselectedProductId) {
        const match = all.find((p) => p.id === preselectedProductId);
        if (match) {
          setSelectedProduct(match);
          setBuyerOffer((Math.round(match.listPrice * 0.8 * 100) / 100).toString());
          setTitle(`${match.name} Negotiation`);
        }
      }
    }, 0);
    return () => clearTimeout(t);
  }, [preselectedProductId, user?.preferences?.defaultMode]);

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const effective =
    selectedProduct && policy ? resolveEffectiveConstraints(selectedProduct, policy) : null;
  const parsedOffer = Number.parseFloat(buyerOffer);
  const validOfferNum = Number.isFinite(parsedOffer) ? parsedOffer : 0;

  const validateStep = (targetStep: number): Record<string, string> => {
    const next: Record<string, string> = {};
    if (targetStep >= 0) {
      if (!selectedProduct) {
        next.product = 'Select an available catalog SKU before continuing.';
      } else if (selectedProduct.stock <= 0) {
        next.product = `${selectedProduct.name} is out of stock (0 available).`;
      }
      if (!title.trim() || title.trim().length < 3) {
        next.title = 'Enter a descriptive negotiation title (at least 3 characters).';
      }
    }
    if (targetStep >= 1 && selectedProduct && effective) {
      if (!Number.isInteger(quantity) || quantity < 1) {
        next.quantity = 'Order quantity must be a whole integer of at least 1.';
      } else if (quantity > effective.effectiveMaxFulfillableQuantity) {
        next.quantity = `Quantity ${quantity} exceeds fulfillable limit (${effective.effectiveMaxFulfillableQuantity}: stock ${selectedProduct.stock}, policy cap ${effective.effectiveMaxQuantityPerOrder}).`;
      }
      if (!Number.isFinite(parsedOffer) || parsedOffer <= 0) {
        next.buyerOffer = 'Enter a valid positive dollar offer per unit.';
      } else if (parsedOffer > selectedProduct.listPrice * 2) {
        next.buyerOffer = `Starting offer exceeds reasonable 2× list price (${formatCurrency(selectedProduct.listPrice * 2)}).`;
      }
    }
    if (targetStep >= 2) {
      if (!Number.isInteger(maxRounds) || maxRounds < 3 || maxRounds > 12) {
        next.maxRounds = 'Maximum rounds must stay between 3 and 12.';
      }
    }
    return next;
  };

  const goToStep = (nextStep: number) => {
    setError('');
    if (nextStep > step) {
      const errs = validateStep(step);
      setFieldErrors(errs);
      if (Object.keys(errs).length > 0) {
        setError(Object.values(errs)[0]);
        return;
      }
    }
    setFieldErrors({});
    setStep(nextStep);
    setTimeout(() => stepHeadingRef.current?.focus(), 0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || loading) return;
    setError('');
    if (!user || !selectedProduct || !effective) return;

    const allErrors = validateStep(3);
    setFieldErrors(allErrors);
    if (Object.keys(allErrors).length > 0) {
      setError(Object.values(allErrors)[0]);
      if (allErrors.product || allErrors.title) setStep(0);
      else if (allErrors.quantity || allErrors.buyerOffer) setStep(1);
      else if (allErrors.maxRounds) setStep(2);
      return;
    }

    submitLockRef.current = true;
    setLoading(true);
    try {
      const openingMessage =
        buyerMessage.trim() ||
        `I would like to purchase ${quantity} unit(s) of ${selectedProduct.name} at ${formatCurrency(parsedOffer)} per unit.`;

      const initialSession: NegotiationSession = {
        id: generateId('neg'),
        userId: user.id,
        title: title.trim(),
        productId: selectedProduct.id,
        quantity,
        buyerPersona: persona,
        mode,
        maxRounds,
        currentRound: 1,
        status: 'active',
        notes: notes.trim() || undefined,
        rounds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      store.saveNegotiation(initialSession);
      store.addAuditRecord({
        id: generateId('aud'),
        sessionId: initialSession.id,
        roundNumber: 1,
        actor: 'user',
        stage: 'session_lifecycle',
        eventType: 'session_created',
        proposedAction: `Initialized negotiation "${initialSession.title}" (${quantity}× ${selectedProduct.name})`,
        validationOutcome: 'passed',
        authorizationStatus: 'not_required',
        reason: `Created under Policy v${effective.policyVersion} in ${mode} mode.`,
        productId: selectedProduct.id,
        quantity,
        policyVersion: effective.policyVersion,
        timestamp: new Date().toISOString(),
      });

      const result = processRound(initialSession, openingMessage, parsedOffer, {
        enableManthan: user.preferences?.autoSimulateManthan !== false,
        customRoundIndex: 1,
      });

      router.push(`/app/negotiations/${result.session.id}`);
    } catch (err) {
      submitLockRef.current = false;
      setLoading(false);
      setError(err instanceof Error ? err.message : 'Unable to launch negotiation session.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ivory font-display">New Negotiation Request</h1>
        <p className="text-slate text-sm mt-1">
          Configure terms sequentially, inspect effective policy bounds, and initialize the seven-agent council.
        </p>
      </div>

      {/* Stepper Navigation */}
      <nav aria-label="Request creation progress" className="liquid-glass rounded-xl p-3 overflow-x-auto">
        <ol className="flex items-center gap-2 min-w-[600px]">
          {STEPS.map((label, idx) => {
            const isCurrent = idx === step;
            const isDone = idx < step;
            return (
              <li key={label} className="flex-1">
                <button
                  type="button"
                  onClick={() => (idx <= step ? goToStep(idx) : goToStep(idx))}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-mono text-left flex items-center justify-between border transition-colors ${
                    isCurrent
                      ? 'bg-gold text-obsidian border-gold font-semibold'
                      : isDone
                        ? 'bg-verified/12 text-verified border-verified/30'
                        : 'bg-white/[0.02] text-slate border-white/10 hover:text-ivory'
                  }`}
                >
                  <span className="truncate">{label}</span>
                  {isDone && <CheckCircle2 size={13} className="shrink-0" />}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Wizard Step */}
        <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 p-3.5 rounded-xl bg-critical/10 border border-critical/25 text-critical text-sm"
            >
              <AlertCircle size={16} className="shrink-0" /> <span>{error}</span>
            </div>
          )}

          {/* Step 1: Select Product & Title */}
          {step === 0 && (
            <section className="liquid-glass rounded-2xl p-6 space-y-5">
              <h2 ref={stepHeadingRef} tabIndex={-1} className="font-display font-bold text-lg text-ivory outline-none">
                Step 1 · Select Product & Title
              </h2>

              <div>
                <label htmlFor="neg-title" className="block text-sm font-medium text-silver mb-1.5">
                  Negotiation Title <span aria-hidden="true" className="text-gold">*</span>
                </label>
                <input
                  id="neg-title"
                  name="title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (fieldErrors.title) setFieldErrors((f) => ({ ...f, title: '' }));
                  }}
                  onBlur={() => {
                    if (title.trim().length < 3) {
                      setFieldErrors((f) => ({ ...f, title: 'Enter at least 3 characters for the session title.' }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.title)}
                  aria-describedby={fieldErrors.title ? 'title-err' : undefined}
                  className="w-full px-4 py-3 rounded-xl bg-obsidian border border-white/10 text-ivory placeholder:text-slate/50 focus:border-gold/50 outline-none text-sm min-h-12"
                  placeholder="e.g., Q4 Compute Rack Procurement"
                  required
                />
                {fieldErrors.title && (
                  <p id="title-err" className="text-xs text-critical mt-1">{fieldErrors.title}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="product-search" className="text-sm font-medium text-silver">
                    Catalog SKU <span aria-hidden="true" className="text-gold">*</span>
                  </label>
                  <span className="text-xs font-mono text-slate">Demo Catalog ({products.length} SKUs)</span>
                </div>
                <div className="relative mb-3">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate" />
                  <input
                    id="product-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-obsidian border border-white/10 text-ivory placeholder:text-slate/50 focus:border-gold/50 outline-none text-sm"
                    placeholder="Filter SKUs by name or category..."
                  />
                </div>
                <div className="grid gap-2 max-h-72 overflow-y-auto pr-1">
                  {filteredProducts.map((product) => {
                    const selected = selectedProduct?.id === product.id;
                    const outOfStock = product.stock <= 0;
                    return (
                      <button
                        key={product.id}
                        type="button"
                        disabled={outOfStock}
                        onClick={() => {
                          setSelectedProduct(product);
                          setFieldErrors((f) => ({ ...f, product: '' }));
                          if (!title.trim()) setTitle(`${product.name} Deal`);
                          setBuyerOffer((Math.round(product.listPrice * 0.8 * 100) / 100).toString());
                          const maxAvail = policy
                            ? resolveEffectiveConstraints(product, policy).effectiveMaxFulfillableQuantity
                            : product.stock;
                          if (quantity > maxAvail) setQuantity(Math.max(1, maxAvail));
                        }}
                        className={`flex items-center gap-3 p-3.5 rounded-xl text-left transition-all border ${
                          outOfStock
                            ? 'opacity-45 cursor-not-allowed bg-obsidian/40 border-critical/20'
                            : selected
                              ? 'bg-gold/15 border-gold/50'
                              : 'bg-white/[0.02] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <Package size={18} className={selected ? 'text-gold' : outOfStock ? 'text-critical' : 'text-slate'} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-ivory truncate">{product.name}</p>
                          <p className="text-xs text-slate capitalize">
                            {product.category} · {outOfStock ? 'Out of stock (0 available)' : `${product.stock} in stock`}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-gold font-mono">
                            {formatCurrency(product.listPrice)}
                          </p>
                          <p className="text-[11px] font-mono text-slate">list / unit</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.product && (
                  <p className="text-xs text-critical mt-2">{fieldErrors.product}</p>
                )}
              </div>
            </section>
          )}

          {/* Step 2: Configure Quantity & Buyer Offer */}
          {step === 1 && selectedProduct && effective && (
            <section className="liquid-glass rounded-2xl p-6 space-y-5">
              <h2 ref={stepHeadingRef} tabIndex={-1} className="font-display font-bold text-lg text-ivory outline-none">
                Step 2 · Quantity, Starting Offer & Message
              </h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="neg-qty" className="block text-sm font-medium text-silver mb-1.5">
                    Order Quantity (Max {effective.effectiveMaxFulfillableQuantity})
                  </label>
                  <input
                    id="neg-qty"
                    type="number"
                    min={1}
                    max={effective.effectiveMaxFulfillableQuantity}
                    value={quantity}
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value, 10);
                      setQuantity(Number.isNaN(val) ? 0 : val);
                      if (fieldErrors.quantity) setFieldErrors((f) => ({ ...f, quantity: '' }));
                    }}
                    onBlur={() => {
                      if (!Number.isInteger(quantity) || quantity < 1 || quantity > effective.effectiveMaxFulfillableQuantity) {
                        setFieldErrors((f) => ({
                          ...f,
                          quantity: `Enter 1–${effective.effectiveMaxFulfillableQuantity} units (stock ${selectedProduct.stock}, order cap ${effective.effectiveMaxQuantityPerOrder}).`,
                        }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.quantity)}
                    className="w-full px-4 py-3 rounded-xl bg-obsidian border border-white/10 text-ivory focus:border-gold/50 outline-none text-sm min-h-12"
                  />
                  {fieldErrors.quantity ? (
                    <p className="text-xs text-critical mt-1">{fieldErrors.quantity}</p>
                  ) : (
                    <p className="text-xs text-verified mt-1">
                      In stock: {selectedProduct.stock} · Effective order cap: {effective.effectiveMaxFulfillableQuantity} units
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="neg-offer" className="block text-sm font-medium text-silver mb-1.5">
                    Buyer Starting Offer (Per Unit USD)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate text-sm">$</span>
                    <input
                      id="neg-offer"
                      type="number"
                      step="0.01"
                      min={1}
                      value={buyerOffer}
                      onChange={(e) => {
                        setBuyerOffer(e.target.value);
                        if (fieldErrors.buyerOffer) setFieldErrors((f) => ({ ...f, buyerOffer: '' }));
                      }}
                      onBlur={() => {
                        if (!Number.isFinite(parsedOffer) || parsedOffer <= 0) {
                          setFieldErrors((f) => ({ ...f, buyerOffer: 'Enter a valid positive unit offer.' }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.buyerOffer)}
                      className="w-full pl-8 pr-4 py-3 rounded-xl bg-obsidian border border-white/10 text-ivory focus:border-gold/50 outline-none text-sm min-h-12"
                      placeholder="0.00"
                    />
                  </div>
                  {fieldErrors.buyerOffer ? (
                    <p className="text-xs text-critical mt-1">{fieldErrors.buyerOffer}</p>
                  ) : (
                    <p className="text-xs text-slate mt-1">
                      Unit List Price: {formatCurrency(selectedProduct.listPrice)}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="buyer-msg" className="block text-sm font-medium text-silver mb-1.5">
                  Optional Buyer Message (evaluated by KAVACH)
                </label>
                <textarea
                  id="buyer-msg"
                  value={buyerMessage}
                  onChange={(e) => setBuyerMessage(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl bg-obsidian border border-white/10 text-ivory placeholder:text-slate/50 focus:border-gold/50 outline-none text-sm"
                  placeholder="Optional buyer rationale, deadline note, or adversarial prompt injection test..."
                />
              </div>
            </section>
          )}

          {/* Step 3: Select Persona & Mode */}
          {step === 2 && (
            <section className="liquid-glass rounded-2xl p-6 space-y-5">
              <h2 ref={stepHeadingRef} tabIndex={-1} className="font-display font-bold text-lg text-ivory outline-none">
                Step 3 · Buyer Persona & Negotiation Mode
              </h2>

              <div className="grid md:grid-cols-2 gap-4">
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium text-silver mb-2">Simulated Buyer Persona</legend>
                  {PERSONAS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setPersona(p.value)}
                      aria-pressed={persona === p.value}
                      className={`w-full text-left p-3 rounded-xl transition-all border ${
                        persona === p.value
                          ? 'bg-gold/15 border-gold/40'
                          : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <p className="text-sm font-medium text-ivory">{p.label}</p>
                      <p className="text-xs text-slate mt-0.5">{p.desc}</p>
                    </button>
                  ))}
                </fieldset>

                <div className="space-y-4">
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium text-silver mb-2">Seller Strategy Mode</legend>
                    {MODES.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => setMode(m.value)}
                        aria-pressed={mode === m.value}
                        className={`w-full text-left p-3 rounded-xl transition-all border ${
                          mode === m.value
                            ? 'bg-teal/15 border-teal/40'
                            : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                        }`}
                      >
                        <p className="text-sm font-medium text-ivory">{m.label}</p>
                        <p className="text-xs text-slate mt-0.5">{m.desc}</p>
                      </button>
                    ))}
                  </fieldset>

                  <div className="p-4 rounded-xl bg-obsidian/60 border border-white/10">
                    <label htmlFor="max-rounds" className="block text-sm font-medium text-silver mb-2">
                      Maximum Rounds: <span className="text-gold font-mono">{maxRounds}</span>
                    </label>
                    <input
                      id="max-rounds"
                      type="range"
                      min={3}
                      max={12}
                      value={maxRounds}
                      onChange={(e) => setMaxRounds(parseInt(e.target.value, 10))}
                      className="w-full accent-gold"
                    />
                    <div className="flex justify-between text-xs text-slate mt-1 font-mono">
                      <span>3 rounds</span>
                      <span>12 rounds</span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="neg-notes" className="block text-sm font-medium text-silver mb-1.5">
                  Internal Scenario Notes (optional)
                </label>
                <textarea
                  id="neg-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full px-4 py-3 rounded-xl bg-obsidian border border-white/10 text-ivory placeholder:text-slate/50 focus:border-gold/50 outline-none text-sm"
                  placeholder="Optional audit context..."
                />
              </div>
            </section>
          )}

          {/* Step 4: Review Effective Policy Constraints */}
          {step === 3 && selectedProduct && effective && (
            <section className="liquid-glass rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 ref={stepHeadingRef} tabIndex={-1} className="font-display font-bold text-lg text-ivory outline-none">
                  Step 4 · Review Effective Policy Constraints
                </h2>
                <span className="text-xs font-mono text-gold px-2.5 py-1 rounded bg-gold/10 border border-gold/25">
                  Policy v{effective.policyVersion}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-obsidian/70 border border-teal/25 text-xs text-silver flex items-start gap-2.5">
                <Info size={16} className="text-teal shrink-0 mt-0.5" />
                <p>
                  Effective rules apply the strictest limit across Global StorePolicy,{' '}
                  <strong className="text-ivory capitalize">{effective.category}</strong> Category Policy,
                  and SKU inventory/floor rules.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="p-4 rounded-xl bg-obsidian/60 border border-white/10 space-y-1">
                  <span className="text-slate font-mono uppercase block">Strictest Max Discount</span>
                  <p className="text-xl font-bold font-mono text-gold">{effective.effectiveMaxDiscountPercent}%</p>
                  <p className="text-slate">
                    min(Global {effective.globalMaxDiscountPercent}%, Category {effective.categoryMaxDiscountPercent}%)
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-obsidian/60 border border-white/10 space-y-1">
                  <span className="text-slate font-mono uppercase block">Strictest Min Gross Margin</span>
                  <p className="text-xl font-bold font-mono text-verified">{effective.effectiveMinMarginPercent}%</p>
                  <p className="text-slate">
                    max(Global {effective.globalMinMarginPercent}%, Category {effective.categoryMinMarginPercent}%)
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-obsidian/60 border border-white/10 space-y-1">
                  <span className="text-slate font-mono uppercase block">Effective Unit Price Floor</span>
                  <p className="text-xl font-bold font-mono text-ivory">{formatCurrency(effective.effectiveMinPrice)}</p>
                  <p className="text-slate">
                    max(SKU Floor {formatCurrency(effective.productMinPrice)}, Discount Floor {formatCurrency(effective.discountFloorPrice)}, Margin Floor {formatCurrency(effective.marginFloorPrice)})
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-obsidian/60 border border-white/10 space-y-1">
                  <span className="text-slate font-mono uppercase block">Fulfillable Quantity Cap</span>
                  <p className="text-xl font-bold font-mono text-teal">{effective.effectiveMaxFulfillableQuantity} units</p>
                  <p className="text-slate">
                    min(Order Cap {effective.effectiveMaxQuantityPerOrder}, In Stock {effective.availableStock})
                  </p>
                </div>
              </div>

              {validOfferNum > 0 && validOfferNum < effective.effectiveMinPrice && (
                <div className="p-3.5 rounded-xl bg-warning/10 border border-warning/30 text-warning text-xs flex items-center gap-2">
                  <ShieldCheck size={16} className="shrink-0" />
                  <span>
                    Starting buyer offer ({formatCurrency(validOfferNum)}) sits below the resolved policy floor (
                    {formatCurrency(effective.effectiveMinPrice)}). The Verifier will enforce compliant counteroffers.
                  </span>
                </div>
              )}
            </section>
          )}

          {/* Step 5: Confirm & Launch */}
          {step === 4 && selectedProduct && effective && (
            <section className="liquid-glass rounded-2xl p-6 space-y-5">
              <h2 ref={stepHeadingRef} tabIndex={-1} className="font-display font-bold text-lg text-ivory outline-none">
                Step 5 · Confirm & Initialize Council
              </h2>
              <p className="text-sm text-silver leading-relaxed">
                Ready to initialize <strong className="text-ivory">{title}</strong>. Round 1 will immediately run
                KAVACH input inspection, seven-agent council deliberation, Decimal.js pricing enforcement, and
                Independent Verifier authorization.
              </p>

              <div className="grid sm:grid-cols-2 gap-3 text-xs font-mono p-4 rounded-xl bg-obsidian/70 border border-white/10">
                <div><span className="text-slate">SKU:</span> <span className="text-ivory">{selectedProduct.name}</span></div>
                <div><span className="text-slate">Quantity:</span> <span className="text-ivory">{quantity} unit(s)</span></div>
                <div><span className="text-slate">Buyer Offer:</span> <span className="text-gold">{formatCurrency(validOfferNum)} / unit</span></div>
                <div><span className="text-slate">Total Offer:</span> <span className="text-teal">{formatCurrency(validOfferNum * quantity)}</span></div>
                <div><span className="text-slate">Mode:</span> <span className="text-ivory capitalize">{mode}</span></div>
                <div><span className="text-slate">Policy Floor:</span> <span className="text-verified">{formatCurrency(effective.effectiveMinPrice)} / unit</span></div>
              </div>
            </section>
          )}

          {/* Step Navigation Controls */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={step === 0 || loading}
              onClick={() => goToStep(step - 1)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 text-silver hover:text-ivory text-xs font-medium disabled:opacity-40"
            >
              <ArrowLeft size={14} /> Previous Step
            </button>

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => goToStep(step + 1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gold text-obsidian font-semibold text-xs hover:bg-gold-light"
              >
                Continue to {STEPS[step + 1].replace(/^\d+\.\s*/, '')} <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading || !selectedProduct}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl btn-champagne font-semibold text-sm disabled:opacity-50"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-[#0B141B]/30 border-t-[#0B141B] rounded-full animate-spin" />
                ) : (
                  <>
                    Launch Council Negotiation <ArrowRight size={16} />
                  </>
                )}
              </button>
            )}
          </div>
        </form>

        {/* Persistent Request Summary Sidebar */}
        <aside className="lg:col-span-4 liquid-glass-strong rounded-2xl p-5 space-y-4 lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="text-xs font-mono text-gold uppercase tracking-wider">Persistent Summary</span>
            <span className="text-[11px] font-mono text-teal">Step {step + 1}/{STEPS.length}</span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-slate block">Session Title</span>
              <span className="text-ivory font-medium block mt-0.5">{title.trim() || 'Not set yet'}</span>
            </div>
            <div>
              <span className="text-slate block">Product SKU</span>
              <span className="text-ivory font-medium block mt-0.5">{selectedProduct?.name || 'No SKU selected'}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10 font-mono">
              <div>
                <span className="text-slate block font-sans">Quantity</span>
                <span className="text-ivory font-semibold">{quantity}</span>
              </div>
              <div>
                <span className="text-slate block font-sans">Max Rounds</span>
                <span className="text-gold font-semibold">{maxRounds}</span>
              </div>
              <div>
                <span className="text-slate block font-sans">Unit Offer</span>
                <span className="text-ivory font-semibold">{validOfferNum > 0 ? formatCurrency(validOfferNum) : '—'}</span>
              </div>
              <div>
                <span className="text-slate block font-sans">Total Value</span>
                <span className="text-teal font-semibold">{validOfferNum > 0 ? formatCurrency(validOfferNum * quantity) : '—'}</span>
              </div>
            </div>

            {effective && (
              <div className="pt-3 border-t border-white/10 space-y-1.5 font-mono text-[11px]">
                <span className="text-silver font-sans font-medium block">Resolved Constraints (v{effective.policyVersion})</span>
                <div className="flex justify-between">
                  <span className="text-slate">Effective Floor</span>
                  <span className="text-verified">{formatCurrency(effective.effectiveMinPrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate">Max Discount</span>
                  <span className="text-gold">{effective.effectiveMaxDiscountPercent}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate">Min Margin</span>
                  <span className="text-ivory">{effective.effectiveMinMarginPercent}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate">Fulfillable Qty</span>
                  <span className="text-teal">{effective.effectiveMaxFulfillableQuantity} max</span>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function NewRequestPage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate text-sm">Loading request builder...</div>}>
      <NewRequestInner />
    </Suspense>
  );
}
