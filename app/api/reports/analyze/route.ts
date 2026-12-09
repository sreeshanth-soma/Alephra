import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { extractReport } from "@/lib/ai/extract-report";
import { reportToContext } from "@/lib/ai/report-context";
import { embedDescriptor } from "@/lib/ai/report-descriptor";
import type { ReportExtraction } from "@/lib/ai/report-schema";
import { toClientReport, type ClientReport } from "@/lib/report-format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Vercel rejects request bodies over 4.5 MB before they reach the function.
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

/**
 * POST /api/reports/analyze (multipart, field `file`): reads the report with one streamed model call, saves it,
 * and streams progress as newline-delimited JSON, one AnalyzeEvent per line.
 * Replaces the browser-driven chain extractreportgemini -> summarize-report -> extract-medicines -> index-report.
 */
export type AnalyzeEvent =
  | { type: "tests"; rows: ReportExtraction["tests"] } // newly completed test rows, in order
  | { type: "done"; report: ClientReport } // saved
  | { type: "rejected"; reason: string } // not a medical report; nothing saved
  | { type: "error"; message: string };

const fail = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user;
  if (!user?.email) return fail(401, "unauthorized", "Sign in to analyze reports.");

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail(400, "bad_request", "Attach the report as the `file` field.");
  if (!TYPES.includes(file.type)) return fail(415, "unsupported_type", "Upload a PDF, JPEG, PNG or WebP file.");
  if (file.size > MAX_BYTES) return fail(413, "too_large", "The file must be smaller than 4 MB.");

  const data = new Uint8Array(await file.arrayBuffer());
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
        const result = extractReport(data, file.type, req.signal);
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
        const owner = await prisma.user.upsert({
          where: { email: user.email! },
          update: {},
          create: { email: user.email!, name: user.name, image: user.image },
        });
        const { summary, isMedicalReport, rejectReason, ...extracted } = report;
        const saved = await prisma.medicalReport.create({
          data: {
            userId: owner.id,
            fileName: file.name,
            // Still stored inline, as before, until Blob Storage is set up.
            fileUrl: `data:${file.type};base64,${Buffer.from(data).toString("base64")}`,
            fileType: file.type,
            fileSize: file.size,
            reportText: reportToContext(report), // what chat reads: the flagged table, medicines, summary
            summary,
            extractedData: JSON.stringify(extracted), // reportType, reportDate, facility, tests, medicines
            reportDate: parseDate(report.reportDate) ?? new Date(),
            category: "General",
            status: "processed",
          },
        });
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

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** "YYYY-MM-DD" from the model -> Date, or null if missing or not a real date. */
function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}
