import Decimal from 'decimal.js';
import type { Product, StorePolicy, CategoryPolicy, PolicyCheckResult } from '@/lib/types';

/**
 * Deterministic pricing kernel using Decimal.js exact arithmetic.
 *
 * All monetary calculations avoid IEEE-754 binary floating-point rounding drift.
 * Unit cost defaults to 55% of list price when not explicitly set on a product,
 * ensuring gross margin checks cleanly evaluate deal viability alongside minPrice.
 *
 * Policy Precedence (strictest guardrail wins):
 * 1. Effective Max Discount (%) = min(global.maxDiscountPercent, category?.maxDiscountPercent, isBundle ? global.bundleDiscountCap : 100)
 * 2. Effective Min Margin (%)   = max(global.minMarginPercent, category?.minMarginPercent)
 * 3. Effective Max Order Qty    = min(global.maxQuantityPerOrder, category?.maxQuantityPerOrder)
 * 4. Fulfillable Max Quantity   = min(Effective Max Order Qty, product.stock)
 * 5. Effective Min Unit Price   = max(product.minPrice, discountFloorPrice, marginFloorPrice)
 */

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

function money(val: number): Decimal {
  return new Decimal(val);
}

function effectiveUnitCost(product: Product): Decimal {
  if (typeof product.unitCost === 'number' && product.unitCost > 0) {
    return money(product.unitCost);
  }
  return money(product.listPrice).times('0.55').toDecimalPlaces(2);
}

export interface EffectivePolicyConstraints {
  policyVersion: number;
  category: string;
  globalMaxDiscountPercent: number;
  categoryMaxDiscountPercent: number;
  bundleDiscountCap: number;
  effectiveMaxDiscountPercent: number;
  globalMinMarginPercent: number;
  categoryMinMarginPercent: number;
  effectiveMinMarginPercent: number;
  globalMaxQuantityPerOrder: number;
  categoryMaxQuantityPerOrder: number;
  effectiveMaxQuantityPerOrder: number;
  availableStock: number;
  effectiveMaxFulfillableQuantity: number;
  unitCost: number;
  productMinPrice: number;
  discountFloorPrice: number;
  marginFloorPrice: number;
  effectiveMinPrice: number;
}

/**
 * Resolve effective policy constraints combining Global StorePolicy, CategoryPolicy,
 * SKU minPrice, SKU unitCost, bundle discount caps, and current stock.
 */
export function resolveEffectiveConstraints(
  product: Product,
  policy: StorePolicy,
  isBundle = false,
): EffectivePolicyConstraints {
  const categoryPolicy: CategoryPolicy | undefined = policy.categories[product.category];
  const categoryMaxDiscount = categoryPolicy?.maxDiscountPercent ?? policy.maxDiscountPercent;
  const categoryMinMargin = categoryPolicy?.minMarginPercent ?? policy.minMarginPercent;
  const categoryMaxQty = categoryPolicy?.maxQuantityPerOrder ?? policy.maxQuantityPerOrder;

  const effectiveMaxDiscount = Math.min(
    policy.maxDiscountPercent,
    categoryMaxDiscount,
    isBundle ? policy.bundleDiscountCap : 100,
  );
  const effectiveMinMargin = Math.max(policy.minMarginPercent, categoryMinMargin);
  const effectiveMaxQty = Math.min(policy.maxQuantityPerOrder, categoryMaxQty);
  const effectiveMaxFulfillableQty = Math.max(0, Math.min(effectiveMaxQty, product.stock));

  const listDec = money(product.listPrice);
  const costDec = effectiveUnitCost(product);
  const discountFloor = listDec
    .times(new Decimal(100).minus(effectiveMaxDiscount).dividedBy(100))
    .toDecimalPlaces(2);
  const marginDenominator = new Decimal(100).minus(effectiveMinMargin).dividedBy(100);
  const marginFloor = marginDenominator.gt(0)
    ? costDec.dividedBy(marginDenominator).toDecimalPlaces(2, Decimal.ROUND_CEIL)
    : money(product.listPrice);

  const effectiveMinPrice = Math.min(
    product.listPrice,
    Decimal.max(money(product.minPrice), discountFloor, marginFloor).toNumber(),
  );

  return {
    policyVersion: policy.version,
    category: product.category,
    globalMaxDiscountPercent: policy.maxDiscountPercent,
    categoryMaxDiscountPercent: categoryMaxDiscount,
    bundleDiscountCap: policy.bundleDiscountCap,
    effectiveMaxDiscountPercent: effectiveMaxDiscount,
    globalMinMarginPercent: policy.minMarginPercent,
    categoryMinMarginPercent: categoryMinMargin,
    effectiveMinMarginPercent: effectiveMinMargin,
    globalMaxQuantityPerOrder: policy.maxQuantityPerOrder,
    categoryMaxQuantityPerOrder: categoryMaxQty,
    effectiveMaxQuantityPerOrder: effectiveMaxQty,
    availableStock: product.stock,
    effectiveMaxFulfillableQuantity: effectiveMaxFulfillableQty,
    unitCost: costDec.toNumber(),
    productMinPrice: product.minPrice,
    discountFloorPrice: discountFloor.toNumber(),
    marginFloorPrice: marginFloor.toNumber(),
    effectiveMinPrice,
  };
}

/**
 * Calculate the total price after applying a discount.
 * @returns Total price in dollars, rounded to 2 decimal places.
 */
export function calculatePrice(
  product: Product,
  quantity: number,
  discountPercent: number,
): number {
  const list = money(product.listPrice);
  const multiplier = new Decimal(100).minus(discountPercent).dividedBy(100);
  const discountedUnit = list.times(multiplier).toDecimalPlaces(2);
  return discountedUnit.times(quantity).toDecimalPlaces(2).toNumber();
}

/**
 * Validate whether a discount is permissible under resolved policy precedence
 * (strictest of Global Policy vs Category Policy vs Optional Bundle Cap).
 */
export function validateDiscount(
  product: Product,
  discountPercent: number,
  policy: StorePolicy,
  isBundle = false,
): PolicyCheckResult[] {
  const results: PolicyCheckResult[] = [];
  const effective = resolveEffectiveConstraints(product, policy, isBundle);
  const maxDiscount = effective.effectiveMaxDiscountPercent;

  results.push({
    check: 'max_discount',
    passed: discountPercent <= maxDiscount,
    details: `Discount ${discountPercent.toFixed(2)}% vs effective max ${maxDiscount}% (global ${effective.globalMaxDiscountPercent}%, category ${effective.categoryMaxDiscountPercent}%${isBundle ? `, bundle cap ${effective.bundleDiscountCap}%` : ''})`,
    value: discountPercent,
    limit: maxDiscount,
  });

  results.push({
    check: 'non_negative_discount',
    passed: discountPercent >= 0,
    details: discountPercent >= 0
      ? 'Discount is non-negative'
      : `Discount ${discountPercent}% is negative`,
    value: discountPercent,
    limit: 0,
  });

  return results;
}

/**
 * Calculate the gross margin percentage retained at a given seller price.
 * grossMargin = (sellerPrice - unitCost) / sellerPrice * 100
 * @returns Margin as a percentage (0–100 scale).
 */
export function calculateMargin(product: Product, sellerPrice: number): number {
  const seller = money(sellerPrice);
  if (seller.lte(0)) return 0;
  const cost = effectiveUnitCost(product);
  const margin = seller.minus(cost).dividedBy(seller).times(100);
  return margin.toDecimalPlaces(2).toNumber();
}

/**
 * Comprehensive policy compliance check using resolved strictest constraints.
 */
export function checkPolicyCompliance(
  product: Product,
  quantity: number,
  sellerPrice: number,
  policy: StorePolicy,
  isBundle = false,
): PolicyCheckResult[] {
  const results: PolicyCheckResult[] = [];
  const effective = resolveEffectiveConstraints(product, policy, isBundle);
  const sellerDec = money(sellerPrice);
  const listDec = money(product.listPrice);
  const floorDec = money(product.minPrice);

  // 1. SKU floor price check
  results.push({
    check: 'min_price',
    passed: sellerDec.gte(floorDec),
    details: sellerDec.gte(floorDec)
      ? `Seller price $${sellerDec.toFixed(2)} ≥ SKU floor $${floorDec.toFixed(2)}`
      : `Seller price $${sellerDec.toFixed(2)} is below SKU floor $${floorDec.toFixed(2)}`,
    value: sellerPrice,
    limit: product.minPrice,
  });

  // 2. Effective discount cap check (min of Global, Category, and Bundle Cap)
  const discountPercent = listDec.gt(0)
    ? listDec.minus(sellerDec).dividedBy(listDec).times(100).toDecimalPlaces(2).toNumber()
    : 0;

  results.push({
    check: 'max_discount',
    passed: discountPercent <= effective.effectiveMaxDiscountPercent,
    details: `Discount ${discountPercent.toFixed(2)}% vs effective cap ${effective.effectiveMaxDiscountPercent}% (min of global ${effective.globalMaxDiscountPercent}%, ${effective.category} ${effective.categoryMaxDiscountPercent}%${isBundle ? `, bundle ${effective.bundleDiscountCap}%` : ''})`,
    value: discountPercent,
    limit: effective.effectiveMaxDiscountPercent,
  });

  // 3. Effective minimum gross margin check (max of Global and Category)
  const margin = calculateMargin(product, sellerPrice);
  results.push({
    check: 'min_margin',
    passed: margin >= effective.effectiveMinMarginPercent,
    details: `Gross margin ${margin.toFixed(2)}% vs effective min ${effective.effectiveMinMarginPercent}% (max of global ${effective.globalMinMarginPercent}%, ${effective.category} ${effective.categoryMinMarginPercent}%)`,
    value: margin,
    limit: effective.effectiveMinMarginPercent,
  });

  // 4. Effective order quantity limit (min of Global and Category)
  results.push({
    check: 'max_quantity',
    passed: quantity <= effective.effectiveMaxQuantityPerOrder,
    details: `Quantity ${quantity} vs effective cap ${effective.effectiveMaxQuantityPerOrder} (min of global ${effective.globalMaxQuantityPerOrder}, ${effective.category} ${effective.categoryMaxQuantityPerOrder})`,
    value: quantity,
    limit: effective.effectiveMaxQuantityPerOrder,
  });

  // 5. Stock availability check
  results.push({
    check: 'stock_available',
    passed: quantity > 0 && product.stock > 0 && quantity <= product.stock,
    details:
      product.stock <= 0
        ? `${product.name} is out of stock (0 available)`
        : quantity <= product.stock
          ? `Requested ${quantity}, ${product.stock} in stock`
          : `Requested ${quantity} exceeds available stock (${product.stock})`,
    value: quantity,
    limit: product.stock,
  });

  // 6. Positive price check
  results.push({
    check: 'positive_price',
    passed: sellerDec.gt(0),
    details: sellerDec.gt(0) ? 'Seller price is positive' : 'Seller price must be positive',
    value: sellerPrice,
    limit: 0,
  });

  return results;
}

/** Validate a multi-SKU bundle offer against bundleDiscountCap, SKU margins, and stock. */
export function validateBundleOffer(
  items: Array<{ product: Product; quantity: number }>,
  bundleDiscountPercent: number,
  policy: StorePolicy,
): PolicyCheckResult[] {
  const results: PolicyCheckResult[] = [];
  results.push({
    check: 'bundle_discount_cap',
    passed: bundleDiscountPercent >= 0 && bundleDiscountPercent <= policy.bundleDiscountCap,
    details: `Bundle discount ${bundleDiscountPercent.toFixed(2)}% vs policy bundle cap ${policy.bundleDiscountCap}%`,
    value: bundleDiscountPercent,
    limit: policy.bundleDiscountCap,
  });

  for (const { product, quantity } of items) {
    const unitEffective = calculatePrice(product, 1, bundleDiscountPercent);
    const effective = resolveEffectiveConstraints(product, policy, true);
    const margin = calculateMargin(product, unitEffective);
    results.push({
      check: `bundle_margin_${product.id}`,
      passed: margin >= effective.effectiveMinMarginPercent && quantity <= effective.effectiveMaxFulfillableQuantity,
      details: `${product.name}: unit $${unitEffective.toFixed(2)} (${margin.toFixed(2)}% margin vs ${effective.effectiveMinMarginPercent}% min, qty ${quantity} vs ${effective.effectiveMaxFulfillableQuantity} max)`,
      value: margin,
      limit: effective.effectiveMinMarginPercent,
    });
  }
  return results;
}
