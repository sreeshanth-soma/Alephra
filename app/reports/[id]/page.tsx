import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { getReport, type ReportDetail } from "@/lib/reports/records";
import { requireEmail } from "@/lib/reports/session";
import { formatBytes, formatDate, plural } from "@/lib/reports/format";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ResultsTable } from "@/components/reports/results-table";
import { DeleteReport, DownloadJson, ShareReport } from "@/components/reports/report-actions";

export const metadata: Metadata = { title: "Report | Alephra" };
export const dynamic = "force-dynamic";

function description(r: ReportDetail) {
  if (!r.read) return `Saved ${formatDate(r.date)}.`;
  const when = r.dateIsPrinted ? `dated ${formatDate(r.date)}` : `saved ${formatDate(r.date)}; no date is printed on it`;
  const where = r.facility ? `${r.facility}, ${when}` : when.charAt(0).toUpperCase() + when.slice(1);
  if (!r.testCount) return `${where}.`;
  return `${where}. ${plural(r.testCount, "result")}, ${r.outOfRange ? `${r.outOfRange} outside the range` : "all in range"}.`;
}

/** Old reports' text was written as Markdown; shown as plain text without the markup characters. */
const plainText = (text: string) => text.replace(/\*\*|__/g, "").replace(/^#{1,6}\s*/gm, "").trim();

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default async function ReportPage({ params }: { params: { id: string } }) {
  const email = await requireEmail(`/reports/${params.id}`);
  const r = await getReport(email, params.id);
  if (!r) notFound();

  const exported = r.read
    ? { fileName: r.fileName, title: r.title, reportType: r.type, date: r.dateIsPrinted ? r.date : null, facility: r.facility,
        tests: r.tests.map(({ previous, ...t }) => t), medicines: r.medicineList, findings: r.notes, summary: r.summary }
    : { fileName: r.fileName, savedOn: r.date, text: r.oldText, summary: r.summary };

  return (
    <Page>
      <PageHeader
        back={{ href: "/reports", label: "Reports" }}
        title={r.title}
        description={description(r)}
        actions={
          <>
            <ShareReport report={{ id: r.id, fileName: r.fileName, uploadDate: r.uploadDate, summary: r.summary, shareText: r.shareText }} />
            <Button asChild className="gap-2">
              <Link href={`/analysis?reportId=${r.id}`}>
                <MessageSquare className="h-4 w-4" aria-hidden />
                Ask about this report
              </Link>
            </Button>
          </>
        }
      />

      {!r.read && (
        <div className="mb-8 flex max-w-3xl flex-col gap-3 rounded-[10px] border border-line-strong bg-card p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>
            This report was saved before Alephra read reports into results, so its values can&apos;t be shown as a table.
            Upload it again to see each result against its range.
          </p>
          <Button asChild variant="outline" className="flex-none">
            <Link href="/reports/upload">Upload again</Link>
          </Button>
        </div>
      )}

      {r.summary && (
        <section className="mb-9 max-w-3xl rounded-[10px] border border-border bg-card px-4 py-3.5 sm:px-5 sm:py-[18px]">
          <h2 className="mb-1.5 text-[13px] font-semibold">Summary</h2>
          <p className="max-w-[68ch] font-serif text-[17px] leading-[1.55] sm:text-lg">{r.summary}</p>
          <p className="mt-2.5 text-[13px] leading-normal text-muted-foreground">
            Written by Alephra from this report. Your doctor can tell you what these results mean for you.
          </p>
        </section>
      )}

      {r.tests.length > 0 && <ResultsTable tests={r.tests} showPrevious linkTests />}

      {r.medicineList.length > 0 && (
        <Section title="Medicines">
          <ul className="max-w-3xl divide-y divide-border border-y border-border">
            {r.medicineList.map((m, i) => (
              <li key={i} className="py-3 text-sm">
                <p className="font-medium">{[m.name, m.dosage].filter(Boolean).join(" ")}</p>
                <p className="mt-0.5 text-muted-foreground">{[m.frequency, m.duration, m.instructions].filter(Boolean).join(", ")}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {r.notes && (
        <Section title="Findings, as printed">
          <p className="max-w-3xl whitespace-pre-line rounded-[10px] border border-border bg-card px-4 py-3.5 text-sm leading-relaxed sm:px-5">{r.notes}</p>
        </Section>
      )}

      {r.oldText && (
        <Section title="Text read from the report">
          <p className="max-w-3xl whitespace-pre-line rounded-[10px] border border-border bg-card px-4 py-3.5 text-sm leading-relaxed sm:px-5">
            {plainText(r.oldText)}
          </p>
        </Section>
      )}

      <footer className="mt-12 max-w-3xl border-t border-border pt-4 text-[13px] text-muted-foreground">
        <p>
          Read from {r.fileName}
          {r.fileSize ? ` (${formatBytes(r.fileSize)})` : ""}, saved {formatDate(r.uploadDate)}.
        </p>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {r.hasFile && (
            <a href={`/api/reports/${r.id}/file`} target="_blank" rel="noopener" className="rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Open the original
            </a>
          )}
          <DownloadJson fileName={r.fileName} data={exported} />
          <DeleteReport id={r.id} title={r.title} />
        </div>
      </footer>
    </Page>
  );
}
