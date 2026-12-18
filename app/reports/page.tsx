import type { Metadata } from "next";
import { listReports } from "@/lib/reports/records";
import { requireEmail } from "@/lib/reports/session";
import { Page, PageHeader } from "@/components/ui/page-header";
import { ReportList } from "@/components/reports/report-list";
import { UploadDropBox } from "@/components/reports/drop-box";

export const metadata: Metadata = { title: "Reports | Alephra" };
export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const reports = await listReports(await requireEmail("/reports"));
  return (
    <Page>
      {reports.length ? (
        <ReportList reports={reports} />
      ) : (
        <>
          <PageHeader
            title="Reports"
            subtitle="None yet"
            description="A lab report, prescription, scan report or discharge summary. Alephra reads each result and puts it against the range your lab printed."
          />
          <UploadDropBox />
          <p className="mt-3 text-[13.5px] text-faint">Only you can open your reports, unless you share a link. You can delete any report.</p>
        </>
      )}
    </Page>
  );
}
