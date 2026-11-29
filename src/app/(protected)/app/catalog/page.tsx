'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Search,
  Package,
  ArrowRight,
  Tag,
  Layers,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { store } from '@/lib/store';
import { calculateMargin, resolveEffectiveConstraints } from '@/lib/engine/pricing-kernel';
import { formatCurrency } from '@/lib/utils';

const CATEGORIES = ['all', 'servers', 'hardware', 'software', 'services'] as const;

export default function CatalogPage() {
  const products = useMemo(() => store.getProducts(), []);
  const policy = useMemo(() => store.getPolicy(), []);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (stockFilter === 'in_stock' && p.stock <= 0) return false;
      if (stockFilter === 'out_of_stock' && p.stock > 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [products, category, stockFilter, search]);

  const inStockCount = products.filter((p) => p.stock > 0).length;
  const outOfStockCount = products.length - inStockCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-mono text-gold uppercase tracking-widest">
            Verified Commercial SKUs
          </span>
          <h1 className="font-serif text-3xl text-ivory mt-1">Product Catalog</h1>
          <p className="text-sm text-slate mt-1">
            {products.length} enterprise SKUs ({inStockCount} in stock, {outOfStockCount} out of stock) governed by Policy v{policy.version}.
          </p>
        </div>
        <Link
          href="/app/policies"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-xs text-silver hover:text-ivory hover:bg-white/5 transition-colors self-start"
        >
          <ShieldCheck size={14} className="text-gold" />
          Inspect Policy v{policy.version} Rules
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKUs, capabilities, or tags..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-ivory placeholder:text-slate focus:outline-none focus:border-gold/50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                category === cat
                  ? 'bg-gold text-obsidian font-semibold'
                  : 'bg-white/[0.04] text-silver hover:text-ivory border border-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
          <select
            aria-label="Filter inventory availability"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as 'all' | 'in_stock' | 'out_of_stock')}
            className="px-3 py-1.5 rounded-lg text-xs bg-white/[0.04] text-silver border border-white/10 focus:outline-none focus:border-gold/50"
          >
            <option value="all">All Stock States</option>
            <option value="in_stock">In Stock Only</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-10 text-center">
          <Package size={24} className="text-slate mx-auto mb-3" />
          <p className="text-sm text-ivory font-medium">No matching catalog SKUs found.</p>
          <p className="text-xs text-slate mt-1">Try clearing the search query or inventory filter.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((product) => {
            const effective = resolveEffectiveConstraints(product, policy, false);
            const floorMargin = calculateMargin(product, effective.effectiveMinPrice);
            const listMargin = calculateMargin(product, product.listPrice);
            const isExpanded = selectedId === product.id;
            const outOfStock = product.stock <= 0;

            return (
              <motion.article
                key={product.id}
                layout
                className="liquid-glass rounded-2xl overflow-hidden flex flex-col justify-between border border-white/10"
              >
                <div>
                  {/* Distinct SVG technical schematic */}
                  <div className="relative h-44 bg-obsidian/70 border-b border-white/[0.06] overflow-hidden">
                    {product.imageUrl ? (
                      <Image
                        src={product.imageUrl}
                        alt={`${product.name} architectural diagram`}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate">
                        <Package size={32} />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-obsidian/85 border border-white/10 text-[10px] font-mono uppercase text-gold">
                        {product.category}
                      </span>
                      {product.bundleEligible && (
                        <span className="px-2 py-0.5 rounded-full bg-teal/20 border border-teal/35 text-[10px] font-mono text-teal flex items-center gap-1">
                          <Layers size={10} /> Bundle
                        </span>
                      )}
                    </div>
                    <span
                      className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium border ${
                        outOfStock
                          ? 'bg-crimson/20 border-crimson/40 text-crimson'
                          : product.stock <= 5
                            ? 'bg-amber/20 border-amber/40 text-amber'
                            : 'bg-emerald/20 border-emerald/40 text-emerald'
                      }`}
                    >
                      {outOfStock ? 'Out of Stock (0)' : `${product.stock} units`}
                    </span>
                  </div>

                  {/* Body */}
                  <div className="p-5 space-y-4">
                    <div>
                      <h2 className="font-display font-semibold text-base text-ivory leading-snug">
                        {product.name}
                      </h2>
                      <p className="text-xs text-slate mt-1.5 line-clamp-2">{product.description}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.06]">
                      <div className="p-2.5 rounded-xl bg-white/[0.03]">
                        <span className="text-[10px] font-mono text-slate uppercase block">
                          List Price
                        </span>
                        <span className="font-mono text-sm font-semibold text-ivory">
                          {formatCurrency(product.listPrice)}
                        </span>
                        <span className="block text-[10px] text-slate font-mono">
                          {listMargin.toFixed(1)}% list margin
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/[0.03]">
                        <span className="text-[10px] font-mono text-slate uppercase block">
                          Effective Floor
                        </span>
                        <span className="font-mono text-sm font-semibold text-gold">
                          {formatCurrency(effective.effectiveMinPrice)}
                        </span>
                        <span className="block text-[10px] text-emerald font-mono">
                          {floorMargin.toFixed(1)}% min margin
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono text-silver/80 bg-obsidian/40 px-3 py-2 rounded-lg border border-white/[0.05]">
                      <span>Max Discount: {effective.effectiveMaxDiscountPercent}%</span>
                      <span>Qty Cap: {effective.effectiveMaxFulfillableQuantity}</span>
                    </div>

                    {isExpanded && (
                      <div className="pt-3 border-t border-white/[0.06] space-y-2.5 text-xs">
                        <div className="text-[11px] text-silver space-y-1 font-mono bg-white/[0.02] p-2.5 rounded-lg">
                          <div className="flex justify-between">
                            <span className="text-slate">SKU Catalog Floor:</span>
                            <span>{formatCurrency(product.minPrice)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate">Discount Cap Floor:</span>
                            <span>{formatCurrency(effective.discountFloorPrice)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate">Margin Guardrail Floor:</span>
                            <span>{formatCurrency(effective.marginFloorPrice)}</span>
                          </div>
                          <div className="flex justify-between text-gold pt-1 border-t border-white/[0.06]">
                            <span>Strictest Resolved Floor:</span>
                            <span>{formatCurrency(effective.effectiveMinPrice)}</span>
                          </div>
                        </div>

                        {product.specs && product.specs.length > 0 && (
                          <div>
                            <span className="text-slate block mb-1">Technical Specs</span>
                            <ul className="grid grid-cols-2 gap-1 text-[11px] text-silver/85 font-mono">
                              {product.specs.map((s) => (
                                <li key={s}>• {s}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {product.tags.map((tag) => (
                            <span
                              key={tag}
                              className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-slate flex items-center gap-1 font-mono"
                            >
                              <Tag size={10} /> {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedId(isExpanded ? null : product.id)}
                    className="flex-1 py-2 rounded-lg border border-white/10 text-xs text-silver hover:text-ivory hover:bg-white/5 transition-colors"
                  >
                    {isExpanded ? 'Hide Details' : 'Inspect Rules'}
                  </button>
                  {outOfStock ? (
                    <span
                      title="Cannot open negotiation on out-of-stock SKU"
                      className="flex-1 py-2 rounded-lg bg-white/5 text-slate text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed border border-white/5"
                    >
                      <AlertTriangle size={13} className="text-crimson" /> Unavailable
                    </span>
                  ) : (
                    <Link
                      href={`/app/requests/new?product=${product.id}`}
                      className="flex-1 py-2 rounded-lg bg-gold/15 text-gold hover:bg-gold/25 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      Negotiate <ArrowRight size={13} />
                    </Link>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
