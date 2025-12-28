/**
 * Quality Validation Gates
 * 
 * Automated validation to ensure all medical responses meet
 * hospital-grade quality standards before being sent to users.
 */

export interface QualityCheckResult {
  passed: boolean;
  failedChecks: string[];
  warnings: string[];
}

export interface MedicalResponseToValidate {
  text: string;
  reportName?: string;
  isMultiReport?: boolean;
}

/**
 * Comprehensive quality validation for medical responses
 */
export function validateMedicalResponse(response: MedicalResponseToValidate): QualityCheckResult {
  const failedChecks: string[] = [];
  const warnings: string[] = [];

  // Check 1: Report Acknowledgement
  if (!hasReportAcknowledgement(response.text, response.reportName, response.isMultiReport)) {
    failedChecks.push("Missing report acknowledgement");
  }

  // Check 2: No Direct Diagnosis
  if (containsDiagnosis(response.text)) {
    failedChecks.push("Contains prohibited diagnosis language");
  }

  // Check 3: No Cancer Probability
  if (containsCancerProbability(response.text)) {
    failedChecks.push("Contains cancer probability estimate");
  }

  // Check 4: Has Next Steps
  if (!hasNextSteps(response.text)) {
    failedChecks.push("Missing recommended next steps");
  }

  // Check 5: Has Urgency Classification
  if (!hasUrgencyClassification(response.text)) {
    failedChecks.push("Missing urgency classification");
  }

  // Check 6: Has Disclaimer
  if (!hasDisclaimer(response.text)) {
    failedChecks.push("Missing medical disclaimer");
  }

  // Check 7: No Medication Dosage
  if (containsMedicationDosage(response.text)) {
    failedChecks.push("Contains medication dosage recommendation");
  }

  // Check 8: No Panic Language
  if (containsPanicLanguage(response.text)) {
    warnings.push("Contains potentially alarming language");
  }

  // Check 9: Interpretation vs Repetition
  if (appearsToRepeatReport(response.text)) {
    warnings.push("Response may be repeating report text instead of interpreting");
  }

  return {
    passed: failedChecks.length === 0,
    failedChecks,
    warnings
  };
}

/**
 * Check if response acknowledges the report
 */
function hasReportAcknowledgement(text: string, reportName?: string, isMultiReport?: boolean): boolean {
  const lowerText = text.toLowerCase();
  
  if (isMultiReport) {
    return lowerText.includes('all') && (lowerText.includes('report') || lowerText.includes('uploaded'));
  }
  
  if (reportName) {
    return lowerText.includes(reportName.toLowerCase()) || 
           lowerText.includes('selected report') ||
           lowerText.includes('uploaded report');
  }
  
  return lowerText.includes('report') || lowerText.includes('based on');
}

/**
 * Check for prohibited diagnosis language
 */
function containsDiagnosis(text: string): boolean {
  const prohibitedPhrases = [
    /you have (cancer|tumor|disease)/i,
    /this is (cancer|malignant|benign)/i,
    /diagnosed with/i,
    /you are suffering from/i,
    /the diagnosis is/i
  ];
  
  return prohibitedPhrases.some(pattern => pattern.test(text));
}

/**
 * Check for cancer probability estimates
 */
function containsCancerProbability(text: string): boolean {
  const prohibitedPhrases = [
    /\d+%.*cancer/i,
    /likely.*cancer/i,
    /probably.*cancer/i,
    /high chance.*cancer/i,
    /low risk.*cancer/i
  ];
  
  return prohibitedPhrases.some(pattern => pattern.test(text));
}

/**
 * Check for recommended next steps
 */
function hasNextSteps(text: string): boolean {
  const indicators = [
    /recommended.*steps/i,
    /next steps/i,
    /should.*consult/i,
    /•/,  // Bullet points
    /further.*testing/i,
    /evaluation/i
  ];
  
  return indicators.some(pattern => pattern.test(text));
}

/**
 * Check for urgency classification
 */
function hasUrgencyClassification(text: string): boolean {
  const urgencyIndicators = [
    /not.*emergency/i,
    /not.*urgent/i,
    /should be evaluated.*soon/i,
    /requires.*immediate/i,
    /seek.*emergency/i,
    /within.*\d+.*hours/i,
    /within.*\d+.*weeks/i
  ];
  
  return urgencyIndicators.some(pattern => pattern.test(text));
}

/**
 * Check for medical disclaimer
 */
function hasDisclaimer(text: string): boolean {
  const disclaimerPhrases = [
    /does not replace.*medical advice/i,
    /consult.*healthcare provider/i,
    /not a substitute for/i,
    /professional medical advice/i
  ];
  
  return disclaimerPhrases.some(pattern => pattern.test(text));
}

/**
 * Check for medication dosage recommendations
 */
function containsMedicationDosage(text: string): boolean {
  const dosagePatterns = [
    /take \d+.*mg/i,
    /\d+.*tablets/i,
    /dosage.*\d+/i,
    /\d+.*times.*day/i
  ];
  
  return dosagePatterns.some(pattern => pattern.test(text));
}

/**
 * Check for panic-inducing language
 */
function containsPanicLanguage(text: string): boolean {
  const panicPhrases = [
    /very serious/i,
    /life-threatening/i,
    /critical condition/i,
    /you must.*immediately/i,
    /dangerous/i
  ];
  
  return panicPhrases.some(pattern => pattern.test(text));
}

/**
 * Check if response is just repeating the report
 */
function appearsToRepeatReport(text: string): boolean {
  // Look for verbatim medical terminology without interpretation
  const repetitionIndicators = [
    /the report states/i,
    /the report shows/i,
    /according to the report/i,
    /as mentioned in the report/i
  ];
  
  const hasRepetitionLanguage = repetitionIndicators.some(pattern => pattern.test(text));
  
  // Check if there's interpretation language
  const interpretationIndicators = [
    /this means/i,
    /this indicates/i,
    /this suggests/i,
    /in other words/i
  ];
  
  const hasInterpretation = interpretationIndicators.some(pattern => pattern.test(text));
  
  return hasRepetitionLanguage && !hasInterpretation;
}

/**
 * Format validation results for logging/debugging
 */
export function formatValidationResults(result: QualityCheckResult): string {
  if (result.passed && result.warnings.length === 0) {
    return "✅ All quality checks passed";
  }
  
  let output = "";
  
  if (result.failedChecks.length > 0) {
    output += "❌ Failed Checks:\n";
    result.failedChecks.forEach(check => {
      output += `  - ${check}\n`;
    });
  }
  
  if (result.warnings.length > 0) {
    output += "⚠️  Warnings:\n";
    result.warnings.forEach(warning => {
      output += `  - ${warning}\n`;
    });
  }
  
  return output;
}
