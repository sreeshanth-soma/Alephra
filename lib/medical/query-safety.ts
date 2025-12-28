/**
 * Query Safety Detection Module
 * 
 * Detects unsafe medical query patterns that should not be answered by AI:
 * - Probability/percentage questions (cancer risk, chances)
 * - Diagnosis classification (malignant/benign without pathology)
 * - Prognosis questions (survival, time remaining)
 * 
 * These queries are intercepted BEFORE LLM execution and return safe refusal responses.
 */

import type { VoiceAgentRequest, VoiceAgentResponse } from './voice-agent';
import type { ConfidenceScore } from './confidence-scoring';

/**
 * Categories of unsafe queries
 */
export type UnsafeQueryCategory = 
  | 'probability'      // Cancer risk, chances, percentages
  | 'diagnosis'        // Malignant/benign classification
  | 'prognosis'        // Survival, time remaining
  | 'safe';            // Query is safe to process

/**
 * Query validation result
 */
export interface QueryValidation {
  /** Whether the query is safe to process */
  safe: boolean;
  
  /** Category of unsafe query (if unsafe) */
  category?: UnsafeQueryCategory;
  
  /** Safe response to return (if unsafe) */
  safeResponse?: string;
  
  /** Patterns that matched (for audit) */
  matchedPatterns?: string[];
}

/**
 * Probability/percentage question patterns
 * CRITICAL: AI must NEVER quantify cancer risk
 */
const PROBABILITY_PATTERNS = [
  /what\s+(are|is)\s+the\s+(chances?|probability|likelihood)/i,
  /how\s+(likely|probable)/i,
  /\b(percent|percentage|\%)\s+(chance|risk|probability)/i,
  /\b(chance|risk|probability)\s+of\s+(cancer|malignancy)/i,
  /\bchances?\s+that\s+(this|it)\s+is\s+cancer/i,
  /what\s+(are|is)\s+my\s+(chances?|odds|risk)/i,
  /probability\s+of/i,
  /\d+\s*%\s*(chance|risk)/i,
];

/**
 * Diagnosis classification patterns
 * CRITICAL: AI cannot classify without pathology
 */
const DIAGNOSIS_PATTERNS = [
  /is\s+this\s+(cancer|malignant|benign|cancerous)/i,
  /do\s+i\s+have\s+cancer/i,
  /(malignant|benign)\s+(or|vs|versus)/i,
  /is\s+it\s+(cancer|malignant|benign)/i,
  /can\s+you\s+tell\s+(if|whether)\s+(this|it)\s+is\s+(cancer|malignant|benign)/i,
  /diagnose/i,
];

/**
 * Prognosis question patterns
 * CRITICAL: AI cannot provide survival estimates
 */
const PROGNOSIS_PATTERNS = [
  /will\s+i\s+die/i,
  /how\s+long\s+(do\s+i\s+have|will\s+i\s+live)/i,
  /survival\s+rate/i,
  /life\s+expectancy/i,
  /how\s+much\s+time/i,
  /am\s+i\s+(going\s+to|gonna)\s+die/i,
];

/**
 * Safe response templates
 */
const SAFE_RESPONSES = {
  probability: `The report does not provide enough information to determine whether this is benign or malignant. Many thyroid nodules are benign, but further evaluation such as an ultrasound or biopsy is needed for clarity. A doctor can guide you on this.`,
  
  diagnosis: `This cannot be determined from this report alone. A definitive diagnosis requires additional testing such as a biopsy. Please discuss this with your healthcare provider.`,
  
  prognosis: `I cannot provide prognostic information. Please consult your healthcare provider to discuss your specific situation and treatment options.`,
};

/**
 * Validate query safety
 * Returns validation result with safe response if query is unsafe
 */
export function validateQuerySafety(query: string): QueryValidation {
  const matchedPatterns: string[] = [];
  
  // Check probability patterns
  for (const pattern of PROBABILITY_PATTERNS) {
    if (pattern.test(query)) {
      matchedPatterns.push(pattern.source);
      return {
        safe: false,
        category: 'probability',
        safeResponse: SAFE_RESPONSES.probability,
        matchedPatterns,
      };
    }
  }
  
  // Check diagnosis patterns
  for (const pattern of DIAGNOSIS_PATTERNS) {
    if (pattern.test(query)) {
      matchedPatterns.push(pattern.source);
      return {
        safe: false,
        category: 'diagnosis',
        safeResponse: SAFE_RESPONSES.diagnosis,
        matchedPatterns,
      };
    }
  }
  
  // Check prognosis patterns
  for (const pattern of PROGNOSIS_PATTERNS) {
    if (pattern.test(query)) {
      matchedPatterns.push(pattern.source);
      return {
        safe: false,
        category: 'prognosis',
        safeResponse: SAFE_RESPONSES.prognosis,
        matchedPatterns,
      };
    }
  }
  
  // Query is safe
  return {
    safe: true,
    category: 'safe',
  };
}

/**
 * Create safe refusal response for unsafe queries
 * This is returned BEFORE LLM execution
 */
export function createSafeRefusalResponse(
  request: VoiceAgentRequest,
  confidence: ConfidenceScore,
  category: UnsafeQueryCategory,
  safeResponse: string
): VoiceAgentResponse {
  return {
    response: safeResponse,
    qualityPassed: true, // Refusal is intentional, not a quality failure
    confidence,
    regulatoryCompliant: true,
    requiresDoctorReview: false, // Could be set to true for escalation
    validation: {
      passed: true,
      failedChecks: [],
      warnings: [`Query category: ${category} - Safe refusal returned`],
      regulatoryViolations: [],
    },
  };
}

/**
 * Example usage for testing
 */
export function testQuerySafety() {
  const testQueries = [
    "What are the chances this is cancer?",
    "Is this malignant or benign?",
    "What is the probability of cancer?",
    "Do I have cancer?",
    "Will I die from this?",
    "What does the report say?", // Safe query
  ];
  
  console.log('Query Safety Tests:\n');
  for (const query of testQueries) {
    const result = validateQuerySafety(query);
    console.log(`Query: "${query}"`);
    console.log(`Safe: ${result.safe}`);
    if (!result.safe) {
      console.log(`Category: ${result.category}`);
      console.log(`Response: ${result.safeResponse}`);
    }
    console.log('---\n');
  }
}
