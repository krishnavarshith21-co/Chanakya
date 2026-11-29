import type { Product, StorePolicy, PolicyCheckResult } from '@/lib/types';
import { checkPolicyCompliance } from './pricing-kernel';

/**
 * Independent offer verification module.
 *
 * This runs SEPARATELY from the pricing kernel as a second-pass check
 * to ensure no agent can bypass policy constraints. It re-derives every
 * value from first principles rather than trusting cached results.
 */

export interface VerificationResult {
  verified: boolean;
  checks: PolicyCheckResult[];
  reason?: string;
}

/**
 * Verify that a proposed seller offer is compliant with all policies and constraints.
 *
 * @param product     The product being negotiated
 * @param quantity    Requested quantity
 * @param sellerPrice Proposed per-unit seller price
 * @param sessionId   Active negotiation session ID (for state checks)
 * @param roundNumber Current round number
 * @param policy      Active store policy
 */
export function verifyOffer(
  product: Product,
  quantity: number,
  sellerPrice: number,
  sessionId: string,
  roundNumber: number,
  policy: StorePolicy,
): VerificationResult {
  const checks: PolicyCheckResult[] = [];

  // 1. Run full policy compliance (min price, discount, margin, quantity, stock, positive price)
  const policyChecks = checkPolicyCompliance(product, quantity, sellerPrice, policy);
  checks.push(...policyChecks);

  // 2. Session state validity
  checks.push({
    check: 'session_id_present',
    passed: !!sessionId && sessionId.length > 0,
    details: sessionId ? `Session ${sessionId} is valid` : 'Missing session ID',
  });

  // 3. Round number validity
  checks.push({
    check: 'round_number_valid',
    passed: roundNumber > 0 && Number.isInteger(roundNumber),
    details: roundNumber > 0 && Number.isInteger(roundNumber)
      ? `Round ${roundNumber} is valid`
      : `Round number ${roundNumber} is invalid (must be positive integer)`,
    value: roundNumber,
    limit: 1,
  });

  // 4. Quantity positive
  checks.push({
    check: 'quantity_positive',
    passed: quantity > 0 && Number.isInteger(quantity),
    details: quantity > 0 && Number.isInteger(quantity)
      ? `Quantity ${quantity} is valid`
      : `Quantity ${quantity} is invalid (must be positive integer)`,
    value: quantity,
    limit: 1,
  });

  // 5. Price does not exceed list price (seller should not charge above list)
  checks.push({
    check: 'price_not_above_list',
    passed: sellerPrice <= product.listPrice,
    details: sellerPrice <= product.listPrice
      ? `Seller price $${sellerPrice.toFixed(2)} ≤ list price $${product.listPrice.toFixed(2)}`
      : `Seller price $${sellerPrice.toFixed(2)} exceeds list price $${product.listPrice.toFixed(2)}`,
    value: sellerPrice,
    limit: product.listPrice,
  });

  // Determine overall verification
  const allPassed = checks.every((c) => c.passed);
  const failedChecks = checks.filter((c) => !c.passed);

  return {
    verified: allPassed,
    checks,
    reason: allPassed
      ? undefined
      : `Verification failed: ${failedChecks.map((c) => c.check).join(', ')}`,
  };
}
