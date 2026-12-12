import type { ReportExtraction } from "./report-schema";

/** One line per test, with the flag decided at upload: "- Section / Name: value unit [interval] FLAG". */
export function formatTests(tests: ReportExtraction["tests"]) {
  return tests
    .map((t) => {
      const name = t.section ? `${t.section} / ${t.name}` : t.name;
      return `- ${name}: ${t.value} ${t.unit} [${t.refRange || "none printed"}] ${t.flag.toUpperCase()}`;
    })
    .join("\n");
}

/**
 * Compact text form of an extracted report for chat and voice prompts.
 * Flags were decided once at upload, so the chat model doesn't compare numbers with ranges itself
 * (the old chat missed MCHC 31.0 against 31.5-34.5 that way).
 */
export function reportToContext(r: Omit<ReportExtraction, "isMedicalReport" | "rejectReason">, label = "Report") {
  const head = [r.reportType || "Medical report", r.reportDate, r.facility].filter(Boolean).join(", ");
  const lines = [`${label}: ${head}`];
  if (r.tests.length) lines.push("Tests (name: value unit [reference interval] FLAG):", formatTests(r.tests));
  if (r.medicines.length) {
    lines.push("Medicines:");
    for (const m of r.medicines) {
      lines.push(`- ${[m.name, m.dosage, m.frequency, m.duration, m.instructions].filter(Boolean).join(", ")}`);
    }
  }
  if (r.summary) lines.push(`Summary: ${r.summary}`);
  // Reports saved before notes existed have none.
  if (r.notes) lines.push(`Findings as printed: ${r.notes}`);
  return lines.join("\n");
}
