/**
 * Report Metadata Types
 * 
 * Structured metadata for medical reports to enable
 * single/multi-report queries and future analytics.
 */

export type ReportType = 'lab' | 'imaging' | 'discharge' | 'prescription' | 'consultation' | 'other';
export type ReportSource = 'patient_upload' | 'hospital_import' | 'doctor_share';

export interface ReportMetadata {
  /** Unique patient identifier */
  patient_id: string;
  
  /** Unique report identifier */
  report_id: string;
  
  /** Original filename or report name */
  report_name: string;
  
  /** Type of medical report */
  report_type: ReportType;
  
  /** Body part or system (e.g., "thyroid", "heart", "blood") */
  body_part?: string;
  
  /** Report date (YYYY-MM-DD format) */
  date: string;
  
  /** Source of the report */
  source: ReportSource;
  
  /** Language of the report */
  language: string;
  
  /** Hospital or lab name */
  facility?: string;
  
  /** Doctor who ordered/reviewed */
  doctor?: string;
  
  /** Additional tags for categorization */
  tags?: string[];
  
  /** Upload timestamp */
  uploaded_at: string;
}

/**
 * Extended report data with content
 */
export interface MedicalReport extends ReportMetadata {
  /** Extracted text content */
  content: string;
  
  /** Structured sections (if parsed) */
  sections?: MedicalReportSections;
  
  /** File URL or path */
  file_url?: string;
  
  /** Processing status */
  status: 'pending' | 'processing' | 'completed' | 'failed';
}

/**
 * Structured sections of a medical report
 */
export interface MedicalReportSections {
  /** Patient history or chief complaint */
  history?: string;
  
  /** Clinical findings */
  findings?: string;
  
  /** Measurements and values */
  measurements?: string;
  
  /** Clinical impression or diagnosis */
  impression?: string;
  
  /** Doctor's recommendations */
  recommendations?: string;
  
  /** Laboratory values */
  lab_values?: LabValue[];
}

/**
 * Individual lab value entry
 */
export interface LabValue {
  /** Test name */
  name: string;
  
  /** Measured value */
  value: string | number;
  
  /** Unit of measurement */
  unit?: string;
  
  /** Reference range */
  reference_range?: string;
  
  /** Whether value is abnormal */
  is_abnormal?: boolean;
  
  /** Flag (H for high, L for low, N for normal) */
  flag?: 'H' | 'L' | 'N';
}

/**
 * Report selection context for queries
 */
export interface ReportSelectionContext {
  /** Mode: single report or all reports */
  mode: 'single' | 'all';
  
  /** Selected report ID (if mode is 'single') */
  selected_report_id?: string;
  
  /** Patient ID (for 'all' mode) */
  patient_id: string;
  
  /** Additional filters */
  filters?: {
    report_type?: ReportType;
    body_part?: string;
    date_from?: string;
    date_to?: string;
  };
}

/**
 * Helper function to create report metadata
 */
export function createReportMetadata(
  patientId: string,
  reportName: string,
  reportType: ReportType,
  options?: Partial<ReportMetadata>
): ReportMetadata {
  return {
    patient_id: patientId,
    report_id: generateReportId(),
    report_name: reportName,
    report_type: reportType,
    date: new Date().toISOString().split('T')[0],
    source: 'patient_upload',
    language: 'en',
    uploaded_at: new Date().toISOString(),
    ...options
  };
}

/**
 * Generate unique report ID
 */
function generateReportId(): string {
  return `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Validate report metadata
 */
export function validateReportMetadata(metadata: Partial<ReportMetadata>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  
  if (!metadata.patient_id) errors.push('patient_id is required');
  if (!metadata.report_id) errors.push('report_id is required');
  if (!metadata.report_name) errors.push('report_name is required');
  if (!metadata.report_type) errors.push('report_type is required');
  if (!metadata.date) errors.push('date is required');
  if (!metadata.language) errors.push('language is required');
  
  // Validate date format
  if (metadata.date && !/^\d{4}-\d{2}-\d{2}$/.test(metadata.date)) {
    errors.push('date must be in YYYY-MM-DD format');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}
