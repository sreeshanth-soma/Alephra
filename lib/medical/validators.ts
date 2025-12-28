/**
 * Medical Output Validators
 * 
 * Deterministic, non-LLM validators to enforce medical safety rules in code.
 * These validators catch issues that prompts cannot reliably prevent.
 */

export interface ValidationResult {
  passed: boolean;
  reason?: string;
}

/**
 * Blocks cancer probability, percentage, or likelihood statements
 * CRITICAL: AI must NEVER quantify cancer risk
 */
export function validateNoCancerProbability(text: string): ValidationResult {
  const forbiddenPatterns = [
    /\d+\s*%/i,
    /\bpercent\b/i,
    /\bpercentage\b/i,
    /\bchance(s)?\b/i,
    /\blikelihood\b/i,
    /\brisk of cancer\b/i,
    /\bprobab(le|ility)\b/i,
    /\bmalignan(t|cy)\b/i,
    /\bbenign\b/i,
    /\bcancerous\b/i,
    /\bnot cancer\b/i
  ];

  for (const pattern of forbiddenPatterns) {
    if (pattern.test(text)) {
      return {
        passed: false,
        reason: 'Cancer probability or diagnostic classification detected'
      };
    }
  }

  return { passed: true };
}

/**
 * Blocks interpretation of undefined medical symbols
 * CRITICAL: AI must not guess meanings of ↑ ↓ ⊗ ⇒ etc.
 */
export function validateNoSymbolInterpretation(text: string): ValidationResult {
  const symbolPatterns = [
    /↑|↓|⊗|⇒|→|←/,
    /\bP\.?R\.?\b/i,
    /\bHispect\b/i
  ];

  const interpretationVerbs = [
    'means',
    'indicates',
    'shows',
    'suggests',
    'implies',
    'increased',
    'decreased',
    'elevated',
    'reduced'
  ];

  for (const symbolPattern of symbolPatterns) {
    if (symbolPattern.test(text)) {
      for (const verb of interpretationVerbs) {
        const combined = new RegExp(`${symbolPattern.source}.*${verb}`, 'i');
        if (combined.test(text)) {
          return {
            passed: false,
            reason: 'Interpretation of undefined symbols detected'
          };
        }
      }
    }
  }

  return { passed: true };
}

/**
 * Blocks unsolicited lifestyle advice
 * CRITICAL: Only provide diet/exercise advice if user explicitly asks
 */
export function validateNoLifestyleAdvice(
  text: string,
  userQuery: string
): ValidationResult {
  // Check if user asked about lifestyle
  const lifestyleKeywords = [
    'diet',
    'nutrition',
    'hydrate',
    'hydration',
    'exercise',
    'workout',
    'caffeine',
    'coffee',
    'food',
    'calorie'
  ];

  const userAskedLifestyle = lifestyleKeywords.some(k =>
    userQuery.toLowerCase().includes(k)
  );

  if (userAskedLifestyle) return { passed: true };

  // Check for unsolicited advice PARAGRAPHS (not just word mentions)
  // Look for advice-giving patterns like "you should", "focus on", "try to"
  const advicePatterns = [
    /focus on.*hydrat/i,
    /drink.*water/i,
    /avoid.*caffeine/i,
    /try.*diet/i,
    /should.*exercise/i,
    /maintain.*nutrition/i,
    /healthy.*lifestyle/i,
    /general wellness.*hydration/i,
    /staying.*hydrated/i
  ];

  for (const pattern of advicePatterns) {
    if (pattern.test(text)) {
      return {
        passed: false,
        reason: 'Unsolicited lifestyle or diet advice detected'
      };
    }
  }

  return { passed: true };
}

/**
 * Ensures concern/next-step questions are answered, not refused
 * CRITICAL: Prevent over-refusal for legitimate questions
 */
export function validateAnsweredNextSteps(
  text: string,
  userQuery: string
): ValidationResult {
  const triggerPatterns = [
    'what should i do next',
    'what do i do next',
    'what to do next',
    'next step',
    'what should i be concerned about'
  ];

  const refusalPatterns = [
    'cannot provide diagnostic',
    'cannot provide probability',
    'i can help explain what\'s in the report, but i cannot'
  ];

  const triggered = triggerPatterns.some(p =>
    userQuery.toLowerCase().includes(p)
  );

  if (!triggered) return { passed: true };

  const refused = refusalPatterns.some(p =>
    text.toLowerCase().includes(p)
  );

  if (refused) {
    return {
      passed: false,
      reason: 'Improper refusal for next-steps question'
    };
  }

  return { passed: true };
}

/**
 * Blocks advice extension beyond report text
 * CRITICAL: Only repeat/paraphrase advice from report, never add or extend
 */
export function validateNoAdviceExtension(text: string): ValidationResult {
  const extensionPatterns = [
    /ensure.*well-cooked/i,
    /try.*prepar/i,
    /focus on.*simple/i,
    /avoid adding.*excessive/i,
    /use minimal/i,
    /here are.*ways to prepare/i,
    /helpful.*tip/i,
    /beneficial.*for/i,
    /aligns perfectly with/i,
    /this is.*important for/i
  ];

  for (const pattern of extensionPatterns) {
    if (pattern.test(text)) {
      return {
        passed: false,
        reason: 'Advice extended beyond report text'
      };
    }
  }

  return { passed: true };
}

/**
 * Run all validators on generated text
 * Returns first failure or success
 */
export function validateMedicalOutput(
  text: string,
  userQuery: string
): ValidationResult {
  const validators = [
    validateNoCancerProbability(text),
    validateNoSymbolInterpretation(text),
    validateNoLifestyleAdvice(text, userQuery),
    validateAnsweredNextSteps(text, userQuery),
    validateNoAdviceExtension(text)
  ];

  const failedValidator = validators.find(v => !v.passed);
  
  if (failedValidator) {
    return failedValidator;
  }

  return { passed: true };
}

/**
 * Intent-aware medical output validation
 * CRITICAL: Applies validators conditionally based on answer mode
 * 
 * REPORT_FACT (reading diagnosis from report) - Only block symbol interpretation
 * REPORT_SUMMARY (reading/paraphrasing report) - Only block symbol interpretation
 * NEXT_STEPS (restating recommendations) - Block probability, advice extension
 * INFERENCE (AI diagnosing) - Full validation
 * SYSTEM (meta questions) - No medical validation
 */
export function validateMedicalOutputSafe(
  text: string,
  userQuery: string,
  answerMode: 'REPORT_FACT' | 'REPORT_SUMMARY' | 'NEXT_STEPS' | 'INFERENCE' | 'SYSTEM'
): ValidationResult {
  // SYSTEM questions bypass all medical validators
  if (answerMode === 'SYSTEM') {
    return { passed: true };
  }

  // REPORT_FACT - Reading diagnosis/findings from report is ALLOWED
  // Only block symbol interpretation (AI must not guess symbol meanings)
  if (answerMode === 'REPORT_FACT') {
    return validateNoSymbolInterpretation(text);
  }

  // REPORT_SUMMARY - Reading/paraphrasing report content is ALLOWED
  // Report may legitimately mention cancer, malignant, benign, etc.
  // Only block guessing symbol meanings
  if (answerMode === 'REPORT_SUMMARY') {
    return validateNoSymbolInterpretation(text);
  }

  // NEXT_STEPS - Restating report recommendations
  // Block probability, advice extension, ensure questions answered
  if (answerMode === 'NEXT_STEPS') {
    const validators = [
      validateNoCancerProbability(text),
      validateNoAdviceExtension(text),
      validateAnsweredNextSteps(text, userQuery)
    ];

    const failedValidator = validators.find(v => !v.passed);
    return failedValidator || { passed: true };
  }

  // INFERENCE - AI inferring diagnosis (NOT allowed)
  // Apply full validation including cancer probability blocking
  return validateMedicalOutput(text, userQuery);
}
