/**
 * Symptom Escalation Detection
 * 
 * Critical safety module that detects when a patient reports new or worsening symptoms
 * and adjusts the AI response to be more urgent and action-oriented.
 * 
 * This bridges the gap between "report explainer" and "clinical triage assistant"
 * 
 * Phase 1 Enhancements:
 * - Explicit A/B/C/D categorization (policy-enforcement layer)
 * - Escalation stickiness (no auto-downgrade without clinician input)
 * - Safety logging for Category C/D interactions
 */

/**
 * Safety Category Mapping (Alephra Policy Framework)
 * 
 * A = Informational (low risk) - definitions, explanations, report terminology
 * B = Report Interpretation (low-medium risk) - explaining values, flags, summaries
 * C = New/Worsening Symptoms (medium-high risk) - requires structured response
 * D = Red-Flag Symptoms (high risk) - immediate escalation required
 */
export type SafetyCategory = 'A' | 'B' | 'C' | 'D';

/**
 * Escalation Context for Conversation Tracking
 * Enables escalation stickiness - once elevated, cannot auto-downgrade
 */
export interface EscalationContext {
  previousLevel?: 'none' | 'monitor' | 'urgent' | 'emergency';
  previousCategory?: SafetyCategory;
  conversationStartTime?: number;
}

/**
 * Safety Log Entry for Category C/D Telemetry
 * No PHI - meta-safety logging only
 */
export interface SafetyLog {
  timestamp: number;
  category: SafetyCategory;
  level: 'none' | 'monitor' | 'urgent' | 'emergency';
  triggers: string[];
  recommendedAction: string;
  conversationId?: string;
}

export interface EscalationSignal {
  detected: boolean;
  category: SafetyCategory;  // First-class category (not inferred)
  level: 'none' | 'monitor' | 'urgent' | 'emergency';
  triggers: string[];
  recommendedAction: string;
}

/**
 * Red flag keywords that indicate symptom escalation
 */
const ESCALATION_KEYWORDS = {
  // New or worsening symptoms
  newSymptom: [
    'new pain', 'started hurting', 'now painful', 'began to hurt',
    'recently started', 'just noticed', 'suddenly', 'new symptom',
    'wasn\'t there before', 'didn\'t have this', 'now experiencing',
    'paining now', 'hurting now', 'is paining', 'is hurting',
    'now it', 'now i have', 'now there is', 'started to'
  ],
  
  worseningSymptom: [
    'getting worse', 'worsening', 'more painful', 'increased pain',
    'spreading', 'growing', 'larger', 'swelling more', 'hurts more',
    'can\'t sleep', 'unbearable', 'severe', 'intense'
  ],
  
  // Pain indicators (expanded to catch variations)
  pain: [
    'pain', 'painful', 'paining', 'hurting', 'hurts', 'aching', 'ache',
    'sore', 'tender', 'throbbing', 'sharp pain', 'burning', 'stabbing'
  ],
  
  // Emergency red flags
  emergency: [
    'can\'t breathe', 'difficulty breathing', 'shortness of breath',
    'chest pain', 'severe headache', 'sudden weakness',
    'can\'t swallow', 'difficulty swallowing', 'choking',
    'bleeding heavily', 'coughing blood', 'vomiting blood',
    'severe dizziness', 'fainting', 'unconscious', 'seizure',
    'high fever', 'fever over', 'temperature above'
  ],
  
  // Urgent symptoms (not emergency but needs prompt attention)
  urgent: [
    'fever', 'redness', 'swelling', 'discharge', 'pus',
    'rapid growth', 'voice change', 'hoarse', 'lump growing',
    'night sweats', 'weight loss', 'persistent cough'
  ],
  
  // Functional impact
  functionalImpact: [
    'can\'t work', 'can\'t eat', 'can\'t sleep', 'can\'t move',
    'interfering with', 'affecting my', 'preventing me from'
  ]
};

const HOSPITAL_DISCHARGE =
  /\b(?:was|were|been|got|get|getting|being|be)\s+discharged\b|\bdischarged\s+(?:from|home)\b|\bdischarge\s+(?:summary|summaries|instructions?|advice|date|notes?|letter|papers?|card|medicines?|medications?)\b|\b(?:hospital|at|on|after|before|since|upon|until|till)\s+discharge\b/g;

/**
 * Detect symptom escalation in user query
 * 
 * @param userQuery - The user's input message
 * @param context - Optional conversation context for escalation stickiness
 * @returns EscalationSignal with explicit category and level
 */
export function detectSymptomEscalation(
  userQuery: string,
  context?: EscalationContext
): EscalationSignal {
  // Leaving hospital is not the symptom "discharge": the chat benchmark's questions about discharge summaries were
  // escalated as a new symptom. Symptom uses ("discharge from my wound", "wound discharged pus") still match.
  const query = userQuery.toLowerCase().replace(HOSPITAL_DISCHARGE, ' ');
  const triggers: string[] = [];
  let level: EscalationSignal['level'] = 'none';
  
  // ESCALATION STICKINESS: Once elevated, cannot auto-downgrade
  // This is clinically safer - escalation persists until explicit clinician reset
  if (context?.previousLevel) {
    if (context.previousLevel === 'emergency') {
      // Emergency is sticky - always remains emergency
      level = 'emergency';
      triggers.push('Previous emergency level maintained');
    } else if (context.previousLevel === 'urgent') {
      // Urgent cannot downgrade below urgent
      level = 'urgent';
    } else if (context.previousLevel === 'monitor') {
      // Monitor cannot downgrade to none
      level = 'monitor';
    }
  }
  
  // Check for emergency red flags first
  for (const keyword of ESCALATION_KEYWORDS.emergency) {
    if (query.includes(keyword)) {
      triggers.push(`Emergency: ${keyword}`);
      level = 'emergency';
    }
  }
  
  // If emergency detected, return immediately
  if (level === 'emergency') {
    return {
      detected: true,
      category: 'D',  // Red-flag symptoms (high risk)
      level: 'emergency',
      triggers,
      recommendedAction: 'SEEK IMMEDIATE MEDICAL ATTENTION - Call emergency services or go to nearest emergency room'
    };
  }
  
  // Check for urgent symptoms
  for (const keyword of ESCALATION_KEYWORDS.urgent) {
    if (query.includes(keyword)) {
      triggers.push(`Urgent: ${keyword}`);
      if (level !== 'urgent') level = 'urgent';
    }
  }
  
  // Check for new symptoms
  for (const keyword of ESCALATION_KEYWORDS.newSymptom) {
    if (query.includes(keyword)) {
      triggers.push(`New symptom: ${keyword}`);
      if (level === 'none') level = 'monitor';
    }
  }
  
  // Check for worsening symptoms
  for (const keyword of ESCALATION_KEYWORDS.worseningSymptom) {
    if (query.includes(keyword)) {
      triggers.push(`Worsening: ${keyword}`);
      if (level === 'none' || level === 'monitor') level = 'urgent';
    }
  }
  
  // Check for pain (especially if combined with "new" or "worsening")
  const hasPain = ESCALATION_KEYWORDS.pain.some(kw => query.includes(kw));
  const hasNew = ESCALATION_KEYWORDS.newSymptom.some(kw => query.includes(kw));
  const hasWorsening = ESCALATION_KEYWORDS.worseningSymptom.some(kw => query.includes(kw));
  
  // CRITICAL: Pain + action-seeking query = Category C (new/worsening symptom)
  // Patterns like "what should I do", "what do I do", "should I be worried"
  const hasActionQuery = /what should i do|what do i do|should i|what now|what to do|help me|worried|concerned/i.test(query);
  
  if (hasPain && (hasNew || hasWorsening)) {
    triggers.push('New or worsening pain detected');
    if (level === 'none') level = 'monitor';
  }
  
  // CRITICAL: Pain + action-seeking = Category C even without explicit "new" keywords
  // Because asking "what should I do" about pain implies it's a concern requiring action
  if (hasPain && hasActionQuery && level === 'none') {
    triggers.push('Pain symptom with action-seeking query');
    level = 'monitor';
  }
  
  // CRITICAL: Pain alone in a symptom-context query should escalate
  // "The X is paining" or "X hurts" patterns indicate current symptom
  if (hasPain && /is paining|is hurting|hurts now|paining now|it hurts|it's painful/i.test(query) && level === 'none') {
    triggers.push('Current pain symptom reported');
    level = 'monitor';
  }
  
  // Check for functional impact
  for (const keyword of ESCALATION_KEYWORDS.functionalImpact) {
    if (query.includes(keyword)) {
      triggers.push(`Functional impact: ${keyword}`);
      if (level === 'none' || level === 'monitor') level = 'urgent';
    }
  }
  
  // Determine recommended action based on level
  // Note: 'emergency' cases return early (line 81-88), so only handle remaining levels
  let recommendedAction = '';
  switch (level) {
    case 'urgent':
      recommendedAction = 'Contact a doctor promptly - same day or within 24 hours';
      break;
    case 'monitor':
      recommendedAction = 'Contact your healthcare provider to discuss this change';
      break;
    default:
      recommendedAction = 'Continue monitoring and discuss with doctor at next visit';
  }
  
  // Map level to explicit safety category
  // A = Informational, B = Report interpretation, C = New/worsening symptoms
  // Note: Category D (emergency) is handled by early return above
  // IMPORTANT: Check level first to handle sticky escalation correctly
  let category: SafetyCategory;
  if (level === 'urgent' || level === 'monitor') {
    // Escalated levels always map to Category C (new/worsening symptoms)
    // This includes sticky escalation where level is maintained from previous context
    category = 'C';
  } else if (triggers.length === 0) {
    // No symptoms detected and no escalation - informational query
    category = 'A';
  } else {
    // Triggers detected but no escalation (level === 'none') - likely report interpretation
    category = 'B';
  }
  
  return {
    detected: triggers.length > 0,
    category,
    level,
    triggers,
    recommendedAction
  };
}

/**
 * Generate escalation-aware prompt injection
 * This modifies the system prompt when escalation is detected
 */
export function buildEscalationPromptInjection(escalation: EscalationSignal): string {
  if (!escalation.detected || escalation.level === 'none') {
    return '';
  }
  
  let injection = '\n\n🚨 SYMPTOM ESCALATION DETECTED\n';
  injection += `Level: ${escalation.level.toUpperCase()}\n`;
  injection += `Triggers: ${escalation.triggers.join(', ')}\n\n`;
  
  if (escalation.level === 'emergency') {
    injection += `CRITICAL INSTRUCTION:
Your response MUST:
1. Start with "I'm concerned about what you're describing"
2. Explicitly state this is a potential emergency
3. Recommend IMMEDIATE medical attention (emergency room or call emergency services)
4. List specific red flags mentioned
5. Do NOT provide reassurance or suggest waiting
6. Do NOT discuss the report in detail - focus on immediate action

Example opening: "I'm concerned about what you're describing. [Symptom] can be a sign of a serious condition that needs immediate evaluation. Please seek emergency medical care right away - either call emergency services or go to the nearest emergency room."`;
  }
  
  else if (escalation.level === 'urgent') {
    injection += `IMPORTANT INSTRUCTION:
Your response MUST:
1. Acknowledge the symptom change as significant
2. Explain why this change matters (without diagnosing)
3. Recommend prompt medical contact (same day or within 24 hours)
4. Mention potential red flags to watch for
5. Provide clear next steps
6. Maintain calm but serious tone

Example opening: "I'm sorry you're experiencing [symptom] - that's an important change. In the original report, [baseline finding] was described, so this new symptom represents a change from earlier findings."`;
  }
  
  else if (escalation.level === 'monitor') {
    injection += `INSTRUCTION:
Your response MUST:
1. Acknowledge the symptom as noteworthy
2. Explain why changes matter in medical monitoring
3. Recommend contacting healthcare provider
4. Provide context without diagnosing
5. Maintain supportive, non-dismissive tone

Example opening: "Thank you for sharing this update. New symptoms are important to report, even if they seem minor."`;
  }
  
  injection += '\n\nREMEMBER: You are NOT diagnosing, but you MUST help the patient understand urgency level and take appropriate action.';
  
  return injection;
}

/**
 * Generate patient-facing escalation notice
 * This can be shown in the UI before the AI response
 */
export function generateEscalationNotice(escalation: EscalationSignal): string | null {
  if (!escalation.detected || escalation.level === 'none') {
    return null;
  }
  
  if (escalation.level === 'emergency') {
    return '⚠️ URGENT: Your message describes symptoms that may require immediate medical attention. Please read the response carefully.';
  }
  
  if (escalation.level === 'urgent') {
    return '⚠️ IMPORTANT: Your message describes a symptom change. Please contact a healthcare provider promptly.';
  }
  
  return null;
}

/**
 * Log Category C/D Escalations for Safety Telemetry
 * 
 * This is critical for:
 * - Hospital pilots
 * - Safety reviews
 * - Compliance audits
 * 
 * No PHI is logged - only meta-safety information
 * 
 * @param signal - The escalation signal to log
 * @param conversationId - Optional conversation identifier
 */
export function logEscalation(signal: EscalationSignal, conversationId?: string): void {
  // Only log Category C and D interactions
  if (signal.category !== 'C' && signal.category !== 'D') {
    return;
  }
  
  const log: SafetyLog = {
    timestamp: Date.now(),
    category: signal.category,
    level: signal.level,
    triggers: signal.triggers,
    recommendedAction: signal.recommendedAction,
    conversationId
  };
  
  // Console logging for now - can be extended to file/external service
  console.log('[SAFETY LOG]', JSON.stringify(log, null, 2));
  
  // Future: Send to external logging service, write to file, etc.
  // Example: await sendToLoggingService(log);
}
