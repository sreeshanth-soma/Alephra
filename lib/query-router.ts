/**
 * Smart Query Router - Routes queries to appropriate model and caches answers
 * Checkpoint 3: Clean Prompt Template + Smart Routing
 */

import crypto from 'crypto';

// ============================================
// QUERY COMPLEXITY CLASSIFIER
// ============================================

// Simple query patterns - can be answered quickly with smaller model
const SIMPLE_QUERY_PATTERNS = [
  /^what\s+(is|are)\s+(the|my)?\s*(diagnosis|result|finding)/i,
  /^(tell|show|give)\s+me\s+(the|my)?\s*(summary|overview)/i,
  /^(is|are)\s+(this|it|there)\s+(normal|abnormal|serious)/i,
  /^what\s+does\s+(this|the)\s+report\s+say/i,
  /^(thank|thanks|bye|hello|hi|ok|okay|yes|no)\b/i,
  /^how\s+(am|are)\s+(i|my)/i,
  /^what\s+(medications|medicines)\s+(am|are)/i,
];

// Complex query patterns - need full model with more context
const COMPLEX_QUERY_PATTERNS = [
  /explain.*implications/i,
  /what.*cause.*and.*how/i,
  /compare.*with/i,
  /analyze.*in\s+context/i,
  /relationship.*between.*and/i,
  /long[\s-]?term.*effects/i,
  /multiple.*factors/i,
  /differential\s+diagnosis/i,
  /treatment\s+options/i,
  /prognosis/i,
];

export type QueryComplexity = 'simple' | 'complex';

/**
 * Classify query complexity for model routing
 */
export function classifyQuery(query: string): QueryComplexity {
  const normalizedQuery = query.toLowerCase().trim();
  
  // Check for complex patterns first (higher priority)
  for (const pattern of COMPLEX_QUERY_PATTERNS) {
    if (pattern.test(normalizedQuery)) {
      return 'complex';
    }
  }
  
  // Check for simple patterns
  for (const pattern of SIMPLE_QUERY_PATTERNS) {
    if (pattern.test(normalizedQuery)) {
      return 'simple';
    }
  }
  
  // Default based on query length
  // Short queries are usually simple, long ones complex
  if (normalizedQuery.length < 50) {
    return 'simple';
  }
  
  // Multi-part questions are complex
  if (normalizedQuery.includes(' and ') || normalizedQuery.includes('?') && normalizedQuery.split('?').length > 2) {
    return 'complex';
  }
  
  return 'simple'; // Default to simple for efficiency
}

// ============================================
// ANSWER CACHE WITH TTL
// ============================================

interface CachedAnswer {
  answer: string;
  timestamp: number;
  ttlMs: number;
}

// In-memory cache for answers
const answerCache = new Map<string, CachedAnswer>();
const ANSWER_CACHE_MAX = 200;
const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Generate cache key from query and report hash
 */
function generateCacheKey(query: string, reportData: string): string {
  const reportHash = crypto.createHash('md5').update(reportData).digest('hex').substring(0, 8);
  const queryNormalized = query.toLowerCase().trim().substring(0, 100);
  return `${reportHash}|${queryNormalized}`;
}

/**
 * Get cached answer if available and not expired
 */
export function getCachedAnswer(query: string, reportData: string): string | null {
  const key = generateCacheKey(query, reportData);
  const cached = answerCache.get(key);
  
  if (!cached) return null;
  
  const now = Date.now();
  if (now - cached.timestamp > cached.ttlMs) {
    // Expired - remove from cache
    answerCache.delete(key);
    return null;
  }
  
  console.log(`Cache hit for query: "${query.substring(0, 50)}..."`);
  return cached.answer;
}

/**
 * Store answer in cache with TTL
 */
export function cacheAnswer(
  query: string, 
  reportData: string, 
  answer: string, 
  ttlMs: number = DEFAULT_TTL_MS
): void {
  const key = generateCacheKey(query, reportData);
  
  // Enforce cache size limit (LRU-like - remove oldest)
  if (answerCache.size >= ANSWER_CACHE_MAX) {
    const firstKey = answerCache.keys().next().value;
    if (firstKey) {
      answerCache.delete(firstKey);
    }
  }
  
  answerCache.set(key, {
    answer,
    timestamp: Date.now(),
    ttlMs
  });
  
  console.log(`Cached answer for query: "${query.substring(0, 50)}..." (TTL: ${ttlMs}ms)`);
}

/**
 * Clear expired entries from cache
 */
export function cleanupCache(): void {
  const now = Date.now();
  let removed = 0;
  
  for (const [key, cached] of Array.from(answerCache.entries())) {
    if (now - cached.timestamp > cached.ttlMs) {
      answerCache.delete(key);
      removed++;
    }
  }
  
  if (removed > 0) {
    console.log(`Cache cleanup: removed ${removed} expired entries`);
  }
}

// ============================================
// MODEL SELECTION
// ============================================

export const MODELS = {
  FAST: 'gemini-flash-lite-latest',     // For simple queries - fast & cheap
  FULL: 'gemini-2.0-flash',              // For complex queries - better quality
} as const;

export type ModelType = typeof MODELS[keyof typeof MODELS];

/**
 * Get model based on query complexity
 */
export function getModelForQuery(query: string): ModelType {
  const complexity = classifyQuery(query);
  const model = complexity === 'complex' ? MODELS.FULL : MODELS.FAST;
  console.log(`Query complexity: ${complexity} -> Using model: ${model}`);
  return model;
}

// ============================================
// EXPORTS
// ============================================

export { generateCacheKey };
