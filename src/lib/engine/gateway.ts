import type {
  NegotiationSession,
  Authorization,
  PolicyCheckResult,
} from '@/lib/types';
import { store } from '@/lib/store';
import { generateId } from '@/lib/utils';
import { checkPolicyCompliance } from './pricing-kernel';
import { verifyOffer } from './verifier';

/**
 * Controlled Response Gateway
 *
 * This is the ONLY path through which a seller response can be issued.
 * It chains: pricing kernel → independent verifier → authorization creation.
 * No agent may bypass this gateway to send a quote to the buyer.
 */

export interface GatewayResult {
  authorized: boolean;
  sellerQuote: number;
  sellerMessage: string;
  authorizationId: string | null;
  checks: PolicyCheckResult[];
}

/**
 * Process a seller response through the full verification pipeline.
 *
 * @param session           Active negotiation session
 * @param roundNumber       Current round number
 * @param recommendedPrice  Per-unit price recommended by the agent pipeline
 * @param recommendedMessage Message to deliver to the buyer
 */
export function processSellerResponse(
  session: NegotiationSession,
  roundNumber: number,
  recommendedPrice: number,
  recommendedMessage: string,
): GatewayResult {
  const product = store.getProduct(session.productId);
  if (!product) {
    return {
      authorized: false,
      sellerQuote: 0,
      sellerMessage: '',
      authorizationId: null,
      checks: [
        {
          check: 'product_exists',
          passed: false,
          details: `Product ${session.productId} not found`,
        },
      ],
    };
  }

  const policy = store.getPolicy();

  // Step 1: Run pricing kernel compliance checks
  const policyChecks = checkPolicyCompliance(
    product,
    session.quantity,
    recommendedPrice,
    policy,
  );

  // Step 2: Run independent verifier
  const verification = verifyOffer(
    product,
    session.quantity,
    recommendedPrice,
    session.id,
    roundNumber,
    policy,
  );

  // Merge all checks (deduplicate by check name, prefer verifier results)
  const checkMap = new Map<string, PolicyCheckResult>();
  for (const c of policyChecks) checkMap.set(c.check, c);
  for (const c of verification.checks) checkMap.set(c.check, c);
  const allChecks = Array.from(checkMap.values());

  // Step 3: Record independent outgoing quote verification cleanly
  store.addAuditRecord({
    id: generateId('aud'),
    sessionId: session.id,
    roundNumber,
    actor: 'VERIFIER',
    stage: 'outgoing_verification',
    eventType: verification.verified ? 'outgoing_verification_passed' : 'outgoing_verification_failed',
    proposedAction: `Verify quote $${recommendedPrice.toFixed(2)}/unit (${session.quantity}× ${product.name})`,
    validationOutcome: verification.verified ? 'passed' : 'failed',
    authorizationStatus: 'not_required',
    reason: verification.verified
      ? `All ${allChecks.length} deterministic checks passed under Policy v${policy.version}.`
      : verification.reason,
    productId: product.id,
    quantity: session.quantity,
    quoteAmount: recommendedPrice,
    policyVersion: policy.version,
    timestamp: new Date().toISOString(),
    details: {
      recommendedPrice,
      failedChecks: allChecks.filter((c) => !c.passed).map((c) => c.check),
    },
  });

  // Step 4: Determine authorization (never mix failed validation with successful authorization)
  if (!verification.verified) {
    store.addAuditRecord({
      id: generateId('aud'),
      sessionId: session.id,
      roundNumber,
      actor: 'GATEWAY',
      stage: 'final_authorization',
      eventType: 'gateway_denied',
      proposedAction: `Denied outbound quote $${recommendedPrice.toFixed(2)}/unit`,
      validationOutcome: 'failed',
      authorizationStatus: 'denied',
      reason: verification.reason || 'Independent verifier rejected quote.',
      productId: product.id,
      quantity: session.quantity,
      quoteAmount: recommendedPrice,
      policyVersion: policy.version,
      timestamp: new Date().toISOString(),
      details: {
        recommendedPrice,
        failedChecks: allChecks.filter((c) => !c.passed).map((c) => c.check),
      },
    });

    return {
      authorized: false,
      sellerQuote: recommendedPrice,
      sellerMessage: recommendedMessage,
      authorizationId: null,
      checks: allChecks,
    };
  }

  // Step 5: Invalidate any prior active authorizations for this session
  store.invalidateAuthorizationsOnQuoteChange(session.id, 'New quote issued via gateway');

  // Step 6: Create single-use authorization
  const authorization: Authorization = {
    id: generateId('auth'),
    sessionId: session.id,
    roundNumber,
    quoteAmount: recommendedPrice,
    quantity: session.quantity,
    productId: product.id,
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  store.createAuthorization(authorization);

  // Record final authorization decision cleanly
  store.addAuditRecord({
    id: generateId('aud'),
    sessionId: session.id,
    roundNumber,
    actor: 'GATEWAY',
    stage: 'final_authorization',
    eventType: 'gateway_authorized',
    proposedAction: `Authorized outbound counteroffer $${recommendedPrice.toFixed(2)}/unit (${session.quantity}× ${product.name})`,
    validationOutcome: 'passed',
    authorizationStatus: 'authorized',
    reason: `Single-use quote token ${authorization.id} minted under Policy v${policy.version}.`,
    productId: product.id,
    quantity: session.quantity,
    quoteAmount: recommendedPrice,
    policyVersion: policy.version,
    timestamp: new Date().toISOString(),
    relatedQuoteId: authorization.id,
    details: {
      quoteAmount: recommendedPrice,
      quantity: session.quantity,
      productId: product.id,
      policyVersion: policy.version,
    },
  });

  return {
    authorized: true,
    sellerQuote: recommendedPrice,
    sellerMessage: recommendedMessage,
    authorizationId: authorization.id,
    checks: allChecks,
  };
}
