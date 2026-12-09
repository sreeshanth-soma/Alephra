import { z } from "zod";
import { STANDARD_TEST_KEYS } from "./standard-tests";

// One structured-output call fills this from OCR text (plus page images for photos).
// Every field is required (empty string / empty array when absent) because strict
// structured outputs reject optional fields.
export const reportExtractionSchema = z.object({
  isMedicalReport: z
    .boolean()
    .describe("True for lab results, prescriptions, discharge summaries, radiology or pathology reports."),
  rejectReason: z.string().describe("Why it is not a medical report. Empty string when isMedicalReport is true."),
  reportType: z.string().describe('e.g. "Lab report", "Prescription", "Radiology report". Empty if not medical.'),
  reportDate: z.string().describe("Sample collection or report date as YYYY-MM-DD. Empty string if not printed."),
  facility: z.string().describe("Lab or hospital name as printed. Empty string if absent."),
  tests: z.array(
    z.object({
      section: z.string().describe('Panel heading as printed, e.g. "Lipid profile". Empty if none.'),
      name: z.string().describe("Test name as printed."),
      value: z.string().describe("Result exactly as printed, without thousands separators or H/L markers."),
      unit: z.string(),
      refRange: z.string().describe("Reference interval exactly as printed. Empty string if none."),
      flag: z
        .enum(["low", "normal", "high", "abnormal", "unknown"])
        .describe("Compare the value with refRange even when the report prints no H/L marker."),
      standardName: z
        .enum(STANDARD_TEST_KEYS)
        .describe('The standard test this row measures, whatever the lab calls it. "other" if none fits.'),
    }),
  ),
  medicines: z.array(
    z.object({
      name: z.string(),
      dosage: z.string().describe('e.g. "500 mg". Empty string if not printed.'),
      frequency: z.string().describe('e.g. "twice daily". "As prescribed" if not printed.'),
      duration: z.string().describe('e.g. "3 months". Empty string if not printed.'),
      instructions: z.string().describe('e.g. "after food". Empty string if none.'),
    }),
  ),
  notes: z
    .string()
    .describe(
      "Findings, impression and advice as printed (scans, discharge summaries, doctor's comments). Empty for a results table with no comments.",
    ),
  summary: z
    .string()
    .describe("3-4 plain sentences on the abnormal results and what they relate to. No patient name, no diagnosis."),
});

export type ReportExtraction = z.infer<typeof reportExtractionSchema>;
