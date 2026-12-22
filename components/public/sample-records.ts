// Made-up records for the landing page's example, shown with the app's own chart and result rows and labelled as samples.
// The same synthetic history as test account A in the approved mockups (docs/design/step6-mockups.html).
import type { LabTest } from "@/components/reports/lab-rows";
import type { ResultPoint } from "@/lib/reports/results";

const creatinine: [date: string, value: string, lab: string, printedName: string][] = [
  ["2023-01-09", "0.92", "MedPoint Labs", "Creatinine"],
  ["2023-03-10", "0.95", "Sunrise Diagnostics", "Serum Creatinine"],
  ["2023-07-06", "0.98", "MedPoint Labs", "Creatinine"],
  ["2024-01-11", "1.05", "MedPoint Labs", "Creatinine"],
  ["2024-08-20", "1.12", "Sunrise Diagnostics", "Serum Creatinine"],
  ["2025-01-14", "1.18", "MedPoint Labs", "Creatinine"],
  ["2025-05-06", "1.22", "Sunrise Diagnostics", "Serum Creatinine"],
  ["2025-07-29", "1.26", "MedPoint Labs", "Creatinine"],
  ["2025-10-07", "1.29", "Sunrise Diagnostics", "Serum Creatinine"],
  ["2026-01-13", "1.34", "MedPoint Labs", "Creatinine"],
  ["2026-04-14", "1.36", "CityCare Pathology", "S. Creatinine"],
  ["2026-08-18", "1.38", "Sunrise Diagnostics", "Serum Creatinine"],
  ["2026-11-24", "1.41", "MedPoint Labs", "Creatinine"],
];

export const sampleCreatinine: ResultPoint[] = creatinine.map(([date, value, source, printedName]) => ({
  date,
  dateIsPrinted: true,
  value,
  unit: "mg/dL",
  refRange: "0.50 - 1.10",
  flag: Number(value) > 1.1 ? "high" : "normal",
  printedName,
  source,
}));

const section = "Renal Function Test (RFT)";
const before = (value: string, unit: string) => ({ value, unit, date: "2026-08-18" });
/** Three rows of the 24 Nov 2026 report, each with its result from the report before, on 18 Aug 2026. */
export const sampleKidneyTests: LabTest[] = [
  { section, name: "Creatinine", value: "1.41", unit: "mg/dL", refRange: "0.50 - 1.10", flag: "high", standardName: "creatinine", previous: before("1.38", "mg/dL") },
  { section, name: "Estimated GFR", value: "45", unit: "mL/min/1.73m²", refRange: "> 90", flag: "low", standardName: "egfr", previous: before("46", "mL/min/1.73m²") },
  { section, name: "Serum Uric Acid", value: "5.2", unit: "mg/dL", refRange: "2.6 - 6.0", flag: "normal", standardName: "uric_acid", previous: before("5.3", "mg/dL") },
];
