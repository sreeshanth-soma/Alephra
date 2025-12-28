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
