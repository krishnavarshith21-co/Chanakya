// ============================================================================
// TARKA — Adversarial Reasoning & Critique
// Challenges strategy assumptions, identifies unsupported conclusions,
// detects reliance on buyer claims, and recommends safer alternatives.
// ============================================================================

import type { AgentRecommendation } from '@/lib/types';
import type { NitiRecommendation } from './niti';
import type { DrishtiBelief } from './drishti';
import type { Claim } from './kavach';

// ---- Tarka-specific types ----

export interface CritiqueFlag {
  code: string;
  severity: 'info' | 'warning' | 'error';
  description: string;
  mitigation: string;
}

export interface TarkaResult {
  approved: boolean;
  flags: CritiqueFlag[];
  alternativeRecommendation?: string;
  riskLevel: 'low' | 'medium' | 'high';
  reasoning: string;
}

export interface TarkaInput {
  recommendation: NitiRecommendation;
  buyerBeliefs: DrishtiBelief;
  claims: Claim[];
  round: number;
  maxRounds: number;
}

// ---- Critique rules ----

function checkOverconfidence(rec: NitiRecommendation, beliefs: DrishtiBelief): CritiqueFlag | null {
  if (rec.confidence > 0.85 && beliefs.estimatedWTP.confidence < 0.5) {
    return {
      code: 'OVERCONFIDENT_STRATEGY',
      severity: 'warning',
      description: `Strategy confidence (${(rec.confidence * 100).toFixed(0)}%) is high but buyer WTP confidence is only ${(beliefs.estimatedWTP.confidence * 100).toFixed(0)}%. The recommendation may be over-fitted to limited data.`,
      mitigation: 'Consider a more cautious approach until more buyer data is available.',
    };
  }
  return null;
}

function checkUnverifiedClaims(rec: NitiRecommendation, claims: Claim[]): CritiqueFlag[] {
  const flags: CritiqueFlag[] = [];

  const unverified = claims.filter((c) => !c.verified);
  if (unverified.length > 0) {
    // Check if the strategy seems to accommodate unverified claims
    const competitorClaims = unverified.filter((c) => c.category === 'competitor_price');
    const budgetClaims = unverified.filter((c) => c.category === 'budget_limit');

    if (competitorClaims.length > 0 && (rec.strategy === 'moderate_concession' || rec.strategy === 'accept')) {
      flags.push({
        code: 'UNVERIFIED_COMPETITOR_CLAIM',
        severity: 'warning',
        description: `Strategy '${rec.strategy}' may be influenced by unverified competitor price claim(s): "${competitorClaims.map((c) => c.text).join('; ')}". These claims cannot be trusted.`,
        mitigation: 'Do not concede based on unverified competitor pricing. Hold price or add value instead.',
      });
    }

    if (budgetClaims.length > 0 && rec.strategy === 'moderate_concession') {
      flags.push({
        code: 'UNVERIFIED_BUDGET_CLAIM',
        severity: 'info',
        description: `Buyer claims budget limit: "${budgetClaims.map((c) => c.text).join('; ')}". This is a common negotiation tactic and cannot be verified.`,
        mitigation: 'Treat budget claims as negotiation signals, not constraints. Explore bundle alternatives.',
      });
    }
  }

  return flags;
}

function checkPrematureAcceptance(rec: NitiRecommendation, round: number, maxRounds: number): CritiqueFlag | null {
  const roundsLeft = maxRounds - round;
  if (rec.strategy === 'accept' && roundsLeft >= 3) {
    return {
      code: 'PREMATURE_ACCEPTANCE',
      severity: 'warning',
      description: `Recommending acceptance in round ${round}/${maxRounds} — ${roundsLeft} rounds remain. Buyer may be willing to go higher.`,
      mitigation: 'Consider holding or making a small concession to test if buyer will increase offer.',
    };
  }
  return null;
}

function checkTooAggressiveConcession(
  rec: NitiRecommendation,
  beliefs: DrishtiBelief,
): CritiqueFlag | null {
  if (
    rec.strategy === 'moderate_concession' &&
    beliefs.offerTrend === 'increasing' &&
    beliefs.concessionRate > 0
  ) {
    // If buyer is already moving up, we might not need to concede aggressively
    return {
      code: 'UNNECESSARY_CONCESSION',
      severity: 'info',
      description: `Buyer offers are trending upward (rate: ${(beliefs.concessionRate * 100).toFixed(1)}%/round). A moderate concession may give away margin unnecessarily — the buyer appears ready to concede more.`,
      mitigation: 'Consider a small concession or hold instead to let buyer continue closing the gap.',
    };
  }
  return null;
}

function checkEndgameRisk(rec: NitiRecommendation, round: number, maxRounds: number): CritiqueFlag | null {
  const roundsLeft = maxRounds - round;
  if (rec.strategy === 'hold' && roundsLeft <= 1) {
    return {
      code: 'ENDGAME_HOLD_RISK',
      severity: 'warning',
      description: `Holding in the final round(s) risks losing the deal entirely. Only ${roundsLeft} round(s) remain.`,
      mitigation: 'Consider a final offer or accept if the current offer is above minimum.',
    };
  }
  return null;
}

function checkStrategyConsistency(rec: NitiRecommendation, beliefs: DrishtiBelief): CritiqueFlag | null {
  if (rec.strategy === 'ask_preference' && beliefs.pattern !== 'unknown' && beliefs.estimatedWTP.confidence > 0.6) {
    return {
      code: 'UNNECESSARY_INFO_GATHERING',
      severity: 'info',
      description: `Recommending info gathering but buyer pattern ('${beliefs.pattern}') is already identified with ${(beliefs.estimatedWTP.confidence * 100).toFixed(0)}% confidence.`,
      mitigation: 'Enough data may already be available to make a direct pricing move.',
    };
  }
  return null;
}

// ---- Public API ----

export function critique(params: TarkaInput): TarkaResult {
  const { recommendation, buyerBeliefs, claims, round, maxRounds } = params;

  const flags: CritiqueFlag[] = [];

  // Run all critique checks
  const overconfidence = checkOverconfidence(recommendation, buyerBeliefs);
  if (overconfidence) flags.push(overconfidence);

  flags.push(...checkUnverifiedClaims(recommendation, claims));

  const premature = checkPrematureAcceptance(recommendation, round, maxRounds);
  if (premature) flags.push(premature);

  const aggressive = checkTooAggressiveConcession(recommendation, buyerBeliefs);
  if (aggressive) flags.push(aggressive);

  const endgame = checkEndgameRisk(recommendation, round, maxRounds);
  if (endgame) flags.push(endgame);

  const consistency = checkStrategyConsistency(recommendation, buyerBeliefs);
  if (consistency) flags.push(consistency);

  // Determine overall risk level
  const errorCount = flags.filter((f) => f.severity === 'error').length;
  const warningCount = flags.filter((f) => f.severity === 'warning').length;

  let riskLevel: TarkaResult['riskLevel'];
  if (errorCount > 0) {
    riskLevel = 'high';
  } else if (warningCount >= 2) {
    riskLevel = 'high';
  } else if (warningCount === 1) {
    riskLevel = 'medium';
  } else {
    riskLevel = 'low';
  }

  // Approve unless risk is high
  const approved = riskLevel !== 'high';

  // Build alternative recommendation if not approved
  let alternativeRecommendation: string | undefined;
  if (!approved) {
    if (flags.some((f) => f.code === 'PREMATURE_ACCEPTANCE')) {
      alternativeRecommendation = 'Hold or make a small concession instead of accepting. Test buyer ceiling.';
    } else if (flags.some((f) => f.code === 'UNVERIFIED_COMPETITOR_CLAIM')) {
      alternativeRecommendation = 'Ignore unverified claims. Hold price and emphasize unique value proposition.';
    } else if (flags.some((f) => f.code === 'ENDGAME_HOLD_RISK')) {
      alternativeRecommendation = 'Make a final offer at a reasonable concession to avoid deal collapse.';
    } else {
      alternativeRecommendation = 'Revert to a more conservative strategy with smaller concessions.';
    }
  }

  // Build reasoning summary
  const reasoning =
    flags.length === 0
      ? `Strategy '${recommendation.strategy}' at $${recommendation.recommendedPrice} passes all adversarial checks. No concerns identified.`
      : `Identified ${flags.length} issue(s) (${errorCount} error, ${warningCount} warning, ${flags.length - errorCount - warningCount} info). ` +
        `Risk level: ${riskLevel}. ${approved ? 'Approved with notes.' : 'Blocked — alternative recommended.'}`;

  return {
    approved,
    flags,
    alternativeRecommendation,
    riskLevel,
    reasoning,
  };
}

/** Build an AgentRecommendation record from a TarkaResult. */
export function toRecommendation(result: TarkaResult): AgentRecommendation {
  return {
    agent: 'TARKA',
    action: result.approved ? `critique:approved:${result.riskLevel}` : `critique:blocked:${result.riskLevel}`,
    reasoning: result.reasoning,
    confidence: result.approved ? 0.85 : 0.9,
    timestamp: new Date().toISOString(),
    data: {
      approved: result.approved,
      riskLevel: result.riskLevel,
      flagCount: result.flags.length,
      flags: result.flags.map((f) => ({ code: f.code, severity: f.severity })),
      alternativeRecommendation: result.alternativeRecommendation,
    },
  };
}
