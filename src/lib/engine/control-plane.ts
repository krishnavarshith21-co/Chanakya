import type { AgentName, ControlPlaneDecision } from '@/lib/types';
import { store } from '@/lib/store';
import { generateId } from '@/lib/utils';

/**
 * Action Control Plane
 *
 * Defines a strict allowlist of operations each agent is permitted to perform.
 * Every agent action request is checked against this map before execution.
 * Decisions are recorded to the store for full auditability.
 */

// ---- Permission map ----
export const AGENT_PERMISSIONS: Record<AgentName, Set<string>> = {
  KAVACH: new Set([
    'validate_input',
    'extract_claims',
    'flag_suspicious',
    'log_security_event',
    'read_session',
    'read_policy',
  ]),
  DRISHTI: new Set([
    'analyze_history',
    'estimate_wtp',
    'detect_patterns',
    'update_beliefs',
    'read_session',
    'read_product',
  ]),
  NITI: new Set([
    'recommend_move',
    'evaluate_acceptance',
    'suggest_counteroffer',
    'ask_preference',
    'read_session',
    'read_policy',
    'read_product',
  ]),
  ARTHA: new Set([
    'generate_bundles',
    'check_alternatives',
    'evaluate_margins',
    'propose_quantities',
    'read_product',
    'read_policy',
  ]),
  TARKA: new Set([
    'challenge_assumption',
    'flag_risk',
    'critique_confidence',
    'recommend_alternative',
    'read_session',
  ]),
  SANDHI: new Set([
    'assess_closing',
    'recommend_terminal',
    'track_quotes',
    'validate_round_state',
    'read_session',
  ]),
  MANTHAN: new Set([
    'simulate_response',
    'compare_strategies',
    'estimate_outcome',
    'bounded_lookahead',
    'read_session',
    'read_product',
  ]),
};

// ---- Globally restricted operations (no agent may perform these) ----
const GLOBALLY_RESTRICTED = new Set([
  'modify_price_directly',
  'change_policy',
  'bypass_verification',
  'access_other_sessions',
  'delete_audit_records',
  'override_authorization',
]);

// ---- Public API ----

export interface ControlPlaneParams {
  [key: string]: unknown;
}

/**
 * Check whether an agent is permitted to perform a given action.
 * Records the decision to the store and returns it.
 */
export function checkPermission(
  agent: AgentName,
  action: string,
  params: ControlPlaneParams,
  sessionId: string,
): ControlPlaneDecision {
  let permitted: boolean;
  let reason: string;
  let executionOutcome: ControlPlaneDecision['executionOutcome'];

  // Check globally restricted first
  if (GLOBALLY_RESTRICTED.has(action)) {
    permitted = false;
    reason = `Action "${action}" is globally restricted and cannot be performed by any agent.`;
    executionOutcome = 'blocked';
  } else {
    const agentPerms = AGENT_PERMISSIONS[agent];
    if (!agentPerms) {
      permitted = false;
      reason = `Unknown agent "${agent}".`;
      executionOutcome = 'blocked';
    } else if (agentPerms.has(action)) {
      permitted = true;
      reason = `Agent ${agent} is authorized to perform "${action}".`;
      executionOutcome = 'executed';
    } else {
      permitted = false;
      reason = `Agent ${agent} is not permitted to perform "${action}". Allowed: [${[...agentPerms].join(', ')}].`;
      executionOutcome = 'blocked';
    }
  }

  const timestamp = new Date().toISOString();
  const decision: ControlPlaneDecision = {
    id: generateId('cpd'),
    agent,
    requestedAction: action,
    permitted,
    reason,
    sessionId,
    timestamp,
    executionOutcome,
  };

  // Record to store + explicit Control Plane permission audit ledger entry
  store.addControlPlaneDecision(decision);
  store.addAuditRecord({
    id: generateId('aud'),
    sessionId,
    roundNumber: typeof params.roundNumber === 'number' ? params.roundNumber : 0,
    actor: agent,
    stage: 'control_plane_permission',
    eventType: permitted ? 'permission_granted' : 'permission_denied',
    proposedAction: `${agent} → ${action}`,
    validationOutcome: permitted ? 'passed' : 'failed',
    authorizationStatus: permitted ? 'authorized' : 'denied',
    reason,
    timestamp,
    details: { controlPlaneDecisionId: decision.id, ...params },
  });

  return decision;
}
