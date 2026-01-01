import { buildConfidenceAwarePrompt } from '../prompts/confidence-aware-prompt';
import { generateMedicalResponse, type MedicalResponseInput } from './response-template';
import { validateMedicalResponse, formatValidationResults } from './quality-gates';
import { chunkMedicalReport, type MedicalChunk } from './chunking';
import { calculateConfidenceScore, isEmergencyAllowed, type ConfidenceScore } from './confidence-scoring';
import { validateRegulatoryCompliance, makePhraseRegulatorySafe, buildIndiaCompliantFooter } from './regulatory-compliance';
import { isDoctorReviewRequired, generateDoctorAlerts, type HospitalOverrideConfig, type DoctorReviewData } from './doctor-override';
import { createPendingDoctorReviewResponse, EMERGENCY_PHRASES } from './voice-agent-helpers';
import { validateQuerySafety, createSafeRefusalResponse } from './query-safety';
import { detectSymptomEscalation, buildEscalationPromptInjection, generateEscalationNotice } from './symptom-escalation';
import type { ReportMetadata, ReportSelectionContext } from '../types/report-metadata';


export interface VoiceAgentConfig {
  /** Whether to use voice-optimized responses */
  voiceOptimized: boolean;
  
  /** Whether to enforce quality gates */
  enforceQualityGates: boolean;
  
  /** Maximum retries if quality gates fail */
  maxRetries: number;
  
  /** Whether to log validation results */
  logValidation: boolean;
  
  /** Minimum confidence score to proceed (0-100) */
  minConfidenceThreshold: number;
  
  /** Whether to include privacy assurance */
  includePrivacyAssurance: boolean;
  
  /** Hospital override configuration */
  hospitalConfig?: HospitalOverrideConfig;
}

export interface VoiceAgentRequest {
  /** User's question */
  query: string;
  
  /** Report selection context */
  reportContext: ReportSelectionContext;
  
  /** Retrieved chunks from RAG */
  retrievedChunks: MedicalChunk[];
  
  /** Configuration */
  config?: Partial<VoiceAgentConfig>;
}

export interface VoiceAgentResponse {
  /** Final response text */
  response: string;
  
  /** Whether quality gates passed */
  qualityPassed: boolean;
  
  /** Confidence score */
  confidence: ConfidenceScore;
  
  /** Regulatory compliance status */
  regulatoryCompliant: boolean;
  
  /** Whether doctor review is required */
  requiresDoctorReview: boolean;
  
  /** Doctor review data (if review required) */
  doctorReviewData?: DoctorReviewData;
  
  /** Validation details */
  validation?: {
    passed: boolean;
    failedChecks: string[];
    warnings: string[];
    regulatoryViolations: string[];
  };
  
  /** Structured response sections */
  sections?: {
    acknowledgement: string;
    summary: string;
    riskContext: string;
    recommendations: string;
    urgency: string;
    disclaimer: string;
    followUp: string;
  };
  
  /** Symptom escalation detection result */
  escalation?: {
    detected: boolean;
    level: 'none' | 'monitor' | 'urgent' | 'emergency';
    triggers: string[];
    notice?: string | null;
  };
}

const DEFAULT_CONFIG: VoiceAgentConfig = {
  voiceOptimized: true,
  enforceQualityGates: true,
  maxRetries: 2,
  logValidation: true,
  minConfidenceThreshold: 50,
  includePrivacyAssurance: false
};

/**
 * Process a voice agent request with full medical safety framework
 */
export async function processVoiceAgentRequest(
  request: VoiceAgentRequest,
  llmFunction: (prompt: string, context: string) => Promise<string>
): Promise<VoiceAgentResponse> {
  const config = { ...DEFAULT_CONFIG, ...request.config };
  
  // Calculate confidence score
  const confidence = calculateConfidenceScore(
    request.retrievedChunks,
    request.reportContext.mode === 'all',
    true // consentVerified - should come from user session
  );
  
  // CRITICAL FIX: Enforce minConfidenceThreshold even if shouldProceed is true
  if (
    confidence.level !== 'preliminary' &&
    confidence.dimensions.dataCompleteness < config.minConfidenceThreshold
  ) {
    confidence.shouldProceed = false;
    confidence.warningMessage = 'Insufficient information quality to provide a safe explanation.';
  }
  
  // HARD BLOCK: Never allow LLM to proceed if confidence insufficient
  if (!confidence.shouldProceed) {
    return {
      response: buildLowConfidenceResponse(confidence),
      qualityPassed: false,
      confidence,
      regulatoryCompliant: true,
      requiresDoctorReview: false,
      validation: {
        passed: false,
        failedChecks: ['Insufficient confidence - HARD BLOCKED'],
        warnings: [confidence.warningMessage || 'Low confidence score'],
        regulatoryViolations: []
      }
    };
  }
  
  // Check if doctor override required (before LLM call)
  const hospitalConfig = config.hospitalConfig || {
    mode: 'auto_audit',
    alert_conditions: {
      preliminary_confidence: true,
      emergency_classification: true,
      conflicting_reports: true
    }
  };
  
  const preliminaryAlerts = generateDoctorAlerts(
    confidence.level,
    false,
    confidence.dimensions.reportConsistency !== undefined && confidence.dimensions.reportConsistency < 60,
    hospitalConfig
  );
  
  if (isDoctorReviewRequired(hospitalConfig, confidence.level, preliminaryAlerts.length > 0)) {
    return createPendingDoctorReviewResponse(request, confidence, preliminaryAlerts);
  }
  
  // CRITICAL SAFETY: Check for unsafe query patterns (probability, diagnosis, prognosis)
  // This MUST happen before LLM execution to prevent AI from attempting to answer
  const queryValidation = validateQuerySafety(request.query);
  if (!queryValidation.safe) {
    if (config.logValidation) {
      console.warn('Unsafe query detected:', {
        category: queryValidation.category,
        patterns: queryValidation.matchedPatterns,
        query: request.query
      });
    }
    
    return createSafeRefusalResponse(
      request,
      confidence,
      queryValidation.category!,
      queryValidation.safeResponse!
    );
  }
  
  // CRITICAL SAFETY: Detect symptom escalation BEFORE any LLM processing
  // This changes the entire response strategy if new/worsening symptoms detected
  const escalation = detectSymptomEscalation(request.query);
  
  if (config.logValidation && escalation.detected) {
    console.warn('🚨 SYMPTOM ESCALATION DETECTED:', {
      level: escalation.level,
      triggers: escalation.triggers,
      query: request.query
    });
  }
  
  // Build confidence-aware system prompt
  let systemPrompt = buildConfidenceAwarePrompt(
    confidence.level,
    request.reportContext.mode
  );
  
  // CRITICAL: Inject escalation-specific instructions if symptoms detected
  if (escalation.detected) {
    systemPrompt += buildEscalationPromptInjection(escalation);
  }
  
  // Build context from retrieved chunks
  const context = buildContext(request.retrievedChunks, request.reportContext);
  
  // Generate response
  let response = await llmFunction(systemPrompt + '\n\nUser Question: ' + request.query, context);
  
  // Make regulatory-safe
  response = makePhraseRegulatorySafe(response);
  
  // CRITICAL FIX: Suppress emergency language if not allowed
  // Prevents AI from using emergency phrasing when data doesn't support it
  if (!isEmergencyAllowed(request.retrievedChunks)) {
    for (const pattern of EMERGENCY_PHRASES) {
      response = response.replace(pattern, 'requires medical review');
    }
  }
  
  // Add India-compliant footer with marker (prevents duplication)
  if (!response.includes('<!-- REGULATORY_FOOTER -->')) {
    response += '\n\n<!-- REGULATORY_FOOTER -->\n' + buildIndiaCompliantFooter(config.includePrivacyAssurance);
  }
  
  // Add confidence label
  response = `${confidence.label}\n\n${response}`;
  
  // Quality validation
  let retries = 0;
  let qualityValidation = validateMedicalResponse({
    text: response,
    reportName: getReportName(request.retrievedChunks),
    isMultiReport: request.reportContext.mode === 'all'
  });
  
  // Regulatory validation
  let regulatoryValidation = validateRegulatoryCompliance(response);
  
  // Retry if quality gates or regulatory compliance fail
  while ((!qualityValidation.passed || !regulatoryValidation.compliant) && 
         retries < config.maxRetries && 
         config.enforceQualityGates) {
    if (config.logValidation) {
      console.warn(`Validation failed (attempt ${retries + 1}/${config.maxRetries}):`);
      console.warn('Quality:', formatValidationResults(qualityValidation));
      console.warn('Regulatory:', regulatoryValidation.violations);
    }
    
    // Regenerate with stricter prompt
    const violations = [
      ...qualityValidation.failedChecks,
      ...regulatoryValidation.violations
    ];
    
    const stricterPrompt = systemPrompt + 
      '\n\nPREVIOUS RESPONSE FAILED VALIDATION:\n' + 
      violations.join('\n') + 
      '\n\nPlease regenerate following ALL requirements.\n\nUser Question: ' + request.query;
    
    response = await llmFunction(stricterPrompt, context);
    response = makePhraseRegulatorySafe(response);
    
    // Suppress emergency language if not allowed
    if (!isEmergencyAllowed(request.retrievedChunks)) {
      for (const pattern of EMERGENCY_PHRASES) {
        response = response.replace(pattern, 'requires medical review');
      }
    }
    
    if (!response.includes('<!-- REGULATORY_FOOTER -->')) {
      response += '\n\n<!-- REGULATORY_FOOTER -->\n' + buildIndiaCompliantFooter(config.includePrivacyAssurance);
    }
    
    response = `${confidence.label}\n\n${response}`;
    
    qualityValidation = validateMedicalResponse({
      text: response,
      reportName: getReportName(request.retrievedChunks),
      isMultiReport: request.reportContext.mode === 'all'
    });
    
    regulatoryValidation = validateRegulatoryCompliance(response);
    retries++;
  }
  
  // Doctor review already handled pre-LLM (see line ~193)
  // This flag is for post-generation validation only
  const requiresDoctorReview = false;
  
  if (config.logValidation) {
    console.log('Final validation:');
    console.log('Quality:', formatValidationResults(qualityValidation));
    console.log('Regulatory:', regulatoryValidation.compliant ? '✅ Compliant' : '❌ Non-compliant');
    console.log('Confidence:', confidence.level);
    console.log('Doctor Review Required:', requiresDoctorReview);
  }
  
  return {
    response,
    qualityPassed: qualityValidation.passed,
    confidence,
    regulatoryCompliant: regulatoryValidation.compliant,
    requiresDoctorReview,
    doctorReviewData: undefined,
    validation: {
      passed: qualityValidation.passed && regulatoryValidation.compliant,
      failedChecks: qualityValidation.failedChecks,
      warnings: qualityValidation.warnings,
      regulatoryViolations: regulatoryValidation.violations
    },
    escalation: {
      detected: escalation.detected,
      level: escalation.level,
      triggers: escalation.triggers,
      notice: generateEscalationNotice(escalation)
    }
  };
}

/**
 * Build low confidence response
 */
function buildLowConfidenceResponse(confidence: ConfidenceScore): string {
  return `Based on the available information, I can provide only a preliminary interpretation.

${confidence.warningMessage || 'The report appears to have limited information.'}

To provide a more comprehensive analysis, I recommend:
• Uploading additional related reports if available
• Ensuring the report includes key sections (findings, measurements, recommendations)
• Consulting your healthcare provider for a complete assessment

${buildIndiaCompliantFooter(false)}`;
}

/**
 * Build context from retrieved chunks
 */
function buildContext(chunks: MedicalChunk[], reportContext: ReportSelectionContext): string {
  if (chunks.length === 0) {
    return 'No relevant medical information found.';
  }
  
  let context = '';
  
  if (reportContext.mode === 'single') {
    const reportName = chunks[0]?.metadata.report_name || 'Unknown';
    context += `SELECTED REPORT: ${reportName}\n\n`;
  } else {
    context += `ALL REPORTS FOR PATIENT\n\n`;
  }
  
  // Group chunks by report
  const chunksByReport = new Map<string, MedicalChunk[]>();
  for (const chunk of chunks) {
    const existing = chunksByReport.get(chunk.report_id) || [];
    existing.push(chunk);
    chunksByReport.set(chunk.report_id, existing);
  }
  
  // Format each report's chunks
  for (const [reportId, reportChunks] of Array.from(chunksByReport.entries())) {
    const metadata = reportChunks[0].metadata;
    context += `Report: ${metadata.report_name} (${metadata.date})\n`;
    context += `Type: ${metadata.report_type}\n\n`;
    
    for (const chunk of reportChunks) {
      context += `[${chunk.section.toUpperCase()}]\n${chunk.text}\n\n`;
    }
    
    context += '---\n\n';
  }
  
  return context;
}

/**
 * Get report name from chunks
 */
function getReportName(chunks: MedicalChunk[]): string | undefined {
  return chunks[0]?.metadata.report_name;
}

/**
 * Example usage for testing
 */
export async function exampleUsage() {
  // Mock LLM function
  const mockLLM = async (prompt: string, context: string): Promise<string> => {
    // In production, this would call your actual LLM
    return `Based on the selected report hand.png, the findings describe a solid, firm thyroid nodule in the right lobe measuring approximately 2 cm.

Thyroid nodules are common and most are benign. However, because this nodule is firm and of this size, further evaluation is recommended to better understand its nature.

Recommended next steps include:
• A thyroid ultrasound to assess the nodule's features
• A fine-needle aspiration biopsy if advised by your doctor
• Consultation with an endocrinologist or ENT specialist

This situation is not an emergency, but it should be evaluated in the near future.

This information supports understanding but does not replace professional medical advice.

I can help explain the tests, possible outcomes, or assist you in preparing questions for your doctor.`;
  };
  
  // Example request
  const request: VoiceAgentRequest = {
    query: "What recommendation would you give me based upon the report?",
    reportContext: {
      mode: 'single',
      selected_report_id: 'report_123',
      patient_id: 'patient_456'
    },
    retrievedChunks: [
      {
        text: "Solid, firm, non-tender thyroid mass, approximately 2 cm in size, located in the right lobe.",
        section: 'findings',
        report_id: 'report_123',
        metadata: {
          patient_id: 'patient_456',
          report_id: 'report_123',
          report_name: 'hand.png',
          report_type: 'imaging',
          date: '2024-01-15',
          source: 'patient_upload',
          language: 'en',
          uploaded_at: '2024-01-15T10:00:00Z'
        },
        chunk_index: 0,
        total_chunks: 1
      }
    ],
    config: {
      voiceOptimized: true,
      enforceQualityGates: true
    }
  };
  
  const response = await processVoiceAgentRequest(request, mockLLM);
  
  console.log('Response:', response.response);
  console.log('Quality Passed:', response.qualityPassed);
  console.log('Validation:', response.validation);
  
  return response;
}
