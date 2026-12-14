// Loads one user's records for chat and voice, on the server: the browser only says which report is open.
import prisma from "../prisma";
import type { HealthReport, ManualLab, ReportData, VitalReading } from "./health-context";
import { bytesToVector } from "./report-descriptor";

const day = (d: Date) => d.toISOString().slice(0, 10);

/** extractedData as upload stores it (step 2 on), or null for older reports (no data, or medicines only). */
export function readReportData(extractedData: string | null, summary: string | null): ReportData | null {
  let parsed: any;
  try {
    parsed = extractedData ? JSON.parse(extractedData) : null;
  } catch {
    return null;
  }
  if (!parsed || !Array.isArray(parsed.tests)) return null;
  return {
    reportType: parsed.reportType ?? "",
    reportDate: parsed.reportDate ?? "",
    facility: parsed.facility ?? "",
    // Reports from before standard names and notes existed have neither.
    tests: parsed.tests.map((t: any) => ({ ...t, standardName: t.standardName ?? "other" })),
    medicines: parsed.medicines ?? [],
    notes: parsed.notes ?? "",
    summary: summary ?? "",
  };
}

/** Older reports only: the medicines listed when the report was saved, if that reading found any. */
function readOldMedicines(extractedData: string | null): ReportData["medicines"] {
  try {
    const parsed = extractedData ? JSON.parse(extractedData) : null;
    return Array.isArray(parsed?.medicines) ? parsed.medicines.filter((m: any) => typeof m?.name === "string" && m.name.trim()) : [];
  } catch {
    return [];
  }
}

export type HealthRecords = {
  reports: HealthReport[];
  labs: ManualLab[];
  vitals: VitalReading[];
  /** The open report's short id, if it is one of this user's reports. */
  selectedId?: string;
  /** Summaries and findings, searched for diagnoses by the symptom check. */
  recordsText: string;
};

export async function loadHealthRecords(email: string, selectedReportId?: string): Promise<HealthRecords> {
  const owner = { user: { email } };
  const [rows, labs, vitals] = await Promise.all([
    prisma.medicalReport.findMany({
      where: owner,
      // Not fileUrl (the file itself) or reportText (only needed for an old report that is open).
      select: { id: true, fileName: true, reportDate: true, uploadDate: true, extractedData: true, summary: true, descriptorEmbedding: true },
    }),
    prisma.lab.findMany({ where: owner, orderBy: { date: "asc" }, select: { date: true, name: true, value: true, unit: true, normalRangeMin: true, normalRangeMax: true } }),
    prisma.vital.findMany({
      where: owner,
      orderBy: { date: "asc" },
      select: { date: true, heartRate: true, spo2: true, bpSystolic: true, bpDiastolic: true, weight: true, temperature: true },
    }),
  ]);

  const sorted = rows
    .map((r) => ({ row: r, date: day(r.reportDate ?? r.uploadDate), data: readReportData(r.extractedData, r.summary) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const reports: HealthReport[] = sorted.map(({ row, date, data }, i) => ({
    id: `r${String(i + 1).padStart(2, "0")}`,
    date,
    name: row.fileName,
    data,
    ...(data ? {} : { oldMedicines: readOldMedicines(row.extractedData) }),
    vector: row.descriptorEmbedding ? bytesToVector(row.descriptorEmbedding) : null,
  }));

  const openIndex = selectedReportId ? sorted.findIndex((s) => s.row.id === selectedReportId) : -1;
  if (openIndex >= 0 && !reports[openIndex].data) {
    const open = await prisma.medicalReport.findFirst({ where: { id: selectedReportId, ...owner }, select: { reportText: true } });
    reports[openIndex].oldText = open?.reportText ?? "";
  }

  return {
    reports,
    labs: labs.map((l) => ({ date: day(l.date), name: l.name, value: l.value, unit: l.unit, min: l.normalRangeMin, max: l.normalRangeMax })),
    vitals: vitals.map((v) => ({ ...v, date: day(v.date) })),
    selectedId: openIndex >= 0 ? reports[openIndex].id : undefined,
    recordsText: sorted.map(({ row, data }) => [row.summary, data?.notes].filter(Boolean).join(" ")).join("\n"),
  };
}
