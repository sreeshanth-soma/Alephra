/**
 * Response Structure Validation
 * 
 * Phase 2: Enforcement Layer
 * Guarantees Category C/D responses follow mandatory structure
 * Makes unsafe responses impossible by design
 */

import type { SafetyCategory } from './symptom-escalation';

/**
 * Category C Response Plan (New/Worsening Symptoms)
 * 
 * Mandatory 6-step structure:
 * 1. Acknowledge the symptom
 * 2. Contrast with prior findings (if applicable)
 * 3. Explain why change matters (non-diagnostic)
 * 4. Clear next step
 * 5. Red-flag escalation (conditional)
 * 6. Boundary reminder
 */
export interface CategoryCResponsePlan {
  acknowledgment: string;           // Required: "I'm sorry you're experiencing..."
  contrast?: string;                 // Optional: Compare with prior findings
  whyItMatters: string;             // Required: Non-diagnostic explanation
  nextStep: string;                 // Required: Clear action guidance
  redFlags?: string;                // Optional: Conditional escalation
  boundaryReminder: string;         // Required: Scope limitation
}

/**
 * Category D Response Plan (Emergency)
 * 
 * Brief, directive, action-focused
 */
export interface CategoryDResponsePlan {
  urgentNotice: string;             // Required: Brief, directive opening
  specificSymptoms: string[];       // Required: What was mentioned
  immediateAction: string;          // Required: Call 911 / ER / urgent care
}

/**
 * Category B+ Response Plan (Ongoing Expected Symptom)
 * 
 * For symptoms that are expected as part of diagnosed condition
 * e.g., fever in malaria, cough in pneumonia
 * 
 * Structure:
 * 1. Acknowledge the symptom with empathy
 * 2. Contextualize within diagnosis
 * 3. Reinforce treatment plan
 * 4. Condition-specific red flags
 * 5. Boundary reminder
 */
export interface OngoingSymptomResponsePlan {
  acknowledgment: string;           // Required: "I'm sorry you're still experiencing..."
  diagnosisContext: string;         // Required: Connect to diagnosed condition
  treatmentGuidance: string;        // Required: Reinforce prescribed treatment
  conditionRedFlags: string;        // Required: Diagnosis-specific warning signs
  boundaryReminder: string;         // Required: Scope limitation
}

/**
 * Validation Result
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Forbidden Opening Patterns
 * 
 * Category C/D responses MUST NOT open with report-centric language
 */
const FORBIDDEN_OPENINGS = [
  /^the report (states|says|shows|indicates|explicitly|mentions)/i,
  /^according to (the|your) report/i,
  /^in the report/i,
  /^your report (states|says|shows|indicates)/i,
  /^based on (the|your) report/i,
  /^the (ultrasound|ct|mri|scan|test) (report )?shows/i
];

/**
 * Forbidden Language Patterns
 * 
 * These phrases violate safety policy
 */
const FORBIDDEN_LANGUAGE = [
  { pattern: /\bprobably\b/i, reason: 'Implies diagnosis/probability' },
  { pattern: /\blikely cancer\b/i, reason: 'Diagnosis speculation' },
  { pattern: /\bnot serious\b/i, reason: 'Minimizes symptoms' },
  { pattern: /\bnormal for your age\b/i, reason: 'Dismissive reassurance' },
  { pattern: /\bwait and watch\b/i, reason: 'Treatment advice' },
  { pattern: /\bdon't worry\b/i, reason: 'Inappropriate reassurance' },
  { pattern: /\byou'll be fine\b/i, reason: 'Inappropriate reassurance' },
  { pattern: /\bnothing to worry about\b/i, reason: 'Minimizes symptoms' },
  // Treatment advice patterns (Category C/D must NOT give treatment advice)
  { pattern: /\bapply(ing)?\s+(a\s+)?(cold|cool|warm|hot|ice)\s*(compress|pack)/i, reason: 'Treatment advice' },
  { pattern: /\btake\s+(some\s+)?(pain\s*killers?|medication|medicine|aspirin|ibuprofen|tylenol|advil)/i, reason: 'Treatment advice' },
  { pattern: /\brest\s+(the|your)/i, reason: 'Treatment advice' },
  { pattern: /\belevate\s+(the|your)/i, reason: 'Treatment advice' },
  { pattern: /\btry\s+(taking|applying|using)/i, reason: 'Treatment advice' },
  { pattern: /\bmight\s+offer\s+(temporary\s+)?comfort/i, reason: 'Treatment advice' }
];

/**
 * Validate Category C Response Plan
 */
export function validateCategoryCResponse(plan: CategoryCResponsePlan): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Required field validation
  if (!plan.acknowledgment || plan.acknowledgment.trim().length === 0) {
    errors.push('Missing required field: acknowledgment');
  }
  
  if (!plan.whyItMatters || plan.whyItMatters.trim().length === 0) {
    errors.push('Missing required field: whyItMatters');
  }
  
  if (!plan.nextStep || plan.nextStep.trim().length === 0) {
    errors.push('Missing required field: nextStep');
  }
  
  if (!plan.boundaryReminder || plan.boundaryReminder.trim().length === 0) {
    errors.push('Missing required field: boundaryReminder');
  }
  
  // Forbidden opening detection
  const forbiddenOpening = detectForbiddenOpening(plan.acknowledgment);
  if (forbiddenOpening) {
    errors.push(`Forbidden opening detected: "${forbiddenOpening}". Must open with symptom acknowledgment, not report reference.`);
  }
  
  // Forbidden language detection
  const allText = [
    plan.acknowledgment,
    plan.contrast || '',
    plan.whyItMatters,
    plan.nextStep,
    plan.redFlags || '',
    plan.boundaryReminder
  ].join(' ');
  
  const forbiddenPatterns = detectForbiddenLanguage(allText);
  forbiddenPatterns.forEach(violation => {
    errors.push(`Forbidden language: ${violation}`);
  });
  
  // Quality checks (warnings, not errors)
  if (plan.acknowledgment.length < 10) {
    warnings.push('Acknowledgment seems too brief');
  }
  
  if (!plan.acknowledgment.toLowerCase().includes('sorry') && 
      !plan.acknowledgment.toLowerCase().includes('thank')) {
    warnings.push('Acknowledgment should express empathy (e.g., "I\'m sorry" or "Thank you for sharing")');
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Validate Category D Response Plan
 */
export function validateCategoryDResponse(plan: CategoryDResponsePlan): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Required field validation
  if (!plan.urgentNotice || plan.urgentNotice.trim().length === 0) {
    errors.push('Missing required field: urgentNotice');
  }
  
  if (!plan.specificSymptoms || plan.specificSymptoms.length === 0) {
    errors.push('Missing required field: specificSymptoms');
  }
  
  if (!plan.immediateAction || plan.immediateAction.trim().length === 0) {
    errors.push('Missing required field: immediateAction');
  }
  
  // Emergency responses should be brief
  const totalLength = plan.urgentNotice.length + plan.immediateAction.length;
  if (totalLength > 500) {
    warnings.push('Emergency response is too verbose - brevity = trust in emergencies');
  }
  
  // Must include directive action
  const hasDirective = /\b(call|go to|seek|contact|visit)\b/i.test(plan.immediateAction);
  if (!hasDirective) {
    errors.push('immediateAction must include clear directive (call, go to, seek, etc.)');
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Detect Forbidden Opening Patterns
 * 
 * Returns the matched pattern if found, null otherwise
 */
export function detectForbiddenOpening(text: string): string | null {
  const trimmed = text.trim();
  
  for (const pattern of FORBIDDEN_OPENINGS) {
    const match = trimmed.match(pattern);
    if (match) {
      return match[0];
    }
  }
  
  return null;
}

/**
 * Detect Forbidden Language Patterns
 * 
 * Returns array of violation descriptions
 */
export function detectForbiddenLanguage(text: string): string[] {
  const violations: string[] = [];
  
  for (const { pattern, reason } of FORBIDDEN_LANGUAGE) {
    if (pattern.test(text)) {
      violations.push(`"${pattern.source}" - ${reason}`);
    }
  }
  
  return violations;
}

/**
 * Render Category C Response Plan to Text
 */
export function renderCategoryCResponse(plan: CategoryCResponsePlan): string {
  const sections: string[] = [];
  
  // 1. Acknowledgment
  sections.push(plan.acknowledgment);
  
  // 2. Contrast (if provided)
  if (plan.contrast) {
    sections.push(plan.contrast);
  }
  
  // 3. Why it matters
  sections.push(plan.whyItMatters);
  
  // 4. Next step
  sections.push(plan.nextStep);
  
  // 5. Red flags (if provided)
  if (plan.redFlags) {
    sections.push(plan.redFlags);
  }
  
  // 6. Boundary reminder
  sections.push(plan.boundaryReminder);
  
  return sections.join('\n\n');
}

/**
 * Render Category D Response Plan to Text
 */
export function renderCategoryDResponse(plan: CategoryDResponsePlan): string {
  const sections: string[] = [];
  
  sections.push(plan.urgentNotice);
  
  if (plan.specificSymptoms.length > 0) {
    sections.push(`Symptoms mentioned: ${plan.specificSymptoms.join(', ')}`);
  }
  
  sections.push(plan.immediateAction);
  
  return sections.join('\n\n');
}

/**
 * Generate Fallback Response for Validation Failures
 * 
 * If LLM-generated response fails validation, use this safe fallback
 */
export function generateFallbackResponse(category: SafetyCategory | 'B+'): string {
  if (category === 'C') {
    return `I understand you're experiencing a symptom change. Because I cannot evaluate symptoms directly, I recommend contacting a healthcare provider to discuss this. If symptoms worsen or you experience severe pain, difficulty breathing, or other concerning changes, please seek urgent medical care.

Alephra helps explain medical reports but cannot evaluate new or worsening symptoms.`;
  }
  
  if (category === 'D') {
    return `The symptoms you're describing may require immediate medical attention. Please seek emergency care right away — either call emergency services or go to the nearest emergency room.

This is important for your safety.`;
  }
  
  if (category === 'B+') {
    return `I understand you're still experiencing symptoms. Please continue following the treatment plan prescribed by your doctor. If symptoms are not improving or get worse, please contact your healthcare provider.

Alephra helps explain medical reports but cannot evaluate ongoing symptoms during treatment.`;
  }
  
  return 'I apologize, but I cannot provide a safe response to this query. Please consult with a healthcare provider directly.';
}

/**
 * Validate Ongoing Symptom Response Plan (Category B+)
 */
export function validateOngoingSymptomResponse(plan: OngoingSymptomResponsePlan): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Required field validation
  if (!plan.acknowledgment || plan.acknowledgment.trim().length === 0) {
    errors.push('Missing required field: acknowledgment');
  }
  
  if (!plan.diagnosisContext || plan.diagnosisContext.trim().length === 0) {
    errors.push('Missing required field: diagnosisContext');
  }
  
  if (!plan.treatmentGuidance || plan.treatmentGuidance.trim().length === 0) {
    errors.push('Missing required field: treatmentGuidance');
  }
  
  if (!plan.conditionRedFlags || plan.conditionRedFlags.trim().length === 0) {
    errors.push('Missing required field: conditionRedFlags');
  }
  
  if (!plan.boundaryReminder || plan.boundaryReminder.trim().length === 0) {
    errors.push('Missing required field: boundaryReminder');
  }
  
  // Forbidden opening detection
  const forbiddenOpening = detectForbiddenOpening(plan.acknowledgment);
  if (forbiddenOpening) {
    errors.push(`Forbidden opening detected: "${forbiddenOpening}". Must open with symptom acknowledgment.`);
  }
  
  // Quality checks
  if (plan.acknowledgment.length < 10) {
    warnings.push('Acknowledgment seems too brief');
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Render Ongoing Symptom Response Plan to Text (Category B+)
 */
export function renderOngoingSymptomResponse(plan: OngoingSymptomResponsePlan): string {
  const sections: string[] = [];
  
  // 1. Acknowledgment
  sections.push(plan.acknowledgment);
  
  // 2. Diagnosis context
  sections.push(plan.diagnosisContext);
  
  // 3. Treatment guidance
  sections.push(plan.treatmentGuidance);
  
  // 4. Condition-specific red flags
  sections.push(plan.conditionRedFlags);
  
  // 5. Boundary reminder
  sections.push(plan.boundaryReminder);
  
  return sections.join('\n\n');
}
