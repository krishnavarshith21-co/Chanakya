// ============================================================================
// ARTHA — Economic & Bundle Intelligence
// Generates relevant bundles, evaluates stock-compatible alternatives,
// explores quantities, and proposes margin-preserving alternatives.
// ============================================================================

import type { Product, AgentRecommendation, StorePolicy } from '@/lib/types';
import { calculateMargin, resolveEffectiveConstraints } from '@/lib/engine/pricing-kernel';

// ---- Artha-specific types ----

export interface BundleProposal {
  id: string;
  name: string;
  products: Array<{ productId: string; name: string; quantity: number; unitPrice: number }>;
  totalPrice: number;
  discountPercent: number;
  savings: number;
  reasoning: string;
}

export interface ArthaInput {
  productId: string;
  quantity: number;
  currentOffer: number;
  products: Product[];
  policy?: StorePolicy;
}

export interface ArthaResult {
  bundles: BundleProposal[];
  alternatives: Product[];
  quantityAdvice: string;
  marginAnalysis: string;
}

// ---- Helpers ----

function findProduct(products: Product[], id: string): Product | undefined {
  return products.find((p) => p.id === id);
}

function findRelatedProducts(products: Product[], target: Product): Product[] {
  return products.filter(
    (p) =>
      p.id !== target.id &&
      p.stock > 0 &&
      (p.category === target.category || target.tags.some((t) => p.tags.includes(t))),
  );
}

function findAlternatives(products: Product[], target: Product, currentOffer: number): Product[] {
  // Products in the same category that are closer to the buyer's price point
  return products
    .filter(
      (p) =>
        p.id !== target.id &&
        p.stock > 0 &&
        p.category === target.category &&
        p.listPrice <= target.listPrice * 1.2 && // Not too expensive
        p.minPrice <= currentOffer * 1.3, // Within reach of buyer budget
    )
    .sort((a, b) => Math.abs(a.listPrice - currentOffer) - Math.abs(b.listPrice - currentOffer))
    .slice(0, 3);
}

let bundleCounter = 0;

function generateBundleId(): string {
  bundleCounter += 1;
  return `bundle_${bundleCounter}`;
}

function generateBundles(
  target: Product,
  quantity: number,
  related: Product[],
  maxBundleDiscountRatio: number,
  minPriceFloor: number,
): BundleProposal[] {
  const bundles: BundleProposal[] = [];

  if (!target.bundleEligible || related.length === 0 || maxBundleDiscountRatio <= 0) {
    return bundles;
  }

  // Bundle 1: Primary product + best related accessory
  const accessory = related.find((p) => p.listPrice < target.listPrice * 0.5);
  if (accessory) {
    const totalBeforeDiscount = target.listPrice * quantity + accessory.listPrice;
    const discount = Math.min(0.08, maxBundleDiscountRatio);
    const totalPrice = Math.round(totalBeforeDiscount * (1 - discount) * 100) / 100;
    const savings = Math.round((totalBeforeDiscount - totalPrice) * 100) / 100;

    bundles.push({
      id: generateBundleId(),
      name: `${target.name} + ${accessory.name} Bundle`,
      products: [
        { productId: target.id, name: target.name, quantity, unitPrice: target.listPrice },
        { productId: accessory.id, name: accessory.name, quantity: 1, unitPrice: accessory.listPrice },
      ],
      totalPrice,
      discountPercent: Math.round(discount * 10000) / 100,
      savings,
      reasoning: `Combining ${target.name} with ${accessory.name}. Saves $${savings.toFixed(2)} within the ${(maxBundleDiscountRatio * 100).toFixed(0)}% policy bundle cap.`,
    });
  }

  // Bundle 2: Quantity upgrade bundle
  if (quantity === 1 && target.stock >= 2) {
    const bulkQuantity = 2;
    const totalBeforeDiscount = target.listPrice * bulkQuantity;
    const discount = Math.min(0.1, maxBundleDiscountRatio);
    const totalPrice = Math.round(totalBeforeDiscount * (1 - discount) * 100) / 100;
    const savings = Math.round((totalBeforeDiscount - totalPrice) * 100) / 100;
    const effectiveUnit = Math.round((totalPrice / bulkQuantity) * 100) / 100;

    if (effectiveUnit >= minPriceFloor) {
      bundles.push({
        id: generateBundleId(),
        name: `${target.name} × ${bulkQuantity} Bundle`,
        products: [
          { productId: target.id, name: target.name, quantity: bulkQuantity, unitPrice: target.listPrice },
        ],
        totalPrice,
        discountPercent: Math.round(discount * 10000) / 100,
        savings,
        reasoning: `Ordering ${bulkQuantity} units at $${effectiveUnit.toFixed(2)}/unit vs $${target.listPrice.toFixed(2)}/unit (${(discount * 100).toFixed(0)}% volume discount, floor $${minPriceFloor.toFixed(2)} preserved).`,
      });
    }
  }

  // Bundle 3: Premium combo — primary + two related items
  if (related.length >= 2) {
    const combo = related.slice(0, 2);
    const totalBeforeDiscount = target.listPrice * quantity + combo.reduce((s, p) => s + p.listPrice, 0);
    const discount = Math.min(0.12, maxBundleDiscountRatio);
    const totalPrice = Math.round(totalBeforeDiscount * (1 - discount) * 100) / 100;
    const savings = Math.round((totalBeforeDiscount - totalPrice) * 100) / 100;

    bundles.push({
      id: generateBundleId(),
      name: `${target.name} Premium Combo`,
      products: [
        { productId: target.id, name: target.name, quantity, unitPrice: target.listPrice },
        ...combo.map((p) => ({ productId: p.id, name: p.name, quantity: 1, unitPrice: p.listPrice })),
      ],
      totalPrice,
      discountPercent: Math.round(discount * 10000) / 100,
      savings,
      reasoning: `Complete solution bundle with ${(discount * 100).toFixed(0)}% combined discount (capped at ${(maxBundleDiscountRatio * 100).toFixed(0)}% bundle limit).`,
    });
  }

  return bundles;
}

function computeMarginAnalysis(target: Product, quantity: number, currentOffer: number, effectiveMinPrice: number): string {
  const totalRevenue = currentOffer * quantity;
  const totalMinRevenue = effectiveMinPrice * quantity;
  const totalListRevenue = target.listPrice * quantity;

  const marginPercent = calculateMargin(target, currentOffer);
  const discountPercent = target.listPrice > 0 ? ((target.listPrice - currentOffer) / target.listPrice) * 100 : 0;

  if (currentOffer < effectiveMinPrice) {
    return `Offer $${currentOffer.toFixed(2)}/unit (${marginPercent.toFixed(1)}% gross margin) is BELOW effective policy floor $${effectiveMinPrice.toFixed(2)}/unit. Total at offer: $${totalRevenue.toFixed(2)} vs minimum acceptable $${totalMinRevenue.toFixed(2)}.`;
  }

  return `Margin analysis: $${currentOffer.toFixed(2)}/unit = ${discountPercent.toFixed(1)}% off list ($${target.listPrice.toFixed(2)}), gross margin ${marginPercent.toFixed(1)}%. Total value $${totalRevenue.toFixed(2)} (allowed range $${totalMinRevenue.toFixed(2)}–$${totalListRevenue.toFixed(2)}).`;
}

function computeQuantityAdvice(target: Product, quantity: number, currentOffer: number, maxQty: number, effectiveMinPrice: number): string {
  if (quantity > target.stock) {
    return `Requested quantity (${quantity}) exceeds available stock (${target.stock}). Maximum fillable: ${target.stock} units.`;
  }
  if (quantity > maxQty) {
    return `Requested quantity (${quantity}) exceeds policy order limit (${maxQty}).`;
  }
  if (quantity >= 5 && currentOffer >= effectiveMinPrice) {
    return `Volume order of ${quantity} units within ${target.stock} stock. Bundled value preferred over unit erosion below $${effectiveMinPrice.toFixed(2)}/unit.`;
  }
  if (quantity === 1) {
    return `Single-unit order (${target.stock} in stock, cap ${maxQty}). Eligible for 2-pack quantity options.`;
  }
  return `Order of ${quantity} units (${target.stock} in stock, policy cap ${maxQty}).`;
}

// ---- Public API ----

export function analyze(params: ArthaInput): ArthaResult {
  const { productId, quantity, currentOffer, products, policy } = params;

  const target = findProduct(products, productId);
  if (!target) {
    return {
      bundles: [],
      alternatives: [],
      quantityAdvice: `Product ${productId} not found in catalog.`,
      marginAnalysis: `Unable to analyze margins — product ${productId} not found.`,
    };
  }

  const effective = policy ? resolveEffectiveConstraints(target, policy, true) : null;
  const maxBundleRatio = effective ? effective.effectiveMaxDiscountPercent / 100 : 0.12;
  const effectiveMinFloor = effective ? effective.effectiveMinPrice : target.minPrice;
  const maxQty = effective ? effective.effectiveMaxFulfillableQuantity : target.stock;

  const related = findRelatedProducts(products, target);
  const bundles = generateBundles(target, quantity, related, maxBundleRatio, effectiveMinFloor);
  const alternatives = findAlternatives(products, target, currentOffer);
  const quantityAdvice = computeQuantityAdvice(target, quantity, currentOffer, maxQty, effectiveMinFloor);
  const marginAnalysis = computeMarginAnalysis(target, quantity, currentOffer, effectiveMinFloor);

  return { bundles, alternatives, quantityAdvice, marginAnalysis };
}

/** Build an AgentRecommendation record from an ArthaResult. */
export function toRecommendation(result: ArthaResult): AgentRecommendation {
  return {
    agent: 'ARTHA',
    action: `economic_analysis:${result.bundles.length}_bundles:${result.alternatives.length}_alternatives`,
    reasoning: `${result.marginAnalysis} ${result.quantityAdvice} Found ${result.bundles.length} bundle option(s) and ${result.alternatives.length} alternative(s).`,
    confidence: 0.8,
    timestamp: new Date().toISOString(),
    data: {
      bundleCount: result.bundles.length,
      alternativeCount: result.alternatives.length,
      bundles: result.bundles.map((b) => ({ id: b.id, name: b.name, totalPrice: b.totalPrice, savings: b.savings })),
    },
  };
}
