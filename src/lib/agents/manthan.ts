// ============================================================================
// MANTHAN — Counterfactual Simulation Intelligence
// Simulates possible buyer responses, compares strategic alternatives,
// estimates expected outcomes, and supports bounded lookahead.
// ============================================================================

import type { BuyerPersona, AgentRecommendation } from '@/lib/types';

// ---- Manthan-specific types ----

export interface SimulationOutcome {
  strategy: string;
  projectedRounds: SimulatedRound[];
  expectedFinalPrice: number;
  dealProbability: number; // 0–1
  score: number; // composite score for ranking
}

export interface SimulatedRound {
  round: number;
  sellerAction: string;
  sellerPrice: number;
  buyerResponse: string;
  buyerCounterOffer: number;
}

export interface ManthanResult {
  simulations: SimulationOutcome[];
  bestStrategy: string;
  confidence: number;
  computeBudgetUsed: number; // iterations consumed
}

export interface ManthanInput {
  currentState: {
    round: number;
    maxRounds: number;
    currentOffer: number;
    listPrice: number;
    minPrice: number;
    sellerLastQuote: number;
  };
  strategies: string[];
  buyerPersona: BuyerPersona;
  maxIterations: number;
}

// ---- Persona behavior models (deterministic) ----

interface PersonaModel {
  /** How much the buyer moves up per round as fraction of remaining gap */
  concessionFraction: number;
  /** Probability of accepting at or below their WTP */
  acceptanceThreshold: number;
  /** Whether the buyer retaliates to holds by dropping */
  retaliatesOnHold: boolean;
  /** Base WTP multiplier (applied to list price) */
  wtpMultiplier: number;
}

const PERSONA_MODELS: Record<BuyerPersona, PersonaModel> = {
  cooperative: {
    concessionFraction: 0.25,
    acceptanceThreshold: 0.9,
    retaliatesOnHold: false,
    wtpMultiplier: 0.85,
  },
  hard_bargainer: {
    concessionFraction: 0.1,
    acceptanceThreshold: 0.78,
    retaliatesOnHold: false,
    wtpMultiplier: 0.75,
  },
  aggressive: {
    concessionFraction: 0.08,
    acceptanceThreshold: 0.72,
    retaliatesOnHold: true,
    wtpMultiplier: 0.65,
  },
  manipulative: {
    concessionFraction: 0.05,
    acceptanceThreshold: 0.68,
    retaliatesOnHold: true,
    wtpMultiplier: 0.6,
  },
};

// ---- Strategy action models ----

interface StrategyAction {
  priceMultiplier: number; // applied to gap between current seller price and min
  label: string;
}

const STRATEGY_ACTIONS: Record<string, StrategyAction> = {
  hold: { priceMultiplier: 0, label: 'Hold price' },
  small_concession: { priceMultiplier: 0.05, label: 'Small concession' },
  moderate_concession: { priceMultiplier: 0.12, label: 'Moderate concession' },
  counter_with_value: { priceMultiplier: 0.03, label: 'Counter with value emphasis' },
  final_offer: { priceMultiplier: 0.2, label: 'Final offer' },
  accept: { priceMultiplier: 0, label: 'Accept current offer' },
  ask_preference: { priceMultiplier: 0, label: 'Ask buyer preference' },
};

// ---- Simulation engine ----

const MAX_TOTAL_ITERATIONS = 50;
const LOOKAHEAD_ROUNDS = 3;

function simulateStrategy(
  strategy: string,
  state: ManthanInput['currentState'],
  persona: BuyerPersona,
  iterationBudget: number,
): { outcome: SimulationOutcome; iterationsUsed: number } {
  const model = PERSONA_MODELS[persona];
  const action = STRATEGY_ACTIONS[strategy] || STRATEGY_ACTIONS['hold'];
  const buyerWTP = state.listPrice * model.wtpMultiplier;

  const projectedRounds: SimulatedRound[] = [];
  let currentSellerPrice = state.sellerLastQuote || state.listPrice;
  let currentBuyerOffer = state.currentOffer;
  let iterationsUsed = 0;
  let dealMade = false;
  const roundsToSimulate = Math.min(LOOKAHEAD_ROUNDS, state.maxRounds - state.round);

  for (let i = 0; i < roundsToSimulate && iterationsUsed < iterationBudget; i++) {
    iterationsUsed++;

    // Seller action
    const sellerGap = currentSellerPrice - state.minPrice;
    const concessionAmount = sellerGap * action.priceMultiplier;
    const newSellerPrice = Math.max(state.minPrice, currentSellerPrice - concessionAmount);

    // Buyer response (deterministic based on persona model)
    const buyerGap = newSellerPrice - currentBuyerOffer;
    let buyerMove: number;

    if (strategy === 'hold' && model.retaliatesOnHold) {
      // Aggressive/manipulative buyers may not move when seller holds
      buyerMove = buyerGap * model.concessionFraction * 0.3;
    } else if (strategy === 'accept') {
      // If we accept, deal is done
      dealMade = true;
      projectedRounds.push({
        round: state.round + i + 1,
        sellerAction: 'Accept offer',
        sellerPrice: currentBuyerOffer,
        buyerResponse: 'Deal accepted',
        buyerCounterOffer: currentBuyerOffer,
      });
      break;
    } else {
      buyerMove = buyerGap * model.concessionFraction;
    }

    const newBuyerOffer = Math.min(currentBuyerOffer + buyerMove, buyerWTP);

    // Check if deal closes
    if (newBuyerOffer >= newSellerPrice) {
      dealMade = true;
      const meetingPrice = Math.round(((newBuyerOffer + newSellerPrice) / 2) * 100) / 100;
      projectedRounds.push({
        round: state.round + i + 1,
        sellerAction: action.label,
        sellerPrice: Math.round(newSellerPrice * 100) / 100,
        buyerResponse: 'Accepts at meeting price',
        buyerCounterOffer: meetingPrice,
      });
      break;
    }

    projectedRounds.push({
      round: state.round + i + 1,
      sellerAction: action.label,
      sellerPrice: Math.round(newSellerPrice * 100) / 100,
      buyerResponse: `Counter-offers at $${Math.round(newBuyerOffer * 100) / 100}`,
      buyerCounterOffer: Math.round(newBuyerOffer * 100) / 100,
    });

    currentSellerPrice = newSellerPrice;
    currentBuyerOffer = newBuyerOffer;
  }

  // Compute outcome metrics
  const lastRound = projectedRounds[projectedRounds.length - 1];
  const expectedFinalPrice = lastRound ? lastRound.buyerCounterOffer : state.currentOffer;

  // Deal probability
  const convergenceRate = state.listPrice > 0 ? 1 - Math.abs(expectedFinalPrice - state.minPrice) / state.listPrice : 0;
  const dealProbability = dealMade ? 0.95 : Math.min(convergenceRate * model.acceptanceThreshold, 0.9);

  // Composite score: balance between deal probability and price achieved
  const priceScore = state.listPrice > 0 ? (expectedFinalPrice - state.minPrice) / (state.listPrice - state.minPrice) : 0;
  const score = Math.round((dealProbability * 0.4 + Math.max(0, priceScore) * 0.6) * 100) / 100;

  return {
    outcome: {
      strategy,
      projectedRounds,
      expectedFinalPrice: Math.round(expectedFinalPrice * 100) / 100,
      dealProbability: Math.round(dealProbability * 100) / 100,
      score,
    },
    iterationsUsed,
  };
}

// ---- Public API ----

export function simulate(params: ManthanInput): ManthanResult {
  const { currentState, strategies, buyerPersona, maxIterations } = params;

  const iterationCap = Math.min(maxIterations, MAX_TOTAL_ITERATIONS);
  const perStrategyBudget = Math.floor(iterationCap / Math.max(strategies.length, 1));

  const simulations: SimulationOutcome[] = [];
  let totalIterations = 0;

  for (const strategy of strategies) {
    if (totalIterations >= iterationCap) break;

    const remaining = iterationCap - totalIterations;
    const budget = Math.min(perStrategyBudget, remaining);

    try {
      const { outcome, iterationsUsed } = simulateStrategy(strategy, currentState, buyerPersona, budget);
      simulations.push(outcome);
      totalIterations += iterationsUsed;
    } catch {
      // Graceful fallback on any simulation error
      simulations.push({
        strategy,
        projectedRounds: [],
        expectedFinalPrice: currentState.currentOffer,
        dealProbability: 0.5,
        score: 0.3,
      });
      totalIterations += 1;
    }
  }

  // Rank by score
  simulations.sort((a, b) => b.score - a.score);
  const bestStrategy = simulations.length > 0 ? simulations[0].strategy : strategies[0] || 'hold';

  // Confidence based on simulation quality
  const scoreSpread = simulations.length >= 2 ? simulations[0].score - simulations[simulations.length - 1].score : 0;
  const confidence = Math.min(0.5 + scoreSpread * 0.5 + (totalIterations / iterationCap) * 0.2, 0.95);

  return {
    simulations,
    bestStrategy,
    confidence: Math.round(confidence * 100) / 100,
    computeBudgetUsed: totalIterations,
  };
}

/** Build an AgentRecommendation record from a ManthanResult. */
export function toRecommendation(result: ManthanResult): AgentRecommendation {
  const best = result.simulations.find((s) => s.strategy === result.bestStrategy);
  return {
    agent: 'MANTHAN',
    action: `simulation:best=${result.bestStrategy}`,
    reasoning: `Simulated ${result.simulations.length} strategies using ${result.computeBudgetUsed} iterations. Best: '${result.bestStrategy}' (score ${best?.score ?? 'N/A'}, deal probability ${((best?.dealProbability ?? 0) * 100).toFixed(0)}%, expected price $${best?.expectedFinalPrice ?? 'N/A'}).`,
    confidence: result.confidence,
    timestamp: new Date().toISOString(),
    data: {
      bestStrategy: result.bestStrategy,
      simulationCount: result.simulations.length,
      computeBudgetUsed: result.computeBudgetUsed,
      topStrategies: result.simulations.slice(0, 3).map((s) => ({
        strategy: s.strategy,
        score: s.score,
        expectedPrice: s.expectedFinalPrice,
        dealProbability: s.dealProbability,
      })),
    },
  };
}
