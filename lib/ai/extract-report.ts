import { Output, streamText } from "ai";
import { reportModel, reportProviderOptions } from "./models";
import { reportExtractionSchema } from "./report-schema";

// Benchmark (docs/benchmarks.md): the model reads the PDF or photo itself. Separate OCR (Content Understanding) plus
// parallel table calls was slower overall and less reliable on tiered reference ranges, so it isn't used.

const INSTRUCTIONS = `You turn one medical document into structured data for a patient-facing app.
- First decide whether it is a medical report (lab results, prescription, discharge summary, radiology or pathology report). If it is not, set isMedicalReport to false, give rejectReason, and leave every other field empty.
- Copy every test result: name, value, unit and reference interval exactly as printed. Do not skip rows, add rows, or convert units.
- flag: compare the value with the reference interval yourself, even where no H/L marker is printed. "low" below it, "high" above it, "normal" inside it, "abnormal" only for non-numeric results outside the expected (e.g. Positive), "unknown" when there is no usable interval.
- List each prescribed medicine once.
- summary is read by the patient: plain words, abnormal results first, no patient name, no diagnosis.`;

/**
 * One streamed call. Read `partialOutputStream` to show test rows as they arrive (the first ones come after ~4 s),
 * and `await result.output` for the validated result.
 */
export function extractReport(data: Uint8Array, mediaType: string, abortSignal?: AbortSignal) {
  return streamText({
    model: reportModel(),
    system: INSTRUCTIONS,
    messages: [{ role: "user", content: [{ type: "file", data, mediaType }] }],
    output: Output.object({ schema: reportExtractionSchema }),
    providerOptions: reportProviderOptions(),
    abortSignal,
  });
}
