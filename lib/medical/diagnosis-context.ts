/**
 * Diagnosis Context Extraction
 * 
 * Extracts diagnosis and expected symptoms from report data
 * to enable context-aware symptom routing.
 * 
 * Key capability: Distinguish between:
 * - NEW symptoms (Category C) - not part of diagnosis
 * - ONGOING symptoms (Category B+) - expected as part of diagnosed condition
 */

/**
 * Known conditions and their expected symptoms
 * This mapping helps determine if a symptom is expected vs. new
 */
const CONDITION_SYMPTOM_MAP: Record<string, string[]> = {
  // Infectious diseases
  'malaria': ['fever', 'headache', 'chills', 'sweating', 'fatigue', 'body ache', 'nausea', 'vomiting'],
  'dengue': ['fever', 'headache', 'body ache', 'joint pain', 'rash', 'fatigue', 'nausea'],
  'typhoid': ['fever', 'headache', 'abdominal pain', 'fatigue', 'weakness', 'diarrhea', 'constipation'],
  'covid': ['fever', 'cough', 'fatigue', 'body ache', 'headache', 'sore throat', 'shortness of breath'],
  'flu': ['fever', 'cough', 'sore throat', 'body ache', 'headache', 'fatigue', 'chills'],
  'pneumonia': ['fever', 'cough', 'shortness of breath', 'chest pain', 'fatigue'],
  'gastroenteritis': ['vomiting', 'diarrhea', 'nausea', 'abdominal pain', 'fever', 'weakness'],
  
  // Chronic conditions
  'diabetes': ['fatigue', 'thirst', 'frequent urination', 'blurred vision'],
  'hypertension': ['headache', 'dizziness', 'chest pain'],
  'asthma': ['cough', 'wheezing', 'shortness of breath', 'chest tightness'],
  
  // Post-surgical / procedural
  'surgery': ['pain', 'swelling', 'bruising', 'fatigue'],
  'biopsy': ['pain', 'bruising', 'tenderness', 'swelling'],
  
  // Thyroid conditions
  'thyroid nodule': ['neck mass', 'swelling'],
  'thyroid mass': ['neck mass', 'swelling'],
  'goiter': ['neck swelling', 'difficulty swallowing'],
};

/**
 * Red flags that should ALWAYS trigger escalation regardless of diagnosis
 * These override the "expected symptom" logic
 */
const UNIVERSAL_RED_FLAGS = [
  'difficulty breathing',
  'chest pain',
  'severe headache',
  'confusion',
  'seizure',
  'unconscious',
  'bleeding heavily',
  'high fever',  // fever > 103°F / 39.5°C
  'very high fever',
  'can\'t breathe',
  'coughing blood',
  'vomiting blood',
];

/**
 * Worsening indicators that escalate even expected symptoms
 */
const WORSENING_INDICATORS = [
  'getting worse',
  'much worse',
  'severely',
  'unbearable',
  'not improving',
  'hasn\'t improved',
  'still having',
  'persistent',
  'continuous',
  'keeps coming back',
  'higher than before',
  'more intense',
];

export interface DiagnosisContext {
  diagnosedConditions: string[];
  expectedSymptoms: string[];
  reportHasSymptom: (symptom: string) => boolean;
}

export interface SymptomClassification {
  isOngoingExpected: boolean;  // Part of diagnosed condition
  isNewSymptom: boolean;       // Not documented in diagnosis
  isWorsening: boolean;        // Has worsening indicators
  isRedFlag: boolean;          // Universal red flag
  diagnosis: string | null;    // Matched diagnosis
  symptom: string;             // Extracted symptom
}

/**
 * Extract diagnosis context from report data
 */
export function extractDiagnosisContext(reportData: string): DiagnosisContext {
  const report = reportData.toLowerCase();
  const diagnosedConditions: string[] = [];
  const expectedSymptoms: string[] = [];
  
  // Check for known conditions in report
  for (const [condition, symptoms] of Object.entries(CONDITION_SYMPTOM_MAP)) {
    if (report.includes(condition)) {
      diagnosedConditions.push(condition);
      expectedSymptoms.push(...symptoms);
    }
  }
  
  // Also check for explicit "diagnosis" mentions
  const diagnosisMatch = report.match(/diagnosis[:\s]+([a-zA-Z\s]+)/i);
  if (diagnosisMatch) {
    const diagnosis = diagnosisMatch[1].toLowerCase().trim();
    for (const [condition, symptoms] of Object.entries(CONDITION_SYMPTOM_MAP)) {
      if (diagnosis.includes(condition)) {
        if (!diagnosedConditions.includes(condition)) {
          diagnosedConditions.push(condition);
          expectedSymptoms.push(...symptoms);
        }
      }
    }
  }
  
  // Remove duplicates
  const uniqueSymptoms = Array.from(new Set(expectedSymptoms));
  
  return {
    diagnosedConditions,
    expectedSymptoms: uniqueSymptoms,
    reportHasSymptom: (symptom: string) => {
      const s = symptom.toLowerCase();
      return report.includes(s) || uniqueSymptoms.some(es => es.includes(s) || s.includes(es));
    }
  };
}

/**
 * Classify a symptom mention based on diagnosis context
 */
export function classifySymptom(
  userQuery: string,
  reportData: string
): SymptomClassification {
  const query = userQuery.toLowerCase();
  const context = extractDiagnosisContext(reportData);
  
  // Extract the symptom mentioned
  let symptom = 'this symptom';
  if (/fever/.test(query)) symptom = 'fever';
  else if (/pain|paining|painful|hurts|hurting/.test(query)) symptom = 'pain';
  else if (/headache/.test(query)) symptom = 'headache';
  else if (/cough/.test(query)) symptom = 'cough';
  else if (/vomit/.test(query)) symptom = 'vomiting';
  else if (/diarrhea/.test(query)) symptom = 'diarrhea';
  else if (/swelling|swollen/.test(query)) symptom = 'swelling';
  else if (/bleeding/.test(query)) symptom = 'bleeding';
  else if (/redness/.test(query)) symptom = 'redness';
  else if (/fatigue|tired|weak/.test(query)) symptom = 'fatigue';
  else if (/nausea/.test(query)) symptom = 'nausea';
  else if (/shortness of breath|difficulty breathing|can't breathe/.test(query)) symptom = 'difficulty breathing';
  else if (/chest pain/.test(query)) symptom = 'chest pain';
  else if (/dizziness|dizzy/.test(query)) symptom = 'dizziness';
  
  // Check for universal red flags (always escalate)
  const isRedFlag = UNIVERSAL_RED_FLAGS.some(flag => query.includes(flag));
  
  // Check for worsening indicators
  const isWorsening = WORSENING_INDICATORS.some(ind => query.includes(ind));
  
  // Check if symptom is expected as part of diagnosed condition
  const isOngoingExpected = context.expectedSymptoms.some(es => 
    symptom.includes(es) || es.includes(symptom)
  ) && !isWorsening && !isRedFlag;
  
  // It's a new symptom if not part of expected symptoms
  const isNewSymptom = !isOngoingExpected && !context.reportHasSymptom(symptom);
  
  // Find matched diagnosis
  const diagnosis = context.diagnosedConditions.length > 0 
    ? context.diagnosedConditions[0] 
    : null;
  
  return {
    isOngoingExpected,
    isNewSymptom,
    isWorsening,
    isRedFlag,
    diagnosis,
    symptom
  };
}

/**
 * Get condition-specific red flags for escalation guidance
 */
export function getConditionRedFlags(diagnosis: string | null): string[] {
  if (!diagnosis) {
    return [
      'high fever',
      'severe pain',
      'difficulty breathing',
      'confusion',
      'persistent vomiting',
      'signs of dehydration'
    ];
  }
  
  const diagnosisLower = diagnosis.toLowerCase();
  
  if (diagnosisLower.includes('malaria')) {
    return [
      'very high fever (above 103°F/39.5°C)',
      'chills with rigors',
      'repeated vomiting',
      'confusion or altered consciousness',
      'severe weakness',
      'difficulty breathing',
      'reduced urine output',
      'jaundice (yellowing of skin/eyes)'
    ];
  }
  
  if (diagnosisLower.includes('dengue')) {
    return [
      'severe abdominal pain',
      'persistent vomiting',
      'bleeding from gums or nose',
      'blood in vomit or stool',
      'rapid breathing',
      'fatigue or restlessness',
      'cold or clammy skin'
    ];
  }
  
  if (diagnosisLower.includes('pneumonia') || diagnosisLower.includes('covid')) {
    return [
      'severe shortness of breath',
      'chest pain',
      'confusion',
      'bluish lips or face',
      'high fever not responding to medication',
      'inability to keep fluids down'
    ];
  }
  
  if (diagnosisLower.includes('thyroid') || diagnosisLower.includes('neck mass')) {
    return [
      'difficulty swallowing',
      'difficulty breathing',
      'voice changes',
      'rapid swelling',
      'severe pain',
      'fever with neck redness'
    ];
  }
  
  // Default red flags
  return [
    'high fever',
    'severe pain',
    'difficulty breathing',
    'confusion',
    'persistent vomiting',
    'signs of dehydration'
  ];
}
