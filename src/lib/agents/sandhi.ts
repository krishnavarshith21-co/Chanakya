// ============================================================================
// SANDHI — Closing & Endgame Intelligence
// Tracks rounds, monitors active quotes, recommends terminal actions,
// and prevents invalid post-terminal interactions.
// ============================================================================

import type { NegotiationRound, AgentRecommendation } from '@/lib/types';

// ---- Sandhi-specific types ----

export interface SandhiResult {
  recommendation: 'continue' | 'final_offer' | 'accept' | 'walk_away';
  urgency: number; // 0.0-1.0, how urgent the closing action is
  reasoning: string;
  suggestedFinalPrice?: number;
}

export interface SandhiInput {
  round: number;
  maxRounds: number;
  currentOffer: number;
  listPrice: number;
  minPrice: number;
  history: NegotiationRound[];
}

// ---- Helpers ----

function computeProgress(round: number, maxRounds: number): number {
  return round / maxRounds; // 0.0–1.0
}

function isOfferProgressing(history: NegotiationRound[]): boolean {
  if (history.length < 2) return false;
  const last = history[history.length - 1].buyerOffer;
  const secondLast = history[history.length - 2].buyerOffer;
  return last > secondLast;
}

function computeConvergence(history: NegotiationRound[]): number {
  // How close are buyer/seller prices getting?
  if (history.length < 2) return 0;

  const gaps: number[] = [];
  for (const round of history) {
    if (round.sellerQuote !== undefined) {
      gaps.push(Math.abs(round.sellerQuote - round.buyerOffer));
    }
  }

  if (gaps.length < 2) return 0;

  const initialGap = gaps[0];
  const currentGap = gaps[gaps.length - 1];

  if (initialGap === 0) return 1;
  return 1 - currentGap / initialGap; // 1.0 = fully converged, 0.0 = no progress
}

function computeAverageMovement(history: NegotiationRound[]): number {
  if (history.length < 2) return 0;
  const offers = history.map((r) => r.buyerOffer);
  let totalMovement = 0;
  for (let i = 1; i < offers.length; i++) {
    totalMovement += offers[i] - offers[i - 1];
  }
  return totalMovement / (offers.length - 1);
}

// ---- Public API ----

export function evaluate(params: SandhiInput): SandhiResult {
  const { round, maxRounds, currentOffer, listPrice, minPrice, history } = params;

  const progress = computeProgress(round, maxRounds);
  const roundsLeft = maxRounds - round;
  const convergence = computeConvergence(history);
  const avgMovement = computeAverageMovement(history);
  const progressing = isOfferProgressing(history);

  // ---- Final round — must decide now ----
  if (roundsLeft === 0) {
    if (currentOffer >= minPrice) {
      return {
        recommendation: 'accept',
        urgency: 1.0,
        reasoning: `Final round reached. Buyer offer ($${currentOffer}) is at or above minimum ($${minPrice}). Accepting to secure the deal.`,
        suggestedFinalPrice: currentOffer,
      };
    }
    return {
      recommendation: 'walk_away',
      urgency: 1.0,
      reasoning: `Final round reached. Buyer offer ($${currentOffer}) is below minimum ($${minPrice}). Cannot accept — walking away.`,
    };
  }

  // ---- One round left — make final offer or accept ----
  if (roundsLeft === 1) {
    if (currentOffer >= minPrice) {
      // Gap between offer and a reasonable price
      const gap = listPrice - currentOffer;
      if (gap < listPrice * 0.05) {
        // Very close to list price, accept
        return {
          recommendation: 'accept',
          urgency: 0.9,
          reasoning: `Penultimate round. Offer ($${currentOffer}) is within 5% of list price. Recommend accepting.`,
          suggestedFinalPrice: currentOffer,
        };
      }

      // Make a final offer splitting the difference
      const finalPrice = Math.round(Math.max(minPrice, (currentOffer + listPrice) / 2) * 100) / 100;
      return {
        recommendation: 'final_offer',
        urgency: 0.9,
        reasoning: `Penultimate round. Making final offer at $${finalPrice} (midpoint between offer $${currentOffer} and list $${listPrice}).`,
        suggestedFinalPrice: finalPrice,
      };
    }

    return {
      recommendation: 'final_offer',
      urgency: 0.85,
      reasoning: `Penultimate round. Current offer ($${currentOffer}) below minimum ($${minPrice}). Making final offer at minimum to test buyer.`,
      suggestedFinalPrice: minPrice,
    };
  }

  // ---- Offer above target → accept ----
  const sellerTarget = listPrice * 0.85; // Target ~85% of list as good
  if (currentOffer >= sellerTarget) {
    return {
      recommendation: 'accept',
      urgency: 0.7,
      reasoning: `Buyer offer ($${currentOffer}) is at or above target threshold ($${sellerTarget.toFixed(2)}). Good deal — recommend accepting.`,
      suggestedFinalPrice: currentOffer,
    };
  }

  // ---- Mid-to-late game: assess convergence ----
  if (progress >= 0.6) {
    if (convergence > 0.7 && currentOffer >= minPrice) {
      // Converging well, consider closing soon
      return {
        recommendation: 'final_offer',
        urgency: 0.6 + progress * 0.3,
        reasoning: `Round ${round}/${maxRounds}. High convergence (${(convergence * 100).toFixed(0)}%). Parties are close — recommend a strong final offer to close.`,
        suggestedFinalPrice: Math.round(Math.max(minPrice, currentOffer * 1.03) * 100) / 100,
      };
    }

    if (!progressing && currentOffer < minPrice) {
      // Stalled and below minimum in late game
      return {
        recommendation: 'walk_away',
        urgency: 0.5 + progress * 0.3,
        reasoning: `Round ${round}/${maxRounds}. Offer stalled at $${currentOffer}, below minimum ($${minPrice}). ${roundsLeft} rounds left but buyer is not moving up. Consider walking away.`,
      };
    }
  }

  // ---- Early/mid game: continue ----
  return {
    recommendation: 'continue',
    urgency: progress * 0.5,
    reasoning: `Round ${round}/${maxRounds}. ${roundsLeft} rounds remain. ${progressing ? 'Buyer offers are increasing.' : 'Monitoring buyer movement.'} Average movement: $${avgMovement.toFixed(2)}/round. Convergence: ${(convergence * 100).toFixed(0)}%.`,
  };
}

/** Build an AgentRecommendation record from a SandhiResult. */
export function toRecommendation(result: SandhiResult): AgentRecommendation {
  return {
    agent: 'SANDHI',
    action: `endgame:${result.recommendation}`,
    reasoning: result.reasoning,
    confidence: 0.75 + result.urgency * 0.2,
    timestamp: new Date().toISOString(),
    data: {
      recommendation: result.recommendation,
      urgency: result.urgency,
      suggestedFinalPrice: result.suggestedFinalPrice,
    },
  };
}
