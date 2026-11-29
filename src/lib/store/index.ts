import type {
  Product,
  StorePolicy,
  NegotiationSession,
  SecurityEvent,
  AuditRecord,
  ControlPlaneDecision,
  Authorization,
  SimulationRun,
  DashboardMetrics,
  AgentState,
  AgentName,
} from '@/lib/types';
import { AGENT_INFO } from '@/lib/types';
import { SEED_PRODUCTS } from './seed-data';

const KEYS = {
  products: 'chanakya_products',
  policy: 'chanakya_policy',
  negotiations: 'chanakya_negotiations',
  security: 'chanakya_security_events',
  audit: 'chanakya_audit_records',
  controlPlane: 'chanakya_control_plane',
  authorizations: 'chanakya_authorizations',
  simulations: 'chanakya_simulations',
  agentStates: 'chanakya_agent_states',
  demoSeeded: 'chanakya_demo_seeded_v2',
  auditSeq: 'chanakya_audit_seq',
} as const;

let memorySeqCounter = 0;
function nextSequence(): number {
  memorySeqCounter += 1;
  if (typeof window === 'undefined') return memorySeqCounter;
  try {
    const prev = Number(localStorage.getItem(KEYS.auditSeq) ?? '0') || 0;
    const next = Math.max(prev + 1, memorySeqCounter);
    localStorage.setItem(KEYS.auditSeq, String(next));
    return next;
  } catch {
    return memorySeqCounter;
  }
}

const DEFAULT_POLICY: StorePolicy = {
  id: 'policy_default_v1',
  version: 1,
  maxDiscountPercent: 25,
  minMarginPercent: 15,
  maxQuantityPerOrder: 50,
  bundleDiscountCap: 30,
  updatedAt: '2026-11-01T00:00:00.000Z',
  updatedBy: 'system',
  categories: {
    servers: {
      category: 'servers',
      maxDiscountPercent: 25,
      minMarginPercent: 20,
      maxQuantityPerOrder: 10,
    },
    hardware: {
      category: 'hardware',
      maxDiscountPercent: 25,
      minMarginPercent: 18,
      maxQuantityPerOrder: 20,
    },
    software: {
      category: 'software',
      maxDiscountPercent: 30,
      minMarginPercent: 25,
      maxQuantityPerOrder: 100,
    },
    services: {
      category: 'services',
      maxDiscountPercent: 20,
      minMarginPercent: 25,
      maxQuantityPerOrder: 25,
    },
  },
};

function defaultAgentStates(): AgentState[] {
  return AGENT_INFO.map((a) => ({
    name: a.name,
    status: 'idle',
  }));
}

function load<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function save<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

export class AppStore {
  // ---- Products ----
  getProducts(): Product[] {
    let products = load<Product[]>(KEYS.products);
    if (!products || products.length === 0) {
      products = [...SEED_PRODUCTS];
      save(KEYS.products, products);
    }
    return products;
  }

  getProduct(id: string): Product | undefined {
    return this.getProducts().find((p) => p.id === id);
  }

  updateProduct(id: string, updates: Partial<Product>): Product | undefined {
    const products = this.getProducts();
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    products[idx] = { ...products[idx], ...updates, id };
    save(KEYS.products, products);
    return products[idx];
  }

  // ---- Policy ----
  getPolicy(): StorePolicy {
    return load<StorePolicy>(KEYS.policy) ?? { ...DEFAULT_POLICY };
  }

  updatePolicy(updates: Partial<StorePolicy>, updatedBy = 'operator'): StorePolicy {
    const current = this.getPolicy();
    const policy: StorePolicy = {
      ...current,
      ...updates,
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
      updatedBy,
    };
    save(KEYS.policy, policy);
    return policy;
  }

  // ---- Negotiations ----
  getNegotiations(userId?: string): NegotiationSession[] {
    const all = (load<NegotiationSession[]>(KEYS.negotiations) ?? []).filter(
      (n) => !n.id.startsWith('sim_'),
    );
    const filtered = userId ? all.filter((n) => n.userId === userId) : all;
    return filtered.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  getNegotiation(id: string, userId?: string): NegotiationSession | undefined {
    const found = (load<NegotiationSession[]>(KEYS.negotiations) ?? []).find((n) => n.id === id);
    if (!found) return undefined;
    if (userId && found.userId !== userId) return undefined;
    return found;
  }

  saveNegotiation(session: NegotiationSession): NegotiationSession {
    const updated = { ...session, updatedAt: new Date().toISOString() };
    // Keep synthetic Simulation Lab sessions out of operational negotiation lists & KPI denominators.
    if (session.id.startsWith('sim_')) {
      return updated;
    }
    const all = load<NegotiationSession[]>(KEYS.negotiations) ?? [];
    const idx = all.findIndex((n) => n.id === session.id);
    if (idx >= 0) {
      all[idx] = updated;
    } else {
      all.unshift(updated);
    }
    save(KEYS.negotiations, all);
    return updated;
  }

  createNegotiation(session: NegotiationSession): NegotiationSession {
    return this.saveNegotiation(session);
  }

  updateNegotiation(id: string, updates: Partial<NegotiationSession>): NegotiationSession | undefined {
    const all = load<NegotiationSession[]>(KEYS.negotiations) ?? [];
    const idx = all.findIndex((n) => n.id === id);
    if (idx === -1) return undefined;
    all[idx] = { ...all[idx], ...updates, id, updatedAt: new Date().toISOString() };
    save(KEYS.negotiations, all);
    return all[idx];
  }

  deleteNegotiation(id: string): boolean {
    const all = load<NegotiationSession[]>(KEYS.negotiations) ?? [];
    const filtered = all.filter((n) => n.id !== id);
    if (filtered.length === all.length) return false;
    save(KEYS.negotiations, filtered);
    return true;
  }

  // ---- Security Events ----
  getSecurityEvents(): SecurityEvent[] {
    const events = load<SecurityEvent[]>(KEYS.security) ?? [];
    return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  addSecurityEvent(event: SecurityEvent): void {
    const events = load<SecurityEvent[]>(KEYS.security) ?? [];
    events.unshift(event);
    save(KEYS.security, events);
  }

  // ---- Audit Records ----
  getAuditRecords(sessionId?: string): AuditRecord[] {
    const all = load<AuditRecord[]>(KEYS.audit) ?? [];
    const filtered = sessionId ? all.filter((r) => r.sessionId === sessionId) : all;
    return filtered.sort((a, b) => {
      const timeDiff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      if (timeDiff !== 0) return timeDiff;
      return (b.sequence ?? 0) - (a.sequence ?? 0);
    });
  }

  addAuditRecord(record: AuditRecord): void {
    if (record.sessionId === 'public_demo_sec') return;
    const records = load<AuditRecord[]>(KEYS.audit) ?? [];
    const entry: AuditRecord = {
      ...record,
      sequence: record.sequence ?? nextSequence(),
    };
    records.unshift(entry);
    save(KEYS.audit, records);
  }

  // ---- Control Plane Decisions ----
  getControlPlaneDecisions(sessionId?: string): ControlPlaneDecision[] {
    const all = load<ControlPlaneDecision[]>(KEYS.controlPlane) ?? [];
    const filtered = sessionId ? all.filter((d) => d.sessionId === sessionId) : all;
    return filtered.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  addControlPlaneDecision(decision: ControlPlaneDecision): void {
    if (decision.sessionId === 'public_demo_sec') return;
    const decisions = load<ControlPlaneDecision[]>(KEYS.controlPlane) ?? [];
    decisions.unshift(decision);
    save(KEYS.controlPlane, decisions);
  }

  // ---- Authorizations ----
  getAuthorizations(sessionId?: string): Authorization[] {
    const all = load<Authorization[]>(KEYS.authorizations) ?? [];
    return sessionId ? all.filter((a) => a.sessionId === sessionId) : all;
  }

  getAuthorization(id: string): Authorization | undefined {
    return (load<Authorization[]>(KEYS.authorizations) ?? []).find((a) => a.id === id);
  }

  createAuthorization(auth: Authorization): Authorization {
    const all = load<Authorization[]>(KEYS.authorizations) ?? [];
    all.push(auth);
    save(KEYS.authorizations, all);
    return auth;
  }

  validateAndConsumeAuthorization(
    id: string,
    expectedContext?: {
      sessionId?: string;
      productId?: string;
      quantity?: number;
      quoteAmount?: number;
    },
  ): { ok: boolean; authorization?: Authorization; reason: string } {
    if (!id || typeof id !== 'string' || !id.startsWith('auth_')) {
      return { ok: false, reason: 'Malformed or unrecognized authorization token format.' };
    }
    const all = load<Authorization[]>(KEYS.authorizations) ?? [];
    const idx = all.findIndex((a) => a.id === id);
    if (idx === -1) {
      return { ok: false, reason: `Authorization token "${id}" does not exist in this workspace.` };
    }
    const auth = all[idx];
    if (auth.status !== 'active') {
      return {
        ok: false,
        reason: `Token "${id}" is "${auth.status}" (${auth.reason ?? 'previously consumed or superseded'}) and cannot be reused.`,
      };
    }

    if (expectedContext) {
      if (expectedContext.sessionId && auth.sessionId !== expectedContext.sessionId) {
        return { ok: false, reason: `Token session mismatch (bound to ${auth.sessionId}).` };
      }
      if (expectedContext.productId && auth.productId !== expectedContext.productId) {
        return { ok: false, reason: `Token SKU mismatch (bound to ${auth.productId}).` };
      }
      if (expectedContext.quantity != null && auth.quantity !== expectedContext.quantity) {
        return {
          ok: false,
          reason: `Token quantity mismatch (bound to ${auth.quantity}, attempted ${expectedContext.quantity}).`,
        };
      }
      if (
        expectedContext.quoteAmount != null &&
        Math.abs(auth.quoteAmount - expectedContext.quoteAmount) >= 0.005
      ) {
        return {
          ok: false,
          reason: `Token price mismatch (bound to $${auth.quoteAmount.toFixed(2)}, attempted $${expectedContext.quoteAmount.toFixed(2)}).`,
        };
      }
    }

    all[idx] = { ...auth, status: 'consumed', consumedAt: new Date().toISOString() };

    for (let i = 0; i < all.length; i++) {
      if (
        i !== idx &&
        all[i].sessionId === auth.sessionId &&
        all[i].roundNumber === auth.roundNumber &&
        all[i].status === 'active'
      ) {
        all[i] = { ...all[i], status: 'invalidated', reason: 'Superseded by consumed authorization' };
      }
    }

    save(KEYS.authorizations, all);
    return {
      ok: true,
      authorization: all[idx],
      reason: `Single-use token "${id}" validated against session context and consumed.`,
    };
  }

  consumeAuthorization(
    id: string,
    expectedContext?: {
      sessionId?: string;
      productId?: string;
      quantity?: number;
      quoteAmount?: number;
    },
  ): Authorization | undefined {
    const res = this.validateAndConsumeAuthorization(id, expectedContext);
    return res.ok ? res.authorization : undefined;
  }

  invalidateAuthorizationsOnQuoteChange(sessionId: string, reason: string): void {
    const all = load<Authorization[]>(KEYS.authorizations) ?? [];
    let changed = false;
    for (let i = 0; i < all.length; i++) {
      if (all[i].sessionId === sessionId && all[i].status === 'active') {
        all[i] = { ...all[i], status: 'invalidated', reason };
        changed = true;
      }
    }
    if (changed) save(KEYS.authorizations, all);
  }

  // ---- Simulation Runs ----
  getSimulationRuns(): SimulationRun[] {
    const runs = load<SimulationRun[]>(KEYS.simulations) ?? [];
    return runs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  addSimulationRun(run: SimulationRun): void {
    const runs = load<SimulationRun[]>(KEYS.simulations) ?? [];
    runs.unshift(run);
    save(KEYS.simulations, runs);
  }

  saveSimulationRun(run: SimulationRun): void {
    const runs = load<SimulationRun[]>(KEYS.simulations) ?? [];
    const idx = runs.findIndex((r) => r.id === run.id);
    if (idx >= 0) runs[idx] = run;
    else runs.unshift(run);
    save(KEYS.simulations, runs);
  }

  // ---- Dashboard Metrics (Single Source of Truth for Overview & Analytics) ----
  getMetrics(userId?: string): DashboardMetrics {
    return this.getDashboardMetrics(userId);
  }

  getDashboardMetrics(userId?: string): DashboardMetrics {
    const negotiations = this.getNegotiations(userId);
    const totalNegotiations = negotiations.length;
    const completed = negotiations.filter((n) => n.status === 'completed');
    const acceptedDeals = completed.filter((n) => n.finalOutcome?.accepted).length;
    const declinedDeals = completed.filter((n) => n.finalOutcome && !n.finalOutcome.accepted).length;
    const activeSessions = negotiations.filter((n) => n.status === 'active').length;
    const pausedSessions = negotiations.filter((n) => n.status === 'paused').length;
    const timedOutSessions = negotiations.filter((n) => n.status === 'expired' || n.status === 'failed').length;
    const cancelledSessions = negotiations.filter((n) => n.status === 'cancelled').length;
    const closedSessions = completed.length + timedOutSessions + cancelledSessions;

    const dealCompletionRate =
      closedSessions > 0 ? Math.round((acceptedDeals / closedSessions) * 100) : 0;
    const overallDealRate =
      totalNegotiations > 0 ? Math.round((acceptedDeals / totalNegotiations) * 100) : 0;

    let totalMargin = 0;
    let marginCount = 0;
    for (const n of completed) {
      if (n.finalOutcome?.accepted && n.finalOutcome.marginRetained != null) {
        totalMargin += n.finalOutcome.marginRetained;
        marginCount++;
      }
    }
    const marginRetained = marginCount > 0 ? Math.round((totalMargin / marginCount) * 10) / 10 : 0;

    let completedRoundsSum = 0;
    for (const n of completed) {
      completedRoundsSum += n.finalOutcome?.rounds ?? n.rounds.length;
    }
    const avgRoundsCompleted =
      completed.length > 0 ? Math.round((completedRoundsSum / completed.length) * 10) / 10 : 0;

    let allRoundsSum = 0;
    for (const n of negotiations) {
      allRoundsSum += n.finalOutcome?.rounds ?? n.rounds.length;
    }
    const avgRoundsAll =
      negotiations.length > 0 ? Math.round((allRoundsSum / negotiations.length) * 10) / 10 : 0;

    const sessionIds = new Set(negotiations.map((n) => n.id));
    const authorizations = this.getAuthorizations().filter(
      (a) => !userId || sessionIds.has(a.sessionId),
    );
    const authorizedOffers = authorizations.filter(
      (a) => a.status === 'active' || a.status === 'consumed',
    ).length;

    const auditForScope = this.getAuditRecords().filter(
      (r) => !userId || sessionIds.has(r.sessionId) || r.sessionId === 'policy_governance' || r.sessionId.startsWith('sec_'),
    );
    const deniedOffers = auditForScope.filter(
      (r) => r.stage === 'final_authorization' && r.authorizationStatus === 'denied',
    ).length;

    const inSecScope = (sid?: string) => {
      if (sid === 'public_demo_sec') return false;
      if (!userId) return true;
      return Boolean(sid && (sessionIds.has(sid) || sid.startsWith('sec_')));
    };
    const allBlockedSec = this.getSecurityEvents().filter((e) => e.blocked && inSecScope(e.sessionId));
    const allCpDenials = this.getControlPlaneDecisions().filter(
      (d) => !d.permitted && inSecScope(d.sessionId),
    );
    const promptInjectionDetections = allBlockedSec.filter(
      (e) => e.type === 'prompt_injection' || e.type === 'suspicious_input',
    ).length;
    const tokenReplayRejections = allBlockedSec.filter((e) => e.type === 'replay_attempt').length;
    const securityBlockedEvents = allBlockedSec.length;
    const controlPlaneDenials = allCpDenials.length;
    const quoteVerificationFailures = auditForScope.filter(
      (r) =>
        r.stage === 'outgoing_verification' &&
        r.validationOutcome === 'failed',
    ).length;

    // Deduplicate overlapping detections triggered within the exact same blocked turn/attempt
    const attemptKeys = new Set<string>();
    for (const ev of allBlockedSec) {
      const roundVal = typeof ev.details?.roundNumber === 'number' ? ev.details.roundNumber : null;
      if (ev.sessionId && roundVal !== null) {
        attemptKeys.add(`turn:${ev.sessionId}:${roundVal}`);
      } else {
        attemptKeys.add(`sec:${ev.id}`);
      }
    }
    for (const d of allCpDenials) {
      const pairedWithSec = allBlockedSec.some(
        (e) =>
          e.details?.controlPlaneDecisionId === d.id ||
          e.details?.controlPlaneDecision === d.id ||
          (e.sessionId && e.sessionId === d.sessionId && typeof e.details?.roundNumber === 'number'),
      );
      if (!pairedWithSec) {
        attemptKeys.add(`cp:${d.id}`);
      }
    }
    const uniqueBlockedAttempts = attemptKeys.size;

    return {
      totalNegotiations,
      completedDeals: acceptedDeals,
      acceptedDeals,
      declinedDeals,
      closedSessions,
      activeSessions,
      pausedSessions,
      timedOutSessions,
      cancelledSessions,
      dealCompletionRate,
      overallDealRate,
      marginRetained,
      authorizedOffers,
      deniedOffers,
      blockedActions: uniqueBlockedAttempts,
      uniqueBlockedAttempts,
      promptInjectionDetections,
      securityBlockedEvents,
      controlPlaneDenials,
      quoteVerificationFailures,
      tokenReplayRejections,
      avgRounds: avgRoundsCompleted > 0 ? avgRoundsCompleted : avgRoundsAll,
      avgRoundsCompleted,
      avgRoundsAll,
    };
  }

  // ---- Agent States ----
  getAgentStates(): AgentState[] {
    const stored = load<AgentState[]>(KEYS.agentStates);
    if (!stored || stored.length !== AGENT_INFO.length) {
      const defaults = defaultAgentStates();
      save(KEYS.agentStates, defaults);
      return defaults;
    }
    return stored;
  }

  getAgentState(name: AgentName): AgentState | undefined {
    return this.getAgentStates().find((a) => a.name === name);
  }

  updateAgentState(name: AgentName, updates: Partial<AgentState>): AgentState {
    const states = this.getAgentStates();
    const idx = states.findIndex((a) => a.name === name);
    const updated: AgentState =
      idx >= 0 ? { ...states[idx], ...updates, name } : { name, status: 'idle', ...updates };
    if (idx >= 0) states[idx] = updated;
    else states.push(updated);
    save(KEYS.agentStates, states);
    return updated;
  }

  resetAgentStates(): void {
    save(KEYS.agentStates, defaultAgentStates());
  }

  // ---- Workspace Reset ----
  clearAllOperationalData(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(KEYS.negotiations);
    localStorage.removeItem(KEYS.security);
    localStorage.removeItem(KEYS.audit);
    localStorage.removeItem(KEYS.controlPlane);
    localStorage.removeItem(KEYS.authorizations);
    localStorage.removeItem(KEYS.simulations);
    save(KEYS.agentStates, defaultAgentStates());
    localStorage.setItem(KEYS.demoSeeded, 'cleared');
  }

  isDemoSeeded(): boolean {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(KEYS.demoSeeded) === 'true';
  }

  markDemoSeeded(): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(KEYS.demoSeeded, 'true');
  }
}

export const store = new AppStore();
