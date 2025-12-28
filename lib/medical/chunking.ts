/**
 * Medical-Aware Chunking
 * 
 * Chunks medical reports by clinical sections rather than fixed token sizes.
 * This preserves medical context and improves RAG accuracy.
 */

import type { ReportMetadata } from '../types/report-metadata';

export type MedicalSection = 
  | 'history'
  | 'complaint'
  | 'findings'
  | 'measurements'
  | 'impression'
  | 'recommendations'
  | 'lab_values'
  | 'medications'
  | 'vitals'
  | 'other';

export interface MedicalChunk {
  /** Chunk text content */
  text: string;
  
  /** Clinical section type */
  section: MedicalSection;
  
  /** Report ID this chunk belongs to */
  report_id: string;
  
  /** Full report metadata */
  metadata: ReportMetadata;
  
  /** Chunk index within the report */
  chunk_index: number;
  
  /** Total chunks in the report */
  total_chunks: number;
}

/**
 * Section headers to look for in medical reports
 */
const SECTION_PATTERNS: Record<MedicalSection, RegExp[]> = {
  history: [
    /^(patient\s+)?history/i,
    /^chief\s+complaint/i,
    /^presenting\s+complaint/i,
    /^background/i
  ],
  complaint: [
    /^chief\s+complaint/i,
    /^presenting\s+complaint/i,
    /^symptoms/i
  ],
  findings: [
    /^(clinical\s+)?findings/i,
    /^examination/i,
    /^physical\s+exam/i,
    /^observations/i
  ],
  measurements: [
    /^measurements/i,
    /^dimensions/i,
    /^size/i,
    /^parameters/i
  ],
  impression: [
    /^impression/i,
    /^diagnosis/i,
    /^assessment/i,
    /^conclusion/i
  ],
  recommendations: [
    /^recommendations/i,
    /^plan/i,
    /^treatment\s+plan/i,
    /^next\s+steps/i,
    /^follow[\s-]up/i
  ],
  lab_values: [
    /^lab(oratory)?\s+(results|values|tests)/i,
    /^test\s+results/i,
    /^blood\s+work/i
  ],
  medications: [
    /^medications/i,
    /^prescriptions/i,
    /^drugs/i,
    /^treatment/i
  ],
  vitals: [
    /^vital\s+signs/i,
    /^vitals/i,
    /^bp|blood\s+pressure/i,
    /^temperature/i
  ],
  other: []
};

/**
 * Chunk a medical report by clinical sections
 */
export function chunkMedicalReport(
  reportText: string,
  metadata: ReportMetadata
): MedicalChunk[] {
  const chunks: MedicalChunk[] = [];
  
  // Split report into lines
  const lines = reportText.split('\n');
  
  let currentSection: MedicalSection = 'other';
  let currentText: string[] = [];
  let chunkIndex = 0;
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    
    // Skip empty lines
    if (!trimmedLine) continue;
    
    // Check if this line is a section header
    const detectedSection = detectSection(trimmedLine);
    
    if (detectedSection && currentText.length > 0) {
      // Save current chunk
      chunks.push({
        text: currentText.join('\n'),
        section: currentSection,
        report_id: metadata.report_id,
        metadata,
        chunk_index: chunkIndex++,
        total_chunks: 0 // Will be updated later
      });
      
      // Start new section
      currentSection = detectedSection;
      currentText = [];
    }
    
    currentText.push(trimmedLine);
  }
  
  // Save final chunk
  if (currentText.length > 0) {
    chunks.push({
      text: currentText.join('\n'),
      section: currentSection,
      report_id: metadata.report_id,
      metadata,
      chunk_index: chunkIndex++,
      total_chunks: 0
    });
  }
  
  // Update total_chunks for all chunks
  const totalChunks = chunks.length;
  chunks.forEach(chunk => {
    chunk.total_chunks = totalChunks;
  });
  
  return chunks;
}

/**
 * Detect which section a line belongs to
 */
function detectSection(line: string): MedicalSection | null {
  for (const [section, patterns] of Object.entries(SECTION_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(line)) {
        return section as MedicalSection;
      }
    }
  }
  return null;
}

/**
 * Extract lab values from a chunk
 */
export function extractLabValues(chunk: MedicalChunk): Array<{
  name: string;
  value: string;
  unit?: string;
  reference?: string;
  isAbnormal?: boolean;
}> {
  if (chunk.section !== 'lab_values') return [];
  
  const labValues: Array<{
    name: string;
    value: string;
    unit?: string;
    reference?: string;
    isAbnormal?: boolean;
  }> = [];
  
  // Pattern: Test Name: Value Unit (Reference Range)
  const labPattern = /^(.+?):\s*([0-9.]+)\s*([a-zA-Z/%]+)?\s*(?:\(([^)]+)\))?/;
  
  const lines = chunk.text.split('\n');
  for (const line of lines) {
    const match = line.match(labPattern);
    if (match) {
      const [, name, value, unit, reference] = match;
      labValues.push({
        name: name.trim(),
        value: value.trim(),
        unit: unit?.trim(),
        reference: reference?.trim(),
        isAbnormal: detectAbnormal(line)
      });
    }
  }
  
  return labValues;
}

/**
 * Detect if a lab value is marked as abnormal
 */
function detectAbnormal(line: string): boolean {
  const abnormalMarkers = [
    /\bH\b/,  // High
    /\bL\b/,  // Low
    /\*+/,    // Asterisks
    /abnormal/i,
    /elevated/i,
    /decreased/i
  ];
  
  return abnormalMarkers.some(pattern => pattern.test(line));
}

/**
 * Merge chunks by section for better context
 */
export function mergeChunksBySection(chunks: MedicalChunk[]): Map<MedicalSection, string> {
  const sectionMap = new Map<MedicalSection, string>();
  
  for (const chunk of chunks) {
    const existing = sectionMap.get(chunk.section) || '';
    sectionMap.set(chunk.section, existing + '\n' + chunk.text);
  }
  
  return sectionMap;
}

/**
 * Get chunks relevant to a specific query
 */
export function getRelevantChunks(
  chunks: MedicalChunk[],
  query: string
): MedicalChunk[] {
  const queryLower = query.toLowerCase();
  
  // Prioritize certain sections based on query keywords
  const sectionPriority: Partial<Record<MedicalSection, number>> = {};
  
  if (queryLower.includes('recommend') || queryLower.includes('next')) {
    sectionPriority.recommendations = 10;
  }
  if (queryLower.includes('finding') || queryLower.includes('result')) {
    sectionPriority.findings = 10;
    sectionPriority.lab_values = 10;
  }
  if (queryLower.includes('diagnosis') || queryLower.includes('impression')) {
    sectionPriority.impression = 10;
  }
  
  // Score and sort chunks
  const scoredChunks = chunks.map(chunk => ({
    chunk,
    score: (sectionPriority[chunk.section] || 0) + 
           (chunk.text.toLowerCase().includes(queryLower) ? 5 : 0)
  }));
  
  scoredChunks.sort((a, b) => b.score - a.score);
  
  return scoredChunks.map(sc => sc.chunk);
}
