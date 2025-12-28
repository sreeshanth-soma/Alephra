import type { VoiceAgentRequest, VoiceAgentResponse } from './voice-agent';
import type { ConfidenceScore } from './confidence-scoring';
import type { DoctorReviewData } from './doctor-override';

/**
 * Helper function to create pending doctor review response
 */
function createPendingDoctorReviewResponse(
  request: VoiceAgentRequest,
  confidence: ConfidenceScore,
  alerts: string[]
): VoiceAgentResponse {
  const doctorReviewData: DoctorReviewData = {
    ai_response: '[AI response withheld pending clinician review]',
    confidence: {
      level: confidence.level,
      label: confidence.label,
      dimensions: confidence.dimensions
    },
    reports_used: request.retrievedChunks.map(c => ({
      name: c.metadata.report_name,
      date: c.metadata.date,
      type: c.metadata.report_type
    })),
    urgency: 'Pending review',
    patient_question: request.query,
    alerts
  };
  
  return {
    response: 'Your question is under review by your healthcare provider.',
    qualityPassed: false,
    confidence,
    regulatoryCompliant: true,
    requiresDoctorReview: true,
    doctorReviewData,
    validation: {
      passed: false,
      failedChecks: ['Doctor review required'],
      warnings: alerts,
      regulatoryViolations: []
    }
  };
}

/**
 * Emergency phrase patterns to suppress when emergency classification not allowed
 */
export const EMERGENCY_PHRASES = [
  /\b(emergency|urgent|immediately|critical condition)\b/gi,
  /\bimmediately seek care\b/gi,
  /\bgo to (the )?ER\b/gi,
  /\bseek urgent attention\b/gi,
  /\bseek immediate (medical )?attention\b/gi,
  /\bcall (911|emergency services)\b/gi
];

export { createPendingDoctorReviewResponse };
