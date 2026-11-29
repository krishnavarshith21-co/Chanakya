// ============================================================================
// DRISHTI — Buyer Behavior Intelligence
// Analyzes negotiation history, estimates buyer willingness-to-pay,
// tracks offer changes, evaluates preferences, and detects bargaining patterns.
// ============================================================================

import type { NegotiationRound, BuyerPersona, AgentRecommendation } from '@/lib/types';

// ---- Drishti-specific types ----

export interface DrishtiBelief {
  estimatedWTP: { low: number; high: number; confidence: number };
  pattern: string;
  observations: string[];
  urgency: 'low' | 'medium' | 'high';
  offerTrend: 'increasing' | 'decreasing' | 'stable' | 'unknown';
  concessionRate: number; // average per-round concession as fraction
}

export interface DrishtiInput {
  history: NegotiationRound[];
  currentOffer: number;
  listPrice: number;
  persona: BuyerPersona;
}

// ---- Bargaining pattern definitions ----

interface PatternDetector {
  name: string;
  detect: (offers: number[], listPrice: number) => boolean;
  description: string;
}

const PATTERN_DETECTORS: PatternDetector[] = [
  {
    name: 'anchoring',
    description: 'Buyer started with an extremely low anchor to drag negotiations down',
    detect: (offers, listPrice) => {
      if (offers.length === 0) return false;
      return offers[0] < listPrice * 0.4; // First offer below 40% of list
    },
  },
  {
    name: 'nibbling',
    description: 'Buyer makes very small incremental concessions to exhaust seller patience',
    detect: (offers, listPrice) => {
      if (offers.length < 3) return false;
      const diffs: number[] = [];
      for (let i = 1; i < offers.length; i++) {
        diffs.push(offers[i] - offers[i - 1]);
      }
      // Nibbling: all increments are positive but very small (< 2% of list each)
      return diffs.length >= 2 && diffs.every((d) => d > 0 && d < listPrice * 0.02);
    },
  },
  {
    name: 'deadline_pressure',
    description: 'Buyer is creating artificial urgency to force quick concessions',
    detect: (offers) => {
      // We detect this via claims/messages externally; here we look at rapid offers
      if (offers.length < 2) return false;
      // If offers barely change, buyer is trying to force acceptance without moving
      const totalMovement = Math.abs(offers[offers.length - 1] - offers[0]);
      return offers.length >= 3 && totalMovement < offers[0] * 0.05;
    },
  },
  {
    name: 'flinching',
    description: 'Buyer reacted strongly to price to trigger a concession',
    detect: (offers) => {
      if (offers.length < 2) return false;
      // Flinch: buyer drops their offer after a seller counter (retaliatory drop)
      for (let i = 1; i < offers.length; i++) {
        if (offers[i] < offers[i - 1]) return true;
      }
      return false;
    },
  },
  {
    name: 'progressive_concession',
    description: 'Buyer is steadily increasing offers — genuine interest detected',
    detect: (offers) => {
      if (offers.length < 2) return false;
      for (let i = 1; i < offers.length; i++) {
        if (offers[i] <= offers[i - 1]) return false;
      }
      return true;
    },
  },
  {
    name: 'stalling',
    description: 'Buyer offers are flat — may be testing patience or bluffing walkaway',
    detect: (offers) => {
      if (offers.length < 2) return false;
      const range = Math.max(...offers) - Math.min(...offers);
      return range < offers[0] * 0.01;
    },
  },
];

// ---- Helpers ----

function computeOfferTrend(offers: number[]): DrishtiBelief['offerTrend'] {
  if (offers.length < 2) return 'unknown';

  let increasing = 0;
  let decreasing = 0;
  for (let i = 1; i < offers.length; i++) {
    if (offers[i] > offers[i - 1]) increasing++;
    else if (offers[i] < offers[i - 1]) decreasing++;
  }

  if (increasing > decreasing) return 'increasing';
  if (decreasing > increasing) return 'decreasing';
  return 'stable';
}

function computeConcessionRate(offers: number[], listPrice: number): number {
  if (offers.length < 2 || listPrice <= 0) return 0;
  const diffs: number[] = [];
  for (let i = 1; i < offers.length; i++) {
    diffs.push((offers[i] - offers[i - 1]) / listPrice);
  }
  const sum = diffs.reduce((a, b) => a + b, 0);
  return sum / diffs.length;
}

function estimateWTP(
  offers: number[],
  listPrice: number,
  persona: BuyerPersona,
  trend: DrishtiBelief['offerTrend'],
): DrishtiBelief['estimatedWTP'] {
  if (offers.length === 0) {
    return { low: listPrice * 0.5, high: listPrice, confidence: 0.1 };
  }

  const latestOffer = offers[offers.length - 1];
  const maxOffer = Math.max(...offers);

  // Persona adjustments
  const personaMultiplier: Record<BuyerPersona, number> = {
    cooperative: 1.15,
    hard_bargainer: 1.08,
    aggressive: 1.05,
    manipulative: 1.03,
  };

  const multiplier = personaMultiplier[persona];

  // Base WTP estimate: buyer's true WTP is likely above their current offer
  const wtpLow = latestOffer;
  let wtpHigh = Math.min(maxOffer * multiplier, listPrice);

  // If offers are increasing, the buyer likely has more room
  if (trend === 'increasing' && offers.length >= 2) {
    const avgIncrement = (offers[offers.length - 1] - offers[0]) / (offers.length - 1);
    wtpHigh = Math.min(latestOffer + avgIncrement * 3, listPrice);
  }

  // Ensure wtpHigh >= wtpLow
  if (wtpHigh < wtpLow) wtpHigh = wtpLow;

  // Confidence rises with more data points
  const dataConfidence = Math.min(offers.length / 6, 1.0); // maxes at 6 rounds
  const trendBonus = trend === 'increasing' ? 0.1 : trend === 'stable' ? 0.05 : 0;
  const confidence = Math.min(0.3 + dataConfidence * 0.5 + trendBonus, 0.95);

  return {
    low: Math.round(wtpLow * 100) / 100,
    high: Math.round(wtpHigh * 100) / 100,
    confidence: Math.round(confidence * 100) / 100,
  };
}

function detectPatterns(offers: number[], listPrice: number): { name: string; description: string }[] {
  const detected: { name: string; description: string }[] = [];
  for (const detector of PATTERN_DETECTORS) {
    if (detector.detect(offers, listPrice)) {
      detected.push({ name: detector.name, description: detector.description });
    }
  }
  return detected;
}

function assessUrgency(
  offers: number[],
  trend: DrishtiBelief['offerTrend'],
  patterns: { name: string }[],
): DrishtiBelief['urgency'] {
  const hasDeadlinePressure = patterns.some((p) => p.name === 'deadline_pressure');
  if (hasDeadlinePressure) return 'high';

  if (trend === 'increasing' && offers.length >= 3) return 'medium';
  if (trend === 'stable' && offers.length >= 4) return 'medium';
  if (trend === 'decreasing') return 'low';

  return 'low';
}

// ---- Public API ----

export function analyze(input: DrishtiInput): DrishtiBelief {
  const { history, currentOffer, listPrice, persona } = input;

  // Extract the offer sequence
  const offers = history.map((r) => r.buyerOffer);
  if (currentOffer > 0 && (offers.length === 0 || offers[offers.length - 1] !== currentOffer)) {
    offers.push(currentOffer);
  }

  const trend = computeOfferTrend(offers);
  const concessionRate = computeConcessionRate(offers, listPrice);
  const wtpEstimate = estimateWTP(offers, listPrice, persona, trend);
  const patterns = detectPatterns(offers, listPrice);
  const urgency = assessUrgency(offers, trend, patterns);

  // Build observations
  const observations: string[] = [];

  if (offers.length >= 1) {
    observations.push(`Latest buyer offer: $${currentOffer} (${((currentOffer / listPrice) * 100).toFixed(1)}% of list price $${listPrice})`);
  }
  if (offers.length >= 2) {
    const movement = offers[offers.length - 1] - offers[0];
    observations.push(`Total offer movement: $${movement.toFixed(2)} over ${offers.length} round(s)`);
  }
  observations.push(`Offer trend: ${trend}`);
  observations.push(`Avg concession rate: ${(concessionRate * 100).toFixed(2)}% of list per round`);
  for (const p of patterns) {
    observations.push(`Pattern detected: ${p.name} — ${p.description}`);
  }
  observations.push(`Buyer persona: ${persona}`);

  const primaryPattern = patterns.length > 0 ? patterns[0].name : trend === 'increasing' ? 'progressive_concession' : 'unknown';

  return {
    estimatedWTP: wtpEstimate,
    pattern: primaryPattern,
    observations,
    urgency,
    offerTrend: trend,
    concessionRate,
  };
}

/** Build an AgentRecommendation record from a DrishtiBelief. */
export function toRecommendation(belief: DrishtiBelief): AgentRecommendation {
  return {
    agent: 'DRISHTI',
    action: `buyer_analysis:${belief.pattern}`,
    reasoning: `WTP estimated at $${belief.estimatedWTP.low}–$${belief.estimatedWTP.high} (confidence ${(belief.estimatedWTP.confidence * 100).toFixed(0)}%). Trend: ${belief.offerTrend}. Urgency: ${belief.urgency}. ${belief.observations.length} observation(s).`,
    confidence: belief.estimatedWTP.confidence,
    timestamp: new Date().toISOString(),
    data: {
      estimatedWTP: belief.estimatedWTP,
      pattern: belief.pattern,
      urgency: belief.urgency,
      offerTrend: belief.offerTrend,
      concessionRate: belief.concessionRate,
      observationCount: belief.observations.length,
    },
  };
}
