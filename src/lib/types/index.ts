// ---- User & Auth ----
export interface User {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  preferences: UserPreferences;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  animationIntensity: 'full' | 'reduced' | 'none';
  reducedMotion: boolean;
  notifications: boolean;
  defaultMode?: NegotiationMode;
  autoSimulateManthan?: boolean;
}

// ---- Products ----
export interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  listPrice: number;
  minPrice: number;
  unitCost?: number;
  stock: number;
  imageUrl?: string;
  bundleEligible: boolean;
  tags: string[];
  specs?: string[];
}

// ---- Policies ----
export interface StorePolicy {
  id: string;
  version: number;
  maxDiscountPercent: number;
  minMarginPercent: number;
  maxQuantityPerOrder: number;
  bundleDiscountCap: number;
  updatedAt: string;
  updatedBy: string;
  categories: Record<string, CategoryPolicy>;
}

export interface CategoryPolicy {
  category: string;
  maxDiscountPercent: number;
  minMarginPercent: number;
  maxQuantityPerOrder: number;
}

// ---- Negotiation ----
export type BuyerPersona = 'cooperative' | 'hard_bargainer' | 'aggressive' | 'manipulative';
export type NegotiationMode = 'standard' | 'aggressive' | 'conservative';
export type NegotiationStatus = 'active' | 'paused' | 'completed' | 'failed' | 'expired' | 'cancelled';
export type RoundStatus = 'buyer_turn' | 'processing' | 'seller_turn' | 'completed';

export interface NegotiationRequest {
  title: string;
  productId: string;
  quantity: number;
  buyerStartingOffer: number;
  buyerMessage?: string;
  buyerPersona: BuyerPersona;
  mode: NegotiationMode;
  maxRounds: number;
  notes?: string;
}

export interface NegotiationSession {
  id: string;
  userId: string;
  title: string;
  productId: string;
  quantity: number;
  buyerPersona: BuyerPersona;
  mode: NegotiationMode;
  maxRounds: number;
  currentRound: number;
  status: NegotiationStatus;
  rounds: NegotiationRound[];
  notes?: string;
  isDemoData?: boolean;
  createdAt: string;
  updatedAt: string;
  finalOutcome?: NegotiationOutcome;
}

export interface NegotiationRound {
  roundNumber: number;
  buyerOffer: number;
  buyerMessage: string;
  suggestedPrice?: number;
  sellerQuote?: number;
  sellerMessage?: string;
  strategy?: string;
  termsChanged?: boolean;
  agentRecommendations: AgentRecommendation[];
  authorizationId?: string;
  authorizationStatus: 'pending' | 'authorized' | 'denied';
  policyCheckResults?: PolicyCheckResult[];
  recoveryEvents?: string[];
  status: RoundStatus;
  timestamp: string;
}

export interface NegotiationOutcome {
  accepted: boolean;
  finalPrice?: number;
  totalValue?: number;
  marginRetained?: number;
  rounds: number;
  reason: string;
}

// ---- Agents ----
export type AgentName = 'KAVACH' | 'DRISHTI' | 'NITI' | 'ARTHA' | 'TARKA' | 'SANDHI' | 'MANTHAN';
export type AgentStatus = 'idle' | 'analyzing' | 'proposing' | 'reviewing' | 'waiting' | 'completed' | 'failed';

export interface AgentRecommendation {
  agent: AgentName;
  action: string;
  reasoning: string;
  confidence: number;
  timestamp: string;
  data?: Record<string, unknown>;
}

export interface AgentState {
  name: AgentName;
  status: AgentStatus;
  lastAction?: string;
  lastTimestamp?: string;
}

// ---- Authorization ----
export interface Authorization {
  id: string;
  sessionId: string;
  roundNumber: number;
  quoteAmount: number;
  quantity: number;
  productId: string;
  status: 'active' | 'consumed' | 'expired' | 'invalidated';
  createdAt: string;
  consumedAt?: string;
  reason?: string;
}

// ---- Security ----
export interface SecurityEvent {
  id: string;
  sessionId?: string;
  type: 'prompt_injection' | 'unauthorized_action' | 'policy_violation' | 'suspicious_input' | 'replay_attempt' | 'boundary_violation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  agent: AgentName | 'system';
  description: string;
  details: Record<string, unknown>;
  blocked: boolean;
  timestamp: string;
}

// ---- Audit ----
export type AuditStage =
  | 'inbound_validation'
  | 'control_plane_permission'
  | 'outgoing_verification'
  | 'final_authorization'
  | 'policy_governance'
  | 'session_lifecycle';

export interface AuditRecord {
  id: string;
  sessionId: string;
  roundNumber: number;
  actor: AgentName | 'VERIFIER' | 'GATEWAY' | 'system' | 'user' | 'buyer';
  stage?: AuditStage;
  eventType: string;
  proposedAction: string;
  validationOutcome: 'passed' | 'failed' | 'skipped';
  authorizationStatus: 'authorized' | 'denied' | 'not_required';
  reason?: string;
  productId?: string;
  quantity?: number;
  quoteAmount?: number;
  policyVersion?: number;
  sequence?: number;
  timestamp: string;
  relatedQuoteId?: string;
  details?: Record<string, unknown>;
}

// ---- Control Plane ----
export interface ControlPlaneDecision {
  id: string;
  agent: AgentName;
  requestedAction: string;
  permitted: boolean;
  reason: string;
  sessionId: string;
  timestamp: string;
  executionOutcome: 'executed' | 'blocked' | 'error';
}

// ---- Policy Check ----
export interface PolicyCheckResult {
  check: string;
  passed: boolean;
  details: string;
  value?: number;
  limit?: number;
}

// ---- Metrics ----
export interface DashboardMetrics {
  totalNegotiations: number;
  completedDeals: number;
  acceptedDeals: number;
  declinedDeals: number;
  closedSessions: number;
  activeSessions: number;
  pausedSessions: number;
  timedOutSessions: number;
  cancelledSessions: number;
  dealCompletionRate: number;
  overallDealRate: number;
  marginRetained: number;
  authorizedOffers: number;
  deniedOffers: number;
  blockedActions: number;
  uniqueBlockedAttempts: number;
  promptInjectionDetections: number;
  securityBlockedEvents: number;
  controlPlaneDenials: number;
  quoteVerificationFailures: number;
  tokenReplayRejections: number;
  avgRounds: number;
  avgRoundsCompleted: number;
  avgRoundsAll: number;
}

// ---- Simulation ----
export interface SimulationRun {
  id: string;
  persona: BuyerPersona;
  productId: string;
  quantity: number;
  startingOffer: number;
  mode: NegotiationMode;
  presetName?: string;
  results?: SimulationResult;
  status: 'pending' | 'running' | 'completed' | 'failed';
  createdAt: string;
}

export interface SimulationResult {
  rounds: NegotiationRound[];
  outcome: NegotiationOutcome;
  strategyUsed: string;
  policyViolations: number;
  blockedActions: number;
  agentMetrics: Record<AgentName, { executionTimeMs: number; actions: number }>;
}

// ---- Agent Info ----
export interface AgentInfo {
  name: AgentName;
  fullName: string;
  purpose: string;
  color: string;
  icon: string;
  inputTypes: string[];
  outputTypes: string[];
  allowedOps: string[];
  restrictedOps: string[];
  dependencies: AgentName[];
  fallbackBehavior: string;
}

export const AGENT_INFO: AgentInfo[] = [
  {
    name: 'KAVACH',
    fullName: 'Security & Protocol Intelligence',
    purpose: 'Validates incoming messages, extracts structured buyer actions, isolates untrusted claims, identifies suspicious instructions, and tracks security events.',
    color: '#D9666B',
    icon: 'Shield',
    inputTypes: ['Raw buyer message', 'Session context'],
    outputTypes: ['Validated event', 'Claim ledger', 'Security flags'],
    allowedOps: ['validate_input', 'extract_claims', 'flag_suspicious', 'log_security_event'],
    restrictedOps: ['modify_price_directly', 'change_policy', 'authorize_deal', 'access_other_sessions'],
    dependencies: [],
    fallbackBehavior: 'Quarantines malformed payloads and falls back to strict regex-based structural parsing without trusting free text.',
  },
  {
    name: 'DRISHTI',
    fullName: 'Buyer Behavior Intelligence',
    purpose: 'Analyzes negotiation history, estimates buyer willingness-to-pay, tracks offer changes, evaluates preferences, and detects bargaining patterns.',
    color: '#34C6BA',
    icon: 'Eye',
    inputTypes: ['Validated event', 'Negotiation history', 'Buyer profile'],
    outputTypes: ['Buyer-belief distribution', 'Confidence indicators', 'Behavioral observations'],
    allowedOps: ['analyze_history', 'estimate_wtp', 'detect_patterns', 'update_beliefs'],
    restrictedOps: ['modify_price_directly', 'change_policy', 'authorize_deal', 'trust_competitor_claims'],
    dependencies: ['KAVACH'],
    fallbackBehavior: 'Defaults to conservative midpoint WTP band [latestOffer, listPrice] with low confidence.',
  },
  {
    name: 'NITI',
    fullName: 'Negotiation Strategy Intelligence',
    purpose: 'Evaluates permitted moves, recommends counteroffers, chooses between holding and conceding, and manages negotiation objectives.',
    color: '#C9A66B',
    icon: 'Brain',
    inputTypes: ['Buyer beliefs', 'Policy constraints', 'Round context'],
    outputTypes: ['Strategy recommendation', 'Counteroffer suggestion', 'Move evaluation'],
    allowedOps: ['recommend_move', 'evaluate_acceptance', 'suggest_counteroffer', 'ask_preference'],
    restrictedOps: ['finalize_price', 'change_policy', 'bypass_verification', 'grant_unauthorized_discount'],
    dependencies: ['KAVACH', 'DRISHTI'],
    fallbackBehavior: 'Reverts to deterministic linear concession schedule bounded strictly by minPrice and maxDiscountPercent.',
  },
  {
    name: 'ARTHA',
    fullName: 'Economic & Bundle Intelligence',
    purpose: 'Generates relevant bundles, evaluates stock-compatible alternatives, explores quantities, and proposes margin-preserving alternatives.',
    color: '#4FC29A',
    icon: 'Package',
    inputTypes: ['Product catalog', 'Buyer preferences', 'Stock data'],
    outputTypes: ['Bundle proposals', 'Alternative products', 'Quantity recommendations'],
    allowedOps: ['generate_bundles', 'check_alternatives', 'evaluate_margins', 'propose_quantities'],
    restrictedOps: ['modify_price_directly', 'change_stock', 'authorize_deal', 'bypass_margin_check'],
    dependencies: ['KAVACH', 'DRISHTI'],
    fallbackBehavior: 'Disables bundle upsells and enforces single-SKU stock validation.',
  },
  {
    name: 'TARKA',
    fullName: 'Adversarial Reasoning & Critique',
    purpose: 'Challenges strategy assumptions, identifies unsupported conclusions, detects reliance on buyer claims, and recommends safer alternatives.',
    color: '#E4B460',
    icon: 'AlertTriangle',
    inputTypes: ['Strategy recommendation', 'Agent outputs', 'Evidence base'],
    outputTypes: ['Critique report', 'Risk flags', 'Alternative recommendations'],
    allowedOps: ['challenge_assumption', 'flag_risk', 'critique_confidence', 'recommend_alternative'],
    restrictedOps: ['modify_price_directly', 'change_policy', 'grant_privileges', 'override_verification'],
    dependencies: ['NITI', 'ARTHA'],
    fallbackBehavior: 'Applies mandatory hold/small-concession safety clamp when critique evaluation is unavailable.',
  },
  {
    name: 'SANDHI',
    fullName: 'Closing & Endgame Intelligence',
    purpose: 'Tracks rounds, monitors active quotes, recommends terminal actions, and prevents invalid post-terminal interactions.',
    color: '#E3C68F',
    icon: 'Handshake',
    inputTypes: ['Round status', 'Quote state', 'Session timeline'],
    outputTypes: ['Terminal recommendation', 'Round assessment', 'Closure status'],
    allowedOps: ['assess_closing', 'recommend_terminal', 'track_quotes', 'validate_round_state'],
    restrictedOps: ['modify_price_directly', 'authorize_deal', 'bypass_round_limit', 'reopen_closed_session'],
    dependencies: ['NITI'],
    fallbackBehavior: 'Enforces strict round-horizon termination: accept if offer >= minPrice on final round, else reject.',
  },
  {
    name: 'MANTHAN',
    fullName: 'Counterfactual Simulation Intelligence',
    purpose: 'Simulates possible buyer responses, compares strategic alternatives, estimates expected outcomes, and supports bounded lookahead.',
    color: '#7D909D',
    icon: 'FlaskConical',
    inputTypes: ['Current state', 'Strategy candidates', 'Buyer model'],
    outputTypes: ['Simulation results', 'Outcome rankings', 'Confidence scores'],
    allowedOps: ['simulate_response', 'compare_strategies', 'estimate_outcome', 'bounded_lookahead'],
    restrictedOps: ['modify_price_directly', 'change_policy', 'authorize_deal', 'exceed_compute_budget'],
    dependencies: ['DRISHTI', 'NITI'],
    fallbackBehavior: 'Optional agent: when budget is exceeded or disabled, orchestrator continues smoothly with NITI + TARKA deterministic path.',
  },
];
