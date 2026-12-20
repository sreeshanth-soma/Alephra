import prisma from "@/lib/prisma";
import { extractReport } from "@/lib/ai/extract-report";
import { reportToContext } from "@/lib/ai/report-context";
import { embedDescriptor } from "@/lib/ai/report-descriptor";
import type { ReportExtraction } from "@/lib/ai/report-schema";
import { fail, overDailyLimit, sessionUser } from "@/lib/api";
import { toClientReport, type ClientReport } from "@/lib/report-format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Vercel rejects request bodies over 4.5 MB before they reach the function.
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

/**
 * POST /api/reports/analyze (multipart): reads a report with one streamed model call, saves it, and streams progress
 * as newline-delimited JSON, one AnalyzeEvent per line.
 * - Field `file`: a new report. A file already saved to this account isn't read again: the reply is "duplicate".
 * - Field `reportId`: a report saved before Alephra read reports into results. Its stored file is read, and the
 *   same report is filled in.
 * Replaces the browser-driven chain extractreportgemini -> summarize-report -> extract-medicines -> index-report.
 */
export type AnalyzeEvent =
  | { type: "tests"; rows: ReportExtraction["tests"] } // newly completed test rows, in order
  | { type: "done"; report: ClientReport } // saved
  | { type: "duplicate"; id: string; savedAt: string } // this file is already saved; nothing read or saved
  | { type: "rejected"; reason: string } // not a medical report; nothing saved
  | { type: "error"; message: string };

const NDJSON = { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" };

export async function POST(req: Request) {
  const user = await sessionUser();
  if (!user) return fail(401, "unauthorized", "Sign in to analyze reports.");

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const reportId = form?.get("reportId");

  // What is read: the uploaded file, or the file stored with an earlier report.
  let source: { data: Uint8Array; type: string; name: string; size: number; reportId?: string };
  if (typeof reportId === "string" && reportId) {
    const row = await prisma.medicalReport.findFirst({
      where: { id: reportId, user: { email: user.email } },
      select: { id: true, fileName: true, fileUrl: true },
    });
    if (!row) return fail(404, "not_found", "That report isn't in your account.");
    const stored = fromDataUrl(row.fileUrl);
    if (!stored) return fail(409, "no_file", "This report has no saved file to read. Upload it again.");
    if (!TYPES.includes(stored.type)) return fail(415, "unsupported_type", "This report's file can't be read. Upload it again as a PDF or photo.");
    source = { ...stored, name: row.fileName, size: stored.data.byteLength, reportId: row.id };
  } else {
    if (!(file instanceof File)) return fail(400, "bad_request", "Attach the report as the `file` field.");
    if (!TYPES.includes(file.type)) return fail(415, "unsupported_type", "Upload a PDF, JPEG, PNG or WebP file.");
    if (file.size > MAX_BYTES) return fail(413, "too_large", "The file must be smaller than 4 MB.");
    source = { data: new Uint8Array(await file.arrayBuffer()), type: file.type, name: file.name, size: file.size };

    // The same file saved again would count every result twice. Checked before the daily limit: it isn't a read.
    const copy = await prisma.medicalReport.findFirst({
      where: { user: { email: user.email }, fileSize: source.size, fileUrl: toDataUrl(source) },
      select: { id: true, uploadDate: true },
      orderBy: { uploadDate: "desc" },
    });
    if (copy) {
      const event: AnalyzeEvent = { type: "duplicate", id: copy.id, savedAt: copy.uploadDate.toISOString() };
      return new Response(JSON.stringify(event) + "\n", { headers: NDJSON });
    }
  }

  const limited = await overDailyLimit(user.email, "report");
  if (limited) return limited;

  const { data } = source;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AnalyzeEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          // The client went away; the abort signal stops the model call.
        }
      };
      try {
        const result = extractReport(data, source.type, req.signal);
        let sent = 0;
        for await (const partial of result.partialOutputStream) {
          const tests = partial?.tests ?? [];
          // A row is complete once the model has started the next one, or moved on to medicines (after the last).
          const complete = partial?.medicines !== undefined ? tests.length : tests.length - 1;
          if (complete > sent) {
            send({ type: "tests", rows: tests.slice(sent, complete) as ReportExtraction["tests"] });
            sent = complete;
          }
        }
        const report = await result.output;
        if (!report.isMedicalReport) {
          send({ type: "rejected", reason: report.rejectReason || "This doesn't look like a medical report." });
          return;
        }
        if (report.tests.length > sent) send({ type: "tests", rows: report.tests.slice(sent) });

        // Embedded while the report is saved; stored after "done", so the user doesn't wait for it.
        // Not tied to req.signal: the report is saved either way. If it fails, the report is kept without one.
        const descriptorEmbedding = embedDescriptor(report).catch((err) => {
          console.error("reports/analyze: descriptor embedding failed:", err);
          return null;
        });
        const { summary, isMedicalReport, rejectReason, ...extracted } = report;
        const read = {
          reportText: reportToContext(report), // what chat reads: the flagged table, medicines, summary
          summary,
          extractedData: JSON.stringify(extracted), // reportType, reportDate, facility, tests, medicines
          status: "processed",
        };
        let saved;
        if (source.reportId) {
          // An earlier report, read now: it keeps its file and name. Its date becomes the printed one, if there is one.
          const printed = parseDate(report.reportDate);
          saved = await prisma.medicalReport.update({
            where: { id: source.reportId },
            data: { ...read, ...(printed && { reportDate: printed }) },
          });
        } else {
          const owner = await prisma.user.upsert({
            where: { email: user.email },
            update: {},
            create: { email: user.email, name: user.name, image: user.image },
          });
          saved = await prisma.medicalReport.create({
            data: {
              ...read,
              userId: owner.id,
              fileName: source.name,
              // Still stored inline, as before, until Blob Storage is set up.
              fileUrl: toDataUrl(source),
              fileType: source.type,
              fileSize: source.size,
              reportDate: parseDate(report.reportDate) ?? new Date(),
              category: "General",
            },
          });
        }
        send({ type: "done", report: toClientReport(saved) });

        const bytes = await descriptorEmbedding;
        if (bytes) {
          await prisma.medicalReport
            .update({ where: { id: saved.id }, data: { descriptorEmbedding: bytes } })
            .catch((err) => console.error("reports/analyze: storing descriptor embedding failed:", err));
        }
      } catch (err) {
        if (!req.signal.aborted) {
          console.error("reports/analyze failed:", err);
          send({ type: "error", message: "Couldn't analyze this report. Please try again." });
        }
      } finally {
        try {
          controller.close();
        } catch {}
      }
    },
  });

  return new Response(stream, { headers: NDJSON });
}

/** How a report's file is stored. */
const toDataUrl = (f: { type: string; data: Uint8Array }) => `data:${f.type};base64,${Buffer.from(f.data).toString("base64")}`;

/** A stored data: URL -> its bytes and type, or null when there is no file. */
function fromDataUrl(url: string | null) {
  const m = url?.match(/^data:([^;,]+);base64,/);
  if (!url || !m) return null;
  return { type: m[1], data: new Uint8Array(Buffer.from(url.slice(m[0].length), "base64")) };
}

/** "YYYY-MM-DD" from the model -> Date, or null if missing or not a real date. */
function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}
