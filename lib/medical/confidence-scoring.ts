/**
 * Medical Confidence Scoring System
 * 
 * Multi-factor confidence scoring that communicates data quality
 * and interpretation reliability WITHOUT claiming diagnostic accuracy.
 */

import type { MedicalChunk } from './chunking';
import type { ReportMetadata } from '../types/report-metadata';

export interface ConfidenceScore {
  /** Overall confidence level */
  level: 'high' | 'moderate' | 'preliminary';
  
  /** Individual dimension scores */
  dimensions: {
    dataCompleteness: number;      // 0-100
    reportConsistency?: number;    // 0-100 (multi-report only)
    interpretationClarity: number; // 0-100 (internal only)
  };
  
  /** User-facing label */
  label: string;
  
  /** Whether to proceed with response - HARD BLOCK if false */
  shouldProceed: boolean;
  
  /** Warning message if confidence is low */
  warningMessage?: string;
  
  /** Consent verification flag */
  consentVerified?: boolean;
}

/**
 * Calculate comprehensive confidence score
 */
export function calculateConfidenceScore(
  chunks: MedicalChunk[],
  isMultiReport: boolean,
  consentVerified: boolean = true
): ConfidenceScore {
  // A. Data Completeness Score (DOMINATES safety)
  const completeness = calculateDataCompleteness(chunks);
  
  // B. Report Consistency Score (multi-report only)
  const consistency = isMultiReport ? calculateReportConsistency(chunks) : undefined;
  
  // C. Interpretation Clarity Score (internal only)
  const clarity = calculateInterpretationClarity(chunks);
  
  // Weighted scoring: Completeness dominates (clinical risk thinking)
  const weightedScore = consistency !== undefined
    ? (completeness * 0.45 + consistency * 0.35 + clarity * 0.20)
    : (completeness * 0.6 + clarity * 0.4);
  
  let level: 'high' | 'moderate' | 'preliminary';
  let label: string;
  let shouldProceed: boolean;
  let warningMessage: string | undefined;
  
  if (weightedScore >= 75) {
    level = 'high';
    label = 'This explanation is based on a high-confidence interpretation of the selected medical report.';
    shouldProceed = true;
  } else if (weightedScore >= 50) {
    level = 'moderate';
    label = 'This explanation is based on available information. Some details may require clinical confirmation.';
    shouldProceed = true;
  } else {
    level = 'preliminary';
    label = 'This is a preliminary explanation based on limited information. Additional reports or a doctor\'s review are recommended.';
    shouldProceed = false;
    warningMessage = 'Based on limited information, I recommend uploading additional reports or consulting your doctor for a complete assessment.';
  }
  
  // HARD BLOCK if consent not verified
  if (!consentVerified) {
    shouldProceed = false;
    warningMessage = 'Consent verification required before processing medical reports.';
  }
  
  return {
    level,
    dimensions: {
      dataCompleteness: completeness,
      reportConsistency: consistency,
      interpretationClarity: clarity
    },
    label,
    shouldProceed,
    warningMessage,
    consentVerified
  };
}

/**
 * A. Data Completeness Score (0-100)
 * Measures whether enough information exists to answer safely
 */
function calculateDataCompleteness(chunks: MedicalChunk[]): number {
  let score = 0;
  
  // Check for primary findings (+40)
  const hasFindingsSection = chunks.some(c => c.section === 'findings');
  if (hasFindingsSection) score += 40;
  
  // Check for measurements (+30)
  const hasMeasurements = chunks.some(c => 
    c.section === 'measurements' || 
    c.section === 'lab_values' ||
    /\d+\s*(cm|mm|mg|ml)/i.test(c.text)
  );
  if (hasMeasurements) score += 30;
  
  // Check for recommendations (+20)
  const hasRecommendations = chunks.some(c => c.section === 'recommendations');
  if (hasRecommendations) score += 20;
  
  // Check for report date (+10)
  const hasDate = chunks.some(c => c.metadata.date);
  if (hasDate) score += 10;
  
  return Math.min(score, 100);
}

/**
 * B. Report Consistency Score (0-100)
 * Only used when multiple reports are selected
 */
function calculateReportConsistency(chunks: MedicalChunk[]): number {
  // Group chunks by report
  const reportGroups = new Map<string, MedicalChunk[]>();
  for (const chunk of chunks) {
    const existing = reportGroups.get(chunk.report_id) || [];
    existing.push(chunk);
    reportGroups.set(chunk.report_id, existing);
  }
  
  // If only one report, return max score
  if (reportGroups.size <= 1) return 100;
  
  // Check for conflicting findings
  const allFindings = chunks
    .filter(c => c.section === 'findings' || c.section === 'impression')
    .map(c => c.text.toLowerCase());
  
  // Look for contradiction keywords (using safer terminology)
  const hasContradictions = allFindings.some((finding, i) => {
    return allFindings.slice(i + 1).some(otherFinding => {
      return (
        (finding.includes('normal') && otherFinding.includes('abnormal')) ||
        (finding.includes('no significant abnormality') && otherFinding.includes('suspicious')) ||
        (finding.includes('negative') && otherFinding.includes('positive'))
      );
    });
  });
  
  if (hasContradictions) return 40; // Conflicting
  
  // Check date consistency with validation guards
  const dates = chunks
    .map(c => c.metadata.date)
    .filter(Boolean)
    .map(d => new Date(d as string))
    .filter(d => !isNaN(d.getTime()));
  
  // Skip date logic if insufficient valid dates
  if (dates.length < 2) return 85;
  
  const oldestDate = new Date(Math.min(...dates.map(d => d.getTime())));
  const newestDate = new Date(Math.max(...dates.map(d => d.getTime())));
  const daysDiff = (newestDate.getTime() - oldestDate.getTime()) / (1000 * 60 * 60 * 24);
  
  if (daysDiff > 365) return 65; // Minor variation (old reports)
  
  return 85; // Consistent
}

/**
 * C. Interpretation Clarity Score (0-100)
 * Internal score to determine language assertiveness
 */
function calculateInterpretationClarity(chunks: MedicalChunk[]): number {
  let score = 0;
  
  // Check for clear findings (+40)
  const hasClearFindings = chunks.some(c => {
    const text = c.text.toLowerCase();
    return (
      !text.includes('?') &&
      !text.includes('unclear') &&
      !text.includes('indeterminate') &&
      (c.section === 'findings' || c.section === 'impression')
    );
  });
  if (hasClearFindings) score += 40;
  
  // Check for professional recommendations (+30)
  const hasProfessionalRec = chunks.some(c => {
    const text = c.text.toLowerCase();
    return (
      c.section === 'recommendations' &&
      (text.includes('recommend') || text.includes('suggest') || text.includes('advise'))
    );
  });
  if (hasProfessionalRec) score += 30;
  
  // Check for structured data (+30)
  const hasStructuredData = chunks.some(c => {
    return c.section === 'lab_values' || c.section === 'measurements';
  });
  if (hasStructuredData) score += 30;
  
  return Math.min(score, 100);
}

/**
 * Get user-facing completeness label
 */
export function getCompletenessLabel(score: number): string {
  if (score >= 75) return 'High';
  if (score >= 50) return 'Medium';
  return 'Low';
}

/**
 * Get user-facing consistency message
 */
export function getConsistencyMessage(score: number): string {
  if (score >= 85) return 'Findings across reports are largely consistent.';
  if (score >= 60) return 'Reports show some variation in findings.';
  return 'Reports contain conflicting information. Please consult your doctor for clarification.';
}

/**
 * Determine if emergency classification is allowed
 */
export function isEmergencyAllowed(chunks: MedicalChunk[]): boolean {
  const emergencyKeywords = [
    'life-threatening',
    'critical',
    'severe bleeding',
    'cardiac arrest',
    'stroke',
    'acute myocardial infarction',
    'respiratory failure'
  ];
  
  // Check if report explicitly states emergency
  const hasEmergencyLanguage = chunks.some(c => {
    const text = c.text.toLowerCase();
    return emergencyKeywords.some(keyword => text.includes(keyword));
  });
  
  if (!hasEmergencyLanguage) return false;
  
  // Additional check: must be from a professional report
  const isProfessionalReport = chunks.some(c => 
    c.metadata.source === 'hospital_import' ||
    c.metadata.facility !== undefined
  );
  
  if (!isProfessionalReport) return false;
  
  // CRITICAL: Report must be recent (<48 hours)
  const dates = chunks
    .map(c => c.metadata.date)
    .filter(Boolean)
    .map(d => new Date(d as string))
    .filter(d => !isNaN(d.getTime()));
  
  if (dates.length === 0) return false;
  
  const newestDate = new Date(Math.max(...dates.map(d => d.getTime())));
  const now = new Date();
  const daysDiff = (now.getTime() - newestDate.getTime()) / (1000 * 60 * 60 * 24);
  const isRecent = daysDiff <= 2;
  
  return isRecent;
}
