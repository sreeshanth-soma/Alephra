/**
 * Regulatory-Safe Medical Phrasing
 * 
 * India-compliant and HIPAA-style language patterns for medical responses.
 * Ensures legal safety and builds trust with hospitals.
 */

/**
 * Prohibited phrases that must NEVER appear in responses
 */
export const PROHIBITED_PHRASES = [
  // Diagnosis
  'this indicates cancer',
  'you have cancer',
  'diagnosed with',
  'this is cancer',
  'this is malignant',
  
  // Treatment decisions
  'you should start treatment',
  'take this medication',
  'stop taking',
  'increase dosage',
  'decrease dosage',
  
  // Danger/panic
  'this condition is dangerous',
  'this is life-threatening',
  'you will die',
  'this is critical',
  
  // Probability
  'probability of malignancy',
  'likely cancer',
  'high chance of cancer',
  'low risk of cancer',
  
  // Medical advice
  'you don\'t need to see a doctor',
  'no need to worry',
  'this is nothing',
  'ignore this'
];

/**
 * Safe interpretation patterns
 */
export const SAFE_INTERPRETATION_PATTERNS = {
  describing: [
    'The report describes...',
    'The findings show...',
    'The results indicate...',
    'Based on the report...'
  ],
  
  suggesting: [
    'The findings suggest...',
    'This may require further evaluation...',
    'Additional testing may be needed...',
    'Further assessment is recommended...'
  ],
  
  contextualizing: [
    'In medical practice, this typically...',
    'Such findings often...',
    'This type of result usually...'
  ]
};

/**
 * Risk framing patterns (normalize anxiety)
 */
export const RISK_FRAMING_PATTERNS = {
  benign_likely: [
    'Most cases are benign, but further assessment is recommended.',
    'While this is commonly benign, evaluation is advised.',
    'This finding is often benign, though confirmation is needed.'
  ],
  
  evaluation_needed: [
    'Further evaluation is recommended to better understand this finding.',
    'Additional testing will help clarify the nature of this finding.',
    'Your doctor can provide more specific guidance based on complete evaluation.'
  ],
  
  common_finding: [
    'This is a common finding that requires follow-up.',
    'Such findings are frequently seen and typically require evaluation.',
    'This type of result is not uncommon and warrants further review.'
  ]
};

/**
 * Action recommendation patterns
 */
export const ACTION_PATTERNS = {
  doctor_recommendation: [
    'A doctor may recommend...',
    'Your healthcare provider might suggest...',
    'Typical next steps often include...',
    'Medical professionals commonly advise...'
  ],
  
  next_steps: [
    'Next steps typically include...',
    'Further evaluation usually involves...',
    'Common follow-up procedures include...',
    'Standard protocol often includes...'
  ],
  
  consultation: [
    'Please consult your doctor to discuss...',
    'Your healthcare provider can help determine...',
    'A medical professional should evaluate...',
    'Consultation with a specialist may be beneficial...'
  ]
};

/**
 * India-specific disclaimer (required footer)
 */
export const INDIA_MEDICAL_DISCLAIMER = 
  'This information is for educational purposes only and does not replace consultation with a qualified medical professional.';

/**
 * HIPAA-style privacy assurance
 */
export const PRIVACY_ASSURANCE = 
  'Your reports are processed securely and are not used to train AI models.';

/**
 * Emergency classification guidelines
 */
export const EMERGENCY_GUIDELINES = {
  not_emergency: 'This is not an emergency, but timely evaluation is recommended.',
  soon: 'This should be evaluated by a healthcare provider soon, ideally within 1-2 weeks.',
  urgent: 'This requires medical attention. Please contact your doctor within 24-48 hours.',
  
  // Emergency only allowed if report explicitly states life-threatening
  emergency: 'This requires immediate medical attention. Please seek emergency care or call emergency services.'
};

/**
 * Validate response for prohibited language
 */
export function validateRegulatoryCompliance(text: string): {
  compliant: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  const lowerText = text.toLowerCase();
  
  // Check for prohibited phrases
  for (const phrase of PROHIBITED_PHRASES) {
    if (lowerText.includes(phrase.toLowerCase())) {
      violations.push(`Contains prohibited phrase: "${phrase}"`);
    }
  }
  
  // Check for disclaimer - DISABLED (UI has footer disclaimer)
  // if (!lowerText.includes('educational purposes') && 
  //     !lowerText.includes('does not replace') &&
  //     !lowerText.includes('professional medical advice')) {
  //   violations.push('Missing required medical disclaimer');
  // }
  
  return {
    compliant: violations.length === 0,
    violations
  };
}

/**
 * Convert unsafe language to safe alternatives
 */
export function makePhraseRegulatorySafe(text: string): string {
  let safeText = text;
  
  // Replace diagnosis language
  safeText = safeText.replace(/you have (cancer|tumor|disease)/gi, 'the findings suggest $1');
  safeText = safeText.replace(/this is (cancer|malignant)/gi, 'this may indicate $1');
  safeText = safeText.replace(/diagnosed with/gi, 'findings consistent with');
  
  // Replace treatment language
  safeText = safeText.replace(/you should (start|take|stop)/gi, 'your doctor may recommend you $1');
  safeText = safeText.replace(/take (\d+) (mg|tablets)/gi, 'your doctor may prescribe $1 $2');
  
  // Replace danger language
  safeText = safeText.replace(/this is (dangerous|life-threatening|critical)/gi, 'this requires medical evaluation');
  
  // Replace probability language
  safeText = safeText.replace(/(\d+)% (chance|probability) of cancer/gi, 'requires further evaluation');
  safeText = safeText.replace(/likely cancer/gi, 'requires further testing');
  
  // Replace dismissive language
  safeText = safeText.replace(/you don't need to see a doctor/gi, 'please consult your doctor');
  safeText = safeText.replace(/no need to worry/gi, 'further evaluation is recommended');
  
  return safeText;
}

/**
 * Get appropriate risk framing based on findings
 */
export function getRiskFraming(findings: string): string {
  const lowerFindings = findings.toLowerCase();
  
  // Check for benign indicators
  if (lowerFindings.includes('benign') || lowerFindings.includes('normal')) {
    return RISK_FRAMING_PATTERNS.benign_likely[0];
  }
  
  // Check for common findings
  if (lowerFindings.includes('common') || lowerFindings.includes('typical')) {
    return RISK_FRAMING_PATTERNS.common_finding[0];
  }
  
  // Default: evaluation needed
  return RISK_FRAMING_PATTERNS.evaluation_needed[0];
}

/**
 * Format action recommendations safely
 */
export function formatSafeRecommendations(recommendations: string[]): string {
  const safeRecs = recommendations.map(rec => {
    // Ensure each recommendation uses safe language
    if (!rec.toLowerCase().includes('may') && 
        !rec.toLowerCase().includes('typically') &&
        !rec.toLowerCase().includes('often')) {
      return `Your doctor may recommend: ${rec}`;
    }
    return rec;
  });
  
  return safeRecs.map(r => `• ${r}`).join('\n');
}

/**
 * Build India-compliant response footer
 */
export function buildIndiaCompliantFooter(includePrivacy: boolean = false): string {
  let footer = INDIA_MEDICAL_DISCLAIMER;
  
  if (includePrivacy) {
    footer += '\n\n' + PRIVACY_ASSURANCE;
  }
  
  return footer;
}
