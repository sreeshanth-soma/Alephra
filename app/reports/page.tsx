import type { Metadata } from "next";
import Link from "next/link";
import { Upload } from "lucide-react";
import { listReports } from "@/lib/reports/records";
import { requireEmail } from "@/lib/reports/session";
import { formatDate, plural } from "@/lib/reports/format";
import { Page, PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ReportList } from "@/components/reports/report-list";
import { DeleteAllReports } from "@/components/reports/delete-all-reports";

export const metadata: Metadata = { title: "Reports | Alephra" };
export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const reports = await listReports(await requireEmail("/reports"));
  const upload = (
    <Button asChild className="gap-2">
      <Link href="/reports/upload">
        <Upload className="h-4 w-4" aria-hidden />
        Upload a report
      </Link>
    </Button>
  );

  return (
    <Page>
      <PageHeader
        title="Reports"
        description={
          reports.length
            ? `${plural(reports.length, "report")} from ${formatDate(reports.at(-1)!.date)} to ${formatDate(reports[0].date)}`
            : undefined
        }
        actions={upload}
      />
      {reports.length ? (
        <>
          <ReportList reports={reports} />
          <div className="mt-10 border-t pt-4">
            <DeleteAllReports ids={reports.map((r) => r.id)} />
          </div>
        </>
      ) : (
        <div className="max-w-xl rounded-[10px] border border-dashed border-line-strong p-5 text-sm">
          <p className="font-medium">No reports yet</p>
          <p className="mt-1 text-muted-foreground">
            Upload a lab report, prescription, scan report or discharge summary. Alephra reads each result and shows it
            against the range your lab printed.
          </p>
        </div>
      )}
    </Page>
  );
}
