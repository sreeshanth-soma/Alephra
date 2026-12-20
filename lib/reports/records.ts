// Reads one user's reports for the Reports pages, on the server. Read-only.
import "server-only";
import { cache } from "react";
import prisma from "@/lib/prisma";
import { readReportData } from "@/lib/ai/health-records";
import type { ReportData } from "@/lib/ai/health-context";
import { testKey } from "@/lib/ai/standard-tests";
import { isOutOfRange, reportKind, reportTitle, type ReportKind } from "./format";
import { SHARED_FORMAT, type SharedReport } from "./shared";

const day = (d: Date) => d.toISOString().slice(0, 10);

/** The report's own date when one was printed; otherwise the day it was saved. */
function dateOf(row: { reportDate: Date | null; uploadDate: Date }, data: ReportData | null) {
  return { date: day(row.reportDate ?? row.uploadDate), dateIsPrinted: !!data?.reportDate };
}

export type ReportListItem = {
  id: string;
  date: string;
  dateIsPrinted: boolean;
  title: string;
  facility: string;
  fileName: string;
  /** False for reports saved before reports were read into results: only their old text exists. */
  read: boolean;
  kind: ReportKind;
  testCount: number;
  /** Results the lab printed a range for that sit inside it. Results with no range are in neither count. */
  inRange: number;
  outOfRange: number;
  medicines: number;
  hasFindings: boolean;
};

function listItem(row: { id: string; fileName: string; reportDate: Date | null; uploadDate: Date; extractedData: string | null; summary: string | null }): ReportListItem {
  const data = readReportData(row.extractedData, row.summary);
  return {
    id: row.id,
    ...dateOf(row, data),
    title: data ? reportTitle(data.reportType, data.tests.map((t) => t.section)) : row.fileName,
    facility: data?.facility ?? "",
    fileName: row.fileName,
    read: !!data,
    kind: data ? reportKind(data.reportType, data.tests.length) : "other",
    testCount: data?.tests.length ?? 0,
    inRange: data?.tests.filter((t) => t.flag === "normal").length ?? 0,
    outOfRange: data?.tests.filter((t) => isOutOfRange(t.flag)).length ?? 0,
    medicines: data?.medicines.length ?? 0,
    hasFindings: !!data?.notes,
  };
}

/**
 * A user's reports, newest saved first, read once per request: Home, Reports, one report, Care and Ask each need
 * them for more than one thing, and each database round trip costs time.
 */
export const reportRows = cache((email: string) =>
  prisma.medicalReport.findMany({
    where: { user: { email } },
    select: { id: true, fileName: true, reportDate: true, uploadDate: true, extractedData: true, summary: true },
    orderBy: { uploadDate: "desc" },
  }),
);

/** Every report, newest first. */
export async function listReports(email: string): Promise<ReportListItem[]> {
  return (await reportRows(email)).map(listItem).sort((a, b) => b.date.localeCompare(a.date));
}

export type ReportTest = ReportData["tests"][number] & {
  /** The same test in the most recent earlier report, if any. */
  previous?: { value: string; unit: string; date: string; flag: ReportData["tests"][number]["flag"] };
};

export type ReportDetail = ReportListItem & {
  type: string;
  summary: string;
  notes: string;
  tests: ReportTest[];
  medicineList: ReportData["medicines"];
  /** Old reports only: the text read when the report was saved. */
  oldText: string;
  /** What a share link copies (the API stores its own copy): the snapshot as JSON, or an old report's text. */
  shareText: string;
  fileType: string;
  fileSize: number | null;
  uploadDate: string;
  /** The original file is stored with the report and can be opened. */
  hasFile: boolean;
};

export async function getReport(email: string, id: string): Promise<ReportDetail | null> {
  const owner = { user: { email } };
  // One round trip: the report, whether its file is there, and the other reports to compare with.
  const [row, hasFile, rows] = await Promise.all([
    prisma.medicalReport.findFirst({
      where: { id, ...owner },
      select: {
        id: true, fileName: true, reportDate: true, uploadDate: true, extractedData: true, summary: true,
        reportText: true, fileType: true, fileSize: true,
      },
    }),
    // fileUrl holds the whole file, so only ask whether it is there.
    prisma.medicalReport.count({ where: { id, ...owner, fileUrl: { startsWith: "data:" } } }),
    reportRows(email),
  ]);
  if (!row) return null;
  const data = readReportData(row.extractedData, row.summary);
  const item = listItem(row);
  const others = data?.tests.length ? rows.filter((r) => r.id !== id) : [];

  // The latest earlier result of each test, grouped the way chat groups them.
  const earlier = new Map<string, NonNullable<ReportTest["previous"]>>();
  for (const other of others) {
    const otherData = readReportData(other.extractedData, other.summary);
    const { date } = dateOf(other, otherData);
    if (!otherData || date >= item.date) continue;
    for (const t of otherData.tests) {
      const key = testKey(t);
      const seen = earlier.get(key);
      if (!seen || seen.date < date) earlier.set(key, { value: t.value, unit: t.unit, date, flag: t.flag });
    }
  }

  return {
    ...item,
    type: data?.reportType ?? "",
    summary: row.summary ?? "",
    notes: data?.notes ?? "",
    tests: (data?.tests ?? []).map((t) => ({ ...t, previous: earlier.get(testKey(t)) })),
    medicineList: data?.medicines ?? [],
    oldText: data ? "" : row.reportText,
    shareText: data
      ? JSON.stringify({
          format: SHARED_FORMAT,
          title: item.title,
          date: item.date,
          dateIsPrinted: item.dateIsPrinted,
          facility: item.facility,
          tests: data.tests,
          medicines: data.medicines,
          notes: data.notes ?? "",
        } satisfies SharedReport)
      : row.reportText,
    fileType: row.fileType ?? "",
    fileSize: row.fileSize,
    uploadDate: day(row.uploadDate),
    hasFile: hasFile > 0,
  };
}

export type WorkingLink = {
  shareId: string;
  reportId: string;
  fileName: string;
  made: string;
  /** An instant: links last hours or days, so the time matters. */
  stops: string;
  views: number;
  maxViews: number | null;
  hasPassword: boolean;
};

/** Share links that still open: not past their end, and not out of views. Newest first. */
export async function listWorkingLinks(email: string): Promise<WorkingLink[]> {
  const rows = await prisma.shareLink.findMany({
    where: { user: { email }, expiresAt: { gt: new Date() } },
    select: { shareId: true, reportId: true, fileName: true, createdAt: true, expiresAt: true, viewCount: true, maxViews: true, password: true },
    orderBy: { createdAt: "desc" },
  });
  return rows
    .filter((l) => !l.maxViews || l.viewCount < l.maxViews)
    .map((l) => ({
      shareId: l.shareId,
      reportId: l.reportId,
      fileName: l.fileName,
      made: day(l.createdAt),
      stops: l.expiresAt.toISOString(),
      views: l.viewCount,
      maxViews: l.maxViews,
      hasPassword: !!l.password,
    }));
}
