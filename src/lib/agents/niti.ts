// ============================================================================
// NITI — Negotiation Strategy Intelligence
// Evaluates permitted moves, recommends counteroffers, chooses between
// holding and conceding, and manages negotiation objectives.
// ============================================================================

import type { NegotiationMode, AgentRecommendation } from '@/lib/types';
import type { DrishtiBelief } from './drishti';

// ---- Niti-specific types ----

export type NitiStrategy =
  | 'hold'
  | 'small_concession'
  | 'moderate_concession'
  | 'counter_with_value'
  | 'accept'
  | 'final_offer'
  | 'ask_preference';

export interface NitiRecommendation {
  strategy: NitiStrategy;
  recommendedPrice: number;
  message: string;
  confidence: number;
  reasoning: string;
}

export interface NitiInput {
  currentOffer: number;
  listPrice: number;
  minPrice: number;
  standingSellerQuote?: number;
  termsChanged?: boolean;
  round: number;
  maxRounds: number;
  buyerBelief: DrishtiBelief;
  mode: NegotiationMode;
}

// ---- Strategy engine ----

/** Concession percentages by mode (of the gap between current price and minPrice). */
const CONCESSION_CONFIG: Record<NegotiationMode, { small: number; moderate: number }> = {
  conservative: { small: 0.03, moderate: 0.07 },
  standard: { small: 0.05, moderate: 0.12 },
  aggressive: { small: 0.08, moderate: 0.18 },
};

function clampPrice(price: number, minPrice: number, ceilingPrice: number): number {
  const high = Math.max(minPrice, ceilingPrice);
  return Math.round(Math.max(minPrice, Math.min(high, price)) * 100) / 100;
}

function computeSellerCurrentPrice(
  listPrice: number,
  round: number,
  mode: NegotiationMode,
  standingSellerQuote?: number,
  termsChanged?: boolean,
): number {
  const driftRate: Record<NegotiationMode, number> = {
    conservative: 0.01,
    standard: 0.02,
    aggressive: 0.03,
  };
  const drift = driftRate[mode] * (round - 1);
  const scheduled = Math.round(listPrice * (1 - drift) * 100) / 100;
  if (!termsChanged && typeof standingSellerQuote === 'number' && standingSellerQuote > 0) {
    return Math.min(scheduled, standingSellerQuote);
  }
  return scheduled;
}

// ---- Public API ----

export function recommend(params: NitiInput): NitiRecommendation {
  const { currentOffer, listPrice, minPrice, standingSellerQuote, termsChanged, round, maxRounds, buyerBelief, mode } = params;

  const ceilingPrice =
    !termsChanged && typeof standingSellerQuote === 'number' && standingSellerQuote > 0
      ? Math.min(listPrice, standingSellerQuote)
      : listPrice;
  const sellerCurrentPrice = Math.max(
    minPrice,
    computeSellerCurrentPrice(listPrice, round, mode, standingSellerQuote, termsChanged),
  );
  const gap = Math.max(0, sellerCurrentPrice - minPrice); // room to concede
  const roundsLeft = maxRounds - round;
  const concessionCfg = CONCESSION_CONFIG[mode];

  // ---- Accept? ----
  if (currentOffer >= sellerCurrentPrice) {
    return {
      strategy: 'accept',
      recommendedPrice: currentOffer,
      message: `The offer of $${currentOffer} meets our target. We recommend accepting.`,
      confidence: 0.95,
      reasoning: `Buyer offer ($${currentOffer}) >= seller target ($${sellerCurrentPrice.toFixed(2)}). Accepting secures a good margin.`,
    };
  }

  if (currentOffer >= minPrice && roundsLeft === 0) {
    return {
      strategy: 'accept',
      recommendedPrice: currentOffer,
      message: `Final round reached. The offer of $${currentOffer} is above our minimum. Recommend accepting.`,
      confidence: 0.9,
      reasoning: `Last round. Offer ($${currentOffer}) is above minimum ($${minPrice}). Accepting is rational.`,
    };
  }

  // ---- Below minPrice — hold firm ----
  if (currentOffer < minPrice) {
    if (buyerBelief.offerTrend === 'increasing' && buyerBelief.estimatedWTP.high >= minPrice) {
      return {
        strategy: 'hold',
        recommendedPrice: sellerCurrentPrice,
        message: `We appreciate your interest! Our best price for this product is $${sellerCurrentPrice.toFixed(2)}. This includes our full support and warranty coverage.`,
        confidence: 0.8,
        reasoning: `Offer ($${currentOffer}) is below minimum ($${minPrice}) but WTP upper bound ($${buyerBelief.estimatedWTP.high}) suggests room. Holding at current level.`,
      };
    }

    return {
      strategy: 'counter_with_value',
      recommendedPrice: sellerCurrentPrice,
      message: `Thank you for your offer. Our current price of $${sellerCurrentPrice.toFixed(2)} already reflects excellent value with premium features and warranty included. What specific features are most important to you?`,
      confidence: 0.75,
      reasoning: `Offer ($${currentOffer}) is below minimum ($${minPrice}). Redirecting to value discussion.`,
    };
  }

  // ---- Offer is in negotiable range [minPrice, sellerCurrentPrice) ----

  // Late game → consider final offer (never exceeding ceilingPrice on unchanged terms)
  if (roundsLeft <= 1) {
    const finalPrice = clampPrice(minPrice + gap * 0.3, minPrice, ceilingPrice);
    return {
      strategy: 'final_offer',
      recommendedPrice: finalPrice,
      message: `This is our best and final offer: $${finalPrice.toFixed(2)}. This is a significant discount and I'm confident you won't find better value.`,
      confidence: 0.85,
      reasoning: `Only ${roundsLeft} round(s) left. Making final offer at $${finalPrice.toFixed(2)} to close the deal above minimum.`,
    };
  }

  // Buyer asking questions / uncertain → ask preference to gather info
  if (buyerBelief.pattern === 'unknown' && round <= 2) {
    return {
      strategy: 'ask_preference',
      recommendedPrice: sellerCurrentPrice,
      message: `I'd love to find the best option for you! Could you share what features or aspects matter most? That way I can tailor our offer to maximize value for your needs.`,
      confidence: 0.6,
      reasoning: `Early round with unknown buyer pattern. Gathering information before conceding.`,
    };
  }

  // Buyer nibbling → hold
  if (buyerBelief.pattern === 'nibbling' || buyerBelief.pattern === 'stalling') {
    return {
      strategy: 'hold',
      recommendedPrice: sellerCurrentPrice,
      message: `Our price of $${sellerCurrentPrice.toFixed(2)} already represents excellent value. We've priced this competitively — I'm confident this is a great deal.`,
      confidence: 0.75,
      reasoning: `Buyer is ${buyerBelief.pattern}. Holding to avoid being dragged down.`,
    };
  }

  // Buyer offering increasingly more → meet with moderate concession
  if (buyerBelief.offerTrend === 'increasing' && buyerBelief.concessionRate > 0.02) {
    const concession = gap * concessionCfg.moderate;
    const newPrice = clampPrice(sellerCurrentPrice - concession, minPrice, ceilingPrice);
    return {
      strategy: 'moderate_concession',
      recommendedPrice: newPrice,
      message: `I appreciate you moving on price. I can come down to $${newPrice.toFixed(2)} — that's a meaningful concession on our side. How does that work for you?`,
      confidence: 0.7,
      reasoning: `Buyer trending up with concession rate ${(buyerBelief.concessionRate * 100).toFixed(1)}%. Reciprocating with moderate concession to $${newPrice.toFixed(2)}.`,
    };
  }

  // Default: small concession
  const concession = gap * concessionCfg.small;
  const newPrice = clampPrice(sellerCurrentPrice - concession, minPrice, ceilingPrice);
  return {
    strategy: 'small_concession',
    recommendedPrice: newPrice,
    message: `I can offer $${newPrice.toFixed(2)} — a great price point that reflects the quality and service you'll receive. Shall we move forward?`,
    confidence: 0.65,
    reasoning: `Standard small concession from $${sellerCurrentPrice.toFixed(2)} to $${newPrice.toFixed(2)} (${(concessionCfg.small * 100).toFixed(0)}% of gap).`,
  };
}

/** Build an AgentRecommendation record from a NitiRecommendation. */
export function toRecommendation(result: NitiRecommendation): AgentRecommendation {
  return {
    agent: 'NITI',
    action: `strategy:${result.strategy}`,
    reasoning: result.reasoning,
    confidence: result.confidence,
    timestamp: new Date().toISOString(),
    data: {
      strategy: result.strategy,
      recommendedPrice: result.recommendedPrice,
      message: result.message,
    },
  };
}
