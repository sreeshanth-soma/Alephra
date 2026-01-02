/**
 * Medical Response Template
 * 
 * Generates structured, hospital-grade medical responses following
 * the 7-part framework for safety and clarity.
 */

export interface MedicalResponseInput {
  reportName?: string;
  reportDate?: string;
  findings: string;
  riskContext: string;
  recommendations: string[];
  urgency: 'not_urgent' | 'soon' | 'urgent' | 'emergency';
  followUpOffer?: string;
}

export interface MedicalResponse {
  fullResponse: string;
  voiceOptimized: string;
  sections: {
    acknowledgement: string;
    summary: string;
    riskContext: string;
    recommendations: string;
    urgency: string;
    disclaimer: string;
    followUp: string;
  };
}

const URGENCY_MESSAGES = {
  not_urgent: "This is not an emergency and does not require immediate action.",
  soon: "This should be evaluated by a healthcare provider in the near future, ideally within 1-2 weeks.",
  urgent: "This requires medical attention soon. Please contact your doctor within the next 24-48 hours.",
  emergency: "This requires immediate medical attention. Please seek emergency care or call emergency services."
};

const DEFAULT_DISCLAIMER = "This information supports understanding but does not replace professional medical advice.";

const DEFAULT_FOLLOW_UP = "I can help explain the tests, possible outcomes, or assist you in preparing questions for your doctor.";

/**
 * Generate a structured medical response following the 7-part framework
 */
export function generateMedicalResponse(input: MedicalResponseInput): MedicalResponse {
  // 1. Report Acknowledgement
  const acknowledgement = input.reportName
    ? `Based on the selected report ${input.reportName}${input.reportDate ? `, dated ${input.reportDate}` : ''}...`
    : "Based on the uploaded medical report...";

  // 2. Clinical Summary
  const summary = input.findings;

  // 3. Risk Context
  const riskContext = input.riskContext;

  // 4. Recommendations
  const recommendations = input.recommendations.length > 0
    ? `Recommended next steps include:\n${input.recommendations.map(r => `• ${r}`).join('\n')}`
    : "";

  // 5. Urgency Classification
  const urgency = URGENCY_MESSAGES[input.urgency];

  // 6. Medical Disclaimer - REMOVED (UI has footer disclaimer)
  const disclaimer = "";

  // 7. Follow-up Offer
  const followUp = input.followUpOffer || DEFAULT_FOLLOW_UP;

  // Construct full response (disclaimer removed)
  const fullResponse = [
    acknowledgement,
    "",
    summary,
    "",
    riskContext,
    "",
    recommendations,
    "",
    urgency,
    "",
    followUp
  ].filter(Boolean).join('\n');

  // Voice-optimized version (shorter sentences, clearer pauses)
  const voiceOptimized = convertToVoiceFormat(fullResponse);

  return {
    fullResponse,
    voiceOptimized,
    sections: {
      acknowledgement,
      summary,
      riskContext,
      recommendations,
      urgency,
      disclaimer,
      followUp
    }
  };
}

/**
 * Convert text to voice-friendly format
 */
function convertToVoiceFormat(text: string): string {
  return text
    // Break long sentences
    .replace(/([.!?])\s+/g, '$1\n')
    // Add pauses after bullet points
    .replace(/•/g, '\n•')
    // Simplify medical terms (add more as needed)
    .replace(/\bultrasound\b/gi, 'ultrasound scan')
    .replace(/\bFNAC\b/g, 'needle biopsy')
    // Remove parenthetical statements
    .replace(/\([^)]+\)/g, '')
    // Clean up extra whitespace
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Example usage for thyroid nodule case
 */
export function generateThyroidNoduleResponse(): MedicalResponse {
  return generateMedicalResponse({
    reportName: "hand.png",
    findings: "The report indicates a solid, firm thyroid nodule in the right lobe measuring approximately 2 cm.",
    riskContext: "Thyroid nodules are common and most are benign. However, because this nodule is firm and of this size, further evaluation is recommended to better understand its nature.",
    recommendations: [
      "A thyroid ultrasound to assess the nodule's features",
      "A fine-needle aspiration biopsy if advised by your doctor",
      "Consultation with an endocrinologist or ENT specialist"
    ],
    urgency: "soon"
  });
}
