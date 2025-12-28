/**
 * Doctor Override System
 * 
 * Hospital-grade workflow for doctor review and override of AI responses.
 * Ensures doctors retain authority and provides auditability.
 */

export type DoctorAction = 'approved' | 'edited' | 'suppressed' | 'pending';
export type OverrideMode = 'auto_audit' | 'review_before_release' | 'doctor_only';

/**
 * Doctor override record
 */
export interface DoctorOverride {
  /** Unique override ID */
  override_id: string;
  
  /** AI response ID being reviewed */
  response_id: string;
  
  /** Doctor who performed the override */
  doctor_id: string;
  
  /** Doctor's action */
  action: DoctorAction;
  
  /** Edited text if action is 'edited' */
  edited_text?: string;
  
  /** Reason for override */
  reason?: string;
  
  /** Internal note (not shown to patient) */
  internal_note?: string;
  
  /** Timestamp */
  timestamp: Date;
  
  /** Original AI response (for audit) */
  original_ai_response: string;
  
  /** Confidence level of original response */
  confidence_level: 'high' | 'moderate' | 'preliminary';
}

/**
 * Hospital configuration for override mode
 */
export interface HospitalOverrideConfig {
  /** Override mode for this hospital/department */
  mode: OverrideMode;
  
  /** Departments requiring mandatory review */
  mandatory_review_departments?: string[];
  
  /** Auto-approve if confidence >= threshold */
  auto_approve_confidence_threshold?: 'high' | 'moderate';
  
  /** Alert doctors on these conditions */
  alert_conditions: {
    preliminary_confidence: boolean;
    emergency_classification: boolean;
    conflicting_reports: boolean;
  };
}

/**
 * Doctor review interface data
 */
export interface DoctorReviewData {
  /** AI-generated response */
  ai_response: string;
  
  /** Confidence score details */
  confidence: {
    level: 'high' | 'moderate' | 'preliminary';
    label: string;
    dimensions: {
      dataCompleteness: number;
      reportConsistency?: number;
      interpretationClarity: number;
    };
  };
  
  /** Reports used */
  reports_used: Array<{
    name: string;
    date: string;
    type: string;
  }>;
  
  /** Urgency classification */
  urgency: string;
  
  /** Patient question */
  patient_question: string;
  
  /** Alert flags */
  alerts: string[];
}

/**
 * Get override mode for hospital/department
 */
export function getOverrideMode(
  hospitalId: string,
  departmentId?: string
): OverrideMode {
  // In production, fetch from database
  // For now, return sensible defaults
  
  const highRiskDepartments = ['oncology', 'pediatrics', 'icu', 'emergency'];
  
  if (departmentId && highRiskDepartments.includes(departmentId.toLowerCase())) {
    return 'review_before_release';
  }
  
  return 'auto_audit';
}

/**
 * Determine if doctor review is required
 */
export function isDoctorReviewRequired(
  config: HospitalOverrideConfig,
  confidence: 'high' | 'moderate' | 'preliminary',
  hasAlerts: boolean
): boolean {
  // Mode: doctor_only - always required
  if (config.mode === 'doctor_only') return true;
  
  // Mode: review_before_release - always required
  if (config.mode === 'review_before_release') return true;
  
  // Mode: auto_audit - only if alerts or low confidence
  if (config.mode === 'auto_audit') {
    if (hasAlerts) return true;
    if (confidence === 'preliminary') return true;
    
    // Check auto-approve threshold
    if (config.auto_approve_confidence_threshold === 'high' && confidence !== 'high') {
      return true;
    }
  }
  
  return false;
}

/**
 * Generate doctor alert conditions
 */
export function generateDoctorAlerts(
  confidence: 'high' | 'moderate' | 'preliminary',
  emergencyAttempted: boolean,
  hasConflictingReports: boolean,
  config: HospitalOverrideConfig
): string[] {
  const alerts: string[] = [];
  
  if (config.alert_conditions.preliminary_confidence && confidence === 'preliminary') {
    alerts.push('Low confidence - preliminary interpretation only');
  }
  
  if (config.alert_conditions.emergency_classification && emergencyAttempted) {
    alerts.push('Emergency classification attempted - requires verification');
  }
  
  if (config.alert_conditions.conflicting_reports && hasConflictingReports) {
    alerts.push('Conflicting information detected across reports');
  }
  
  return alerts;
}

/**
 * Apply doctor override to response
 */
export function applyDoctorOverride(
  aiResponse: string,
  override: DoctorOverride
): string {
  switch (override.action) {
    case 'approved':
      return aiResponse;
      
    case 'edited':
      return override.edited_text || aiResponse;
      
    case 'suppressed':
      return 'Your doctor will discuss this with you directly.';
      
    case 'pending':
      return 'Your question is under review by your healthcare provider.';
      
    default:
      return aiResponse;
  }
}

/**
 * Create doctor override record
 */
export function createDoctorOverride(
  responseId: string,
  doctorId: string,
  action: DoctorAction,
  originalResponse: string,
  confidenceLevel: 'high' | 'moderate' | 'preliminary',
  options?: {
    editedText?: string;
    reason?: string;
    internalNote?: string;
  }
): DoctorOverride {
  return {
    override_id: generateOverrideId(),
    response_id: responseId,
    doctor_id: doctorId,
    action,
    edited_text: options?.editedText,
    reason: options?.reason,
    internal_note: options?.internalNote,
    timestamp: new Date(),
    original_ai_response: originalResponse,
    confidence_level: confidenceLevel
  };
}

/**
 * Generate unique override ID
 */
function generateOverrideId(): string {
  return `override_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Example hospital configurations
 */
export const EXAMPLE_HOSPITAL_CONFIGS: Record<string, HospitalOverrideConfig> = {
  // General clinic - auto with audit
  general_clinic: {
    mode: 'auto_audit',
    auto_approve_confidence_threshold: 'moderate',
    alert_conditions: {
      preliminary_confidence: true,
      emergency_classification: true,
      conflicting_reports: true
    }
  },
  
  // Oncology department - mandatory review
  oncology: {
    mode: 'review_before_release',
    mandatory_review_departments: ['oncology'],
    alert_conditions: {
      preliminary_confidence: true,
      emergency_classification: true,
      conflicting_reports: true
    }
  },
  
  // ICU - doctor only
  icu: {
    mode: 'doctor_only',
    alert_conditions: {
      preliminary_confidence: true,
      emergency_classification: true,
      conflicting_reports: true
    }
  }
};
