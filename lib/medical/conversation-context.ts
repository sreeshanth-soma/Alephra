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
