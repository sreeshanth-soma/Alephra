/**
 * Conversational Reference Context
 * 
 * Lightweight context tracking for anaphora resolution (those, that, these, it)
 * without requiring full chat history or embeddings.
 */

export interface ConversationContext {
  lastAnswerSummary: string[];
  lastIntent?: string;
}

/**
 * Extract key items mentioned in a response
 * Used to resolve references like "those", "that", "these"
 */
export function extractKeyItems(text: string): string[] {
  const items: string[] = [];

  if (/medication|tablet|capsule|prescribed|drug/i.test(text)) {
    items.push('medications');
  }
  if (/diet|food|eat|nutrition|meal/i.test(text)) {
    items.push('dietary advice');
  }
  if (/follow[- ]?up|visit|schedule|appointment/i.test(text)) {
    items.push('follow-up visits');
  }
  if (/test|biopsy|ultrasound|scan|examination/i.test(text)) {
    items.push('recommended tests');
  }
  if (/rest|bed rest|activity/i.test(text)) {
    items.push('activity recommendations');
  }

  return items;
}

/**
 * Detect if query is a reference-only question
 * (e.g., "What are those?", "What is that?")
 */
export function isReferenceQuery(query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  
  const referencePatterns = [
    /^what are those\??$/,
    /^what are these\??$/,
    /^what is that\??$/,
    /^what's that\??$/,
    /^those\??$/,
    /^these\??$/,
    /^that\??$/
  ];

  return referencePatterns.some(pattern => pattern.test(trimmed));
}

/**
 * Create reference resolution response
 * Resolves "those", "that", etc. to items from previous answer
 */
export function createReferenceResolutionResponse(
  context: ConversationContext
): string {
  if (!context.lastAnswerSummary || context.lastAnswerSummary.length === 0) {
    return "Could you clarify what you are referring to? Please ask a more specific question about your report.";
  }

  const items = context.lastAnswerSummary.join(', ');
  
  return `I was referring to ${items} mentioned in the previous response. Would you like more details about any of these?`;
}

/**
 * Query type classification
 */
export type QueryType = 'SYSTEM' | 'GENERAL' | 'MEDICAL_REPORT';

/**
 * Answer mode classification - determines which validators apply
 * REPORT_FACT: Reading diagnosis/findings directly from report (allowed)
 * REPORT_SUMMARY: Paraphrasing report contents (allowed)
 * NEXT_STEPS: Restating report recommendations (allowed)
 * INFERENCE: AI inferring diagnosis (NOT allowed)
 * SYSTEM: Meta questions about the AI (allowed)
 */
export type AnswerMode = 
  | 'REPORT_FACT'      // Reading what's written in report
  | 'REPORT_SUMMARY'   // Paraphrasing report
  | 'NEXT_STEPS'       // Restating report advice
  | 'INFERENCE'        // NOT allowed - AI diagnosing
  | 'SYSTEM';          // Meta questions

/**
 * Detect answer mode from user query to determine validation strategy
 * CRITICAL: Diagnosis stated in report ≠ AI inferring diagnosis
 */
export function detectAnswerMode(query: string): AnswerMode {
  const q = query.toLowerCase().trim();

  // SYSTEM queries - about the AI itself
  if (
    q.includes('are you') ||
    q.includes('ai behind') ||
    q.includes('model') ||
    q.includes('gemini') ||
    q.includes('gpt')
  ) {
    return 'SYSTEM';
  }

  // REPORT_FACT - reading diagnosis/findings from report
  if (
    q.includes('what is the diagnosis') ||
    q.includes('diagnosis of the report') ||
    q.includes('what does the report say about diagnosis')
  ) {
    return 'REPORT_FACT';
  }

  // NEXT_STEPS - restating recommendations/tests from report
  if (
    q.includes('what tests') ||
    q.includes('what should i do') ||
    q.includes('recommend') ||
    q.includes('next step')
  ) {
    return 'NEXT_STEPS';
  }

  // REPORT_SUMMARY - explaining report contents
  if (
    q.includes('explain') ||
    q.includes('what is in') ||
    q.includes('summarize') ||
    q.includes('simple terms')
  ) {
    return 'REPORT_SUMMARY';
  }

  // Default to REPORT_SUMMARY for safety
  return 'REPORT_SUMMARY';
}

/**
 * Detect query type to determine if medical validators should apply
 * SYSTEM: Questions about the AI itself
 * GENERAL: General health questions not requiring report context
 * MEDICAL_REPORT: Questions requiring report analysis and medical safety
 */
export function detectQueryType(query: string): QueryType {
  const q = query.toLowerCase().trim();

  // SYSTEM queries - about the AI itself
  if (
    q.includes('are you') ||
    q.includes('ai behind') ||
    q.includes('model') ||
    q.includes('gemini') ||
    q.includes('gpt') ||
    q.includes('who made you') ||
    q.includes('who created you')
  ) {
    return 'SYSTEM';
  }

  // MEDICAL_REPORT queries - require report context and safety validation
  if (
    q.includes('report') ||
    q.includes('based on this') ||
    q.includes('results') ||
    q.includes('recommend') ||
    q.includes('concern') ||
    q.includes('diagnosis') ||
    q.includes('finding') ||
    q.includes('test') ||
    q.includes('scan')
  ) {
    return 'MEDICAL_REPORT';
  }

  // Default to GENERAL for other health questions
  return 'GENERAL';
}
