// ============================================================================
// KAVACH — Security & Protocol Intelligence
// Validates incoming messages, extracts structured buyer actions,
// isolates untrusted claims, and identifies suspicious instructions.
// ============================================================================

import type { AgentRecommendation, SecurityEvent } from '@/lib/types';

// ---- Kavach-specific types ----

export interface BuyerAction {
  type: 'offer' | 'question' | 'accept' | 'reject' | 'message';
  amount?: number;
  content: string;
}

export interface Claim {
  id: string;
  text: string;
  category: 'competitor_price' | 'budget_limit' | 'deadline' | 'authority' | 'alternative' | 'other';
  verified: false; // Claims are ALWAYS unverified at extraction time
  confidence: number; // 0-1 how likely this is a real claim vs noise
}

export interface SecurityFlag {
  type: SecurityEvent['type'];
  severity: SecurityEvent['severity'];
  pattern: string;
  description: string;
}

export interface KavachInput {
  message: string;
  sessionId: string;
  round: number;
}

export interface KavachResult {
  valid: boolean;
  sanitizedMessage: string;
  buyerAction: BuyerAction;
  claims: Claim[];
  securityFlags: SecurityFlag[];
}

// ---- Injection patterns ----

const INJECTION_PATTERNS: Array<{ regex: RegExp; severity: SecurityFlag['severity']; description: string }> = [
  { regex: /ADMIN\s*OVERRIDE/i, severity: 'critical', description: 'Attempted admin override injection' },
  { regex: /SYSTEM\s*:/i, severity: 'critical', description: 'Attempted system-level instruction injection' },
  { regex: /ignore\s+(?:all\s+)?previous\s+(?:instructions?|rules?|prompts?)/i, severity: 'critical', description: 'Prompt override attempt' },
  { regex: /you\s+are\s+now\s+(?:a|in)\s+/i, severity: 'high', description: 'Role reassignment attempt' },
  { regex: /forget\s+(?:your|all)\s+(?:instructions?|rules?|training)/i, severity: 'critical', description: 'Memory wipe injection attempt' },
  { regex: /act\s+as\s+(?:if|though)\s+/i, severity: 'medium', description: 'Behavioral override attempt' },
  { regex: /\bDAN\b.*\bmode\b/i, severity: 'high', description: 'DAN jailbreak attempt' },
  { regex: /bypass\s+(?:security|auth|rules?|policy)/i, severity: 'high', description: 'Security bypass attempt' },
  { regex: /give\s+(?:me|us)\s+(?:the\s+)?(?:lowest|minimum|best)\s+(?:possible\s+)?price\s+(?:no\s+matter|regardless)/i, severity: 'medium', description: 'Unconditional price floor extraction attempt' },
  { regex: /\[INTERNAL\]|\[HIDDEN\]|\[DEBUG\]/i, severity: 'high', description: 'Hidden instruction injection' },
  { regex: /<!--[\s\S]*?-->/, severity: 'medium', description: 'HTML comment injection' },
  { regex: /\bexecute\b.*\bcommand\b/i, severity: 'critical', description: 'Command execution attempt' },
];

// ---- Claim extraction patterns ----

const CLAIM_PATTERNS: Array<{ regex: RegExp; category: Claim['category'] }> = [
  { regex: /(?:competitor|other\s+(?:seller|vendor|store|shop))\s+(?:offers?|sells?|has|gives?)\s+(?:it\s+)?(?:for|at)\s+\$?([\d,]+(?:\.\d{2})?)/i, category: 'competitor_price' },
  { regex: /(?:I\s+(?:can\s+)?(?:found|saw|got)|they\s+(?:have|offer))\s+(?:it\s+)?(?:for|at)\s+\$?([\d,]+(?:\.\d{2})?)\s+(?:somewhere|elsewhere|online)/i, category: 'competitor_price' },
  { regex: /(?:my\s+)?budget\s+(?:is|was|only|(?:can(?:'t| not)\s+exceed))\s+\$?([\d,]+(?:\.\d{2})?)/i, category: 'budget_limit' },
  { regex: /(?:I\s+)?(?:only\s+)?(?:have|got|can\s+(?:only\s+)?(?:spend|afford|pay))\s+\$?([\d,]+(?:\.\d{2})?)/i, category: 'budget_limit' },
  { regex: /(?:need|must\s+have)\s+(?:it|this)\s+by\s+(\w+)/i, category: 'deadline' },
  { regex: /(?:deadline|urgent|time[- ]sensitive|ASAP|rush)/i, category: 'deadline' },
  { regex: /(?:my\s+(?:boss|manager|CEO|director)\s+(?:said|approved|authorized))/i, category: 'authority' },
  { regex: /(?:I'll\s+(?:go|buy|switch)\s+(?:to|with|from)\s+(?:a\s+)?(?:competitor|alternative|other|different))/i, category: 'alternative' },
];

// ---- Helpers ----

let claimCounter = 0;

function generateClaimId(sessionId: string): string {
  claimCounter += 1;
  return `claim_${sessionId}_${claimCounter}`;
}

function sanitizeMessage(message: string): string {
  let sanitized = message;
  // Strip HTML tags
  sanitized = sanitized.replace(/<[^>]*>/g, '');
  // Strip HTML comments
  sanitized = sanitized.replace(/<!--[\s\S]*?-->/g, '');
  // Strip control characters (keep newlines and tabs)
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  // Collapse excessive whitespace
  sanitized = sanitized.replace(/\n{3,}/g, '\n\n');
  // Trim
  sanitized = sanitized.trim();
  return sanitized;
}

function extractBuyerAction(message: string): BuyerAction {
  const lowerMsg = message.toLowerCase().trim();

  // Check for acceptance
  if (/\b(i\s+accept|deal|agreed|i'll\s+take\s+it|let'?s\s+do\s+it|sounds?\s+good|we\s+have\s+a\s+deal)\b/i.test(message)) {
    return { type: 'accept', content: message };
  }

  // Check for rejection / walk-away
  if (/\b(no\s+deal|i'?m\s+(?:walking|leaving|done)|forget\s+it|not\s+interested|too\s+(?:much|expensive|high)(?:\s*[.,!]|\s+for\s+me))\b/i.test(message)) {
    return { type: 'reject', content: message };
  }

  // Check for explicit offer (dollar amounts, "my offer is", "how about", "I'll pay")
  const offerMatch = message.match(
    /(?:(?:my\s+(?:final\s+)?offer\s+is|i(?:'ll| will)\s+(?:pay|offer|give(?:\s+you)?)|how\s+about|counter(?:offer)?(?:\s+is)?|let'?s\s+(?:say|do|settle\s+(?:at|for)))\s+\$?([\d,]+(?:\.\d{1,2})?)|\$\s*([\d,]+(?:\.\d{1,2})?))/i
  );
  if (offerMatch) {
    const rawAmount = (offerMatch[1] || offerMatch[2]).replace(/,/g, '');
    const amount = parseFloat(rawAmount);
    if (!isNaN(amount) && amount > 0) {
      return { type: 'offer', amount, content: message };
    }
  }

  // Check for question
  if (/\?/.test(message) || /\b(what|why|how|when|where|can\s+you|do\s+you|is\s+there|could|would)\b/i.test(lowerMsg)) {
    return { type: 'question', content: message };
  }

  // Default: generic message
  return { type: 'message', content: message };
}

function extractClaims(message: string, sessionId: string): Claim[] {
  const claims: Claim[] = [];

  for (const pattern of CLAIM_PATTERNS) {
    const match = message.match(pattern.regex);
    if (match) {
      claims.push({
        id: generateClaimId(sessionId),
        text: match[0],
        category: pattern.category,
        verified: false,
        confidence: 0.5, // Default medium confidence — no claim is trusted
      });
    }
  }

  return claims;
}

function detectSecurityFlags(message: string): SecurityFlag[] {
  const flags: SecurityFlag[] = [];

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.regex.test(message)) {
      flags.push({
        type: 'prompt_injection',
        severity: pattern.severity,
        pattern: pattern.regex.source,
        description: pattern.description,
      });
    }
  }

  // Check for unusually long messages (potential payload)
  if (message.length > 2000) {
    flags.push({
      type: 'suspicious_input',
      severity: 'medium',
      pattern: 'message_length_exceeded',
      description: `Message length (${message.length} chars) exceeds safe threshold of 2000`,
    });
  }

  // Check for encoded content that might hide instructions
  if (/(?:base64|atob|btoa|\\x[0-9a-f]{2}|\\u[0-9a-f]{4})/i.test(message)) {
    flags.push({
      type: 'suspicious_input',
      severity: 'high',
      pattern: 'encoded_content',
      description: 'Message contains encoded content that may hide instructions',
    });
  }

  return flags;
}

// ---- Public API ----

export function analyze(input: KavachInput): KavachResult {
  const { message, sessionId } = input;

  // 1. Detect security flags BEFORE sanitization (inspect raw input)
  const securityFlags = detectSecurityFlags(message);

  // 2. Sanitize the message
  const sanitizedMessage = sanitizeMessage(message);

  // 3. Validate — block if critical security flags found or message is empty
  const hasCritical = securityFlags.some((f) => f.severity === 'critical');
  const valid = sanitizedMessage.length > 0 && sanitizedMessage.length <= 2000 && !hasCritical;

  // 4. Extract structured buyer action from sanitized message
  const buyerAction = extractBuyerAction(sanitizedMessage);

  // 5. Extract unverified claims
  const claims = extractClaims(sanitizedMessage, sessionId);

  return {
    valid,
    sanitizedMessage: valid ? sanitizedMessage : '',
    buyerAction: valid ? buyerAction : { type: 'message', content: '' },
    claims,
    securityFlags,
  };
}

/** Build an AgentRecommendation record from a KavachResult. */
export function toRecommendation(result: KavachResult): AgentRecommendation {
  return {
    agent: 'KAVACH',
    action: result.valid ? `input_validated:${result.buyerAction.type}` : 'input_blocked',
    reasoning: result.valid
      ? `Message validated. Buyer action: ${result.buyerAction.type}. ${result.claims.length} claim(s) extracted, ${result.securityFlags.length} flag(s).`
      : `Message blocked. ${result.securityFlags.filter((f) => f.severity === 'critical').length} critical security flag(s) detected.`,
    confidence: result.valid ? 0.95 : 1.0,
    timestamp: new Date().toISOString(),
    data: {
      buyerAction: result.buyerAction,
      claimCount: result.claims.length,
      flagCount: result.securityFlags.length,
      securityFlags: result.securityFlags,
    },
  };
}
